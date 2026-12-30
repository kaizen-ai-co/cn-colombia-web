import { randomBytes } from "node:crypto";
import { ANCHOS, MAX } from "@/contenido/limites";
import { consultar, transaccion } from "./db";
import { Rechazo, type Usuario } from "./sesion";

type Tipo = "image/webp" | "image/jpeg";
const TOPE_TOTAL = 300_000_000; // la base gratuita admite 500 MB: se deja espacio para lo demás

/** Lo que el archivo es de verdad, según sus primeros bytes. */
const tipoReal = (b: Buffer): Tipo | null => {
  if (b.length < 16) return null;
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP")
    return "image/webp";
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : null;
};

export async function subirFoto(u: Usuario, d: Record<string, unknown>) {
  const partes = (d.partes ?? {}) as Record<string, unknown>;
  const archivos = ANCHOS.map((ancho) => {
    const datos = Buffer.from(String(partes[ancho] ?? ""), "base64");
    const tipo = tipoReal(datos);
    if (!tipo || tipo !== d.tipo || datos.length > MAX.foto) throw new Rechazo("foto");
    return { ancho, datos, tipo };
  });
  const id = randomBytes(10).toString("hex");
  await transaccion(async (c) => {
    // Las que no usan ni el borrador ni una publicación se borran a los 30 días.
    await c.query(
      `delete from fotos f where creado < now() - interval '30 days'
       and not exists (select 1 from borrador where position(f.id in datos::text) > 0)
       and not exists (select 1 from publicaciones where position(f.id in datos::text) > 0)`,
    );
    const { rows } = await c.query<{ total: string }>(
      "select coalesce(sum(length(datos)), 0) as total from fotos",
    );
    if (Number(rows[0].total) > TOPE_TOTAL) throw new Rechazo("lleno", 507);
    for (const a of archivos)
      await c.query("insert into fotos (id, ancho, tipo, datos, por) values ($1, $2, $3, $4, $5)", [
        id,
        a.ancho,
        a.tipo,
        a.datos,
        u.correo,
      ]);
  });
  return { ref: `subida:${id}` };
}

export async function verFoto(id: string, ancho: number) {
  const [f] = await consultar<{ tipo: Tipo; datos: Buffer }>(
    "select tipo, datos from fotos where id = $1 and ancho = $2",
    [id, ancho],
  );
  return f ?? null;
}

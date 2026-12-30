import { contenidoBase } from "@/contenido/base";
import { contenidoSchema, type Contenido, type Foto } from "@/contenido/esquema";
import type { PoolClient } from "pg";
import { consultar, hayBase, leerRapido, transaccion } from "./db";
import { Rechazo, type Usuario } from "./sesion";

/**
 * Contenido editable. El borrador es una sola fila con número de versión; cada publicación queda
 * guardada. La web lee la última publicación y, si no hay ninguna, usa el contenido del repo.
 */
const HISTORIAL = 30;
const FRESCO = 10_000;
const ESPERA = 4000;

type Borrador = { datos: unknown; version: number; por: string; actualizado: Date };
type Publicacion = { id: string; datos: unknown; por: string; creado: Date };

/** Un contenido guardado con un esquema anterior no debe tumbar la web. */
const leer = (datos: unknown): Contenido | null => {
  const r = contenidoSchema.safeParse(datos);
  if (!r.success) console.error("Contenido guardado no válido:", r.error.issues[0]);
  return r.success ? r.data : null;
};
const iguales = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** La publicación más reciente que se pueda leer. Sin ninguna, el contenido del repo. */
const vigente = (filas: { datos: unknown }[]) => {
  for (const f of filas) {
    const c = leer(f.datos);
    if (c) return c;
  }
  return contenidoBase;
};
const ULTIMAS = "select datos from publicaciones order by id desc limit 5";

let memoria: { hasta: number; contenido: Contenido; firme: boolean } | undefined;

/** Lo que ve el público. `firme` es falso si la base falló y se usó un respaldo. */
export async function contenidoPublicado(): Promise<{ contenido: Contenido; firme: boolean }> {
  if (!hayBase()) return { contenido: contenidoBase, firme: true };
  if (memoria && memoria.hasta > Date.now()) return memoria;
  try {
    const contenido = vigente(await leerRapido<Publicacion>(ULTIMAS, ESPERA));
    memoria = { hasta: Date.now() + FRESCO, contenido, firme: true };
  } catch (e) {
    console.error(e);
    // Se recuerda la falla unos segundos: no toda visita debe esperar a una base caída.
    const contenido = memoria?.contenido ?? contenidoBase;
    memoria = { hasta: Date.now() + FRESCO, contenido, firme: false };
  }
  return memoria;
}

type Consulta = Pick<PoolClient, "query">;
/** Un borrador que no se entiende no se reemplaza por otro en silencio. */
const leerBorrador = (fila: Borrador | undefined, publicado: Contenido) => {
  if (!fila) return publicado;
  const c = leer(fila.datos);
  if (!c) throw new Rechazo("borrador", 500);
  return c;
};
/** Bloquea el borrador: dos personas no pueden guardar o publicar al mismo tiempo. */
const tomarBorrador = async (c: PoolClient) => {
  await c.query("select pg_advisory_xact_lock(7302)");
  const r = await c.query<Borrador>("select * from borrador");
  const fila = r.rows[0];
  const publicado = vigente((await c.query<Publicacion>(ULTIMAS)).rows);
  return {
    version: fila?.version ?? 0,
    contenido: leerBorrador(fila, publicado),
    publicado,
  };
};
const escribirBorrador = (c: PoolClient, datos: Contenido, por: string) =>
  c.query(
    `insert into borrador (id, datos, version, por) values (1, $1, 1, $2)
     on conflict (id) do update
     set datos = $1, por = $2, version = borrador.version + 1, actualizado = now()`,
    [JSON.stringify(datos), por],
  );

const SOLO_ADMIN = ["contacto", "legales"] as const;
const esAdmin = (u: Usuario) => u.nivel === "administrador";

export async function estadoEditor() {
  const [filas, publicaciones] = await Promise.all([
    consultar<Borrador>("select * from borrador"),
    consultar<Publicacion>("select * from publicaciones order by id desc limit " + HISTORIAL),
  ]);
  const publicado = vigente(publicaciones);
  const b = filas[0];
  const borrador = leerBorrador(b, publicado);
  return {
    borrador,
    version: b?.version ?? 0,
    cambiado: b?.actualizado.toISOString() ?? null,
    por: b?.por ?? null,
    pendiente: !iguales(borrador, publicado),
    publicaciones: publicaciones.map((p) => ({
      id: Number(p.id),
      por: p.por,
      creado: p.creado.toISOString(),
    })),
  };
}

export async function contenidoBorrador() {
  return (await estadoEditor()).borrador;
}

const fotosDe = (c: Contenido): Foto[] =>
  [
    c.portada.foto,
    ...c.planes.map((p) => p.foto),
    ...c.servicios.map((s) => s.foto),
    ...c.clientes.map((x) => x.foto),
  ].filter((f): f is Foto => Boolean(f?.ref.startsWith("subida:")));

/** Una foto escogida tiene que existir: no se publica un hueco. */
async function revisarFotos(c: Consulta, contenido: Contenido) {
  const ids = [...new Set(fotosDe(contenido).map((f) => f.ref.slice(7)))];
  if (!ids.length) return;
  const r = await c.query("select distinct id from fotos where id = any($1)", [ids]);
  if (r.rowCount !== ids.length) throw new Rechazo("foto");
}

export async function guardarBorrador(u: Usuario, datos: unknown, version: unknown) {
  const r = contenidoSchema.safeParse(datos);
  if (!r.success) throw new Rechazo("datos", 400, r.error.issues[0].path.join("."));
  const contenido = r.data;
  await transaccion(async (c) => {
    const actual = await tomarBorrador(c);
    if (actual.version !== version) throw new Rechazo("version", 409);
    if (!esAdmin(u) && SOLO_ADMIN.some((k) => !iguales(contenido[k], actual.contenido[k])))
      throw new Rechazo("permiso", 403);
    await revisarFotos(c, contenido);
    await escribirBorrador(c, contenido, u.correo);
  });
  return estadoEditor();
}

export async function publicar(u: Usuario, version: unknown) {
  await transaccion(async (c) => {
    const { version: actual, contenido, publicado } = await tomarBorrador(c);
    if (actual !== version) throw new Rechazo("version", 409);
    if (iguales(contenido, publicado)) return;
    if (!esAdmin(u) && SOLO_ADMIN.some((k) => !iguales(contenido[k], publicado[k])))
      throw new Rechazo("publicar-admin", 403);
    await c.query("insert into publicaciones (datos, por) values ($1, $2)", [
      JSON.stringify(contenido),
      u.correo,
    ]);
    await c.query(
      `delete from publicaciones where id not in
       (select id from publicaciones order by id desc limit ${HISTORIAL})`,
    );
  });
  memoria = undefined;
  return estadoEditor();
}

/** Trae una publicación anterior como borrador. Un editor conserva contacto y legales actuales. */
export async function restaurar(u: Usuario, id: unknown, version: unknown) {
  if (!Number.isSafeInteger(id)) throw new Rechazo("datos");
  await transaccion(async (c) => {
    const actual = await tomarBorrador(c);
    if (actual.version !== version) throw new Rechazo("version", 409);
    const r = await c.query<Publicacion>("select * from publicaciones where id = $1", [id]);
    const vieja = r.rows[0] && leer(r.rows[0].datos);
    if (!vieja) throw new Rechazo("datos", 404);
    const { contacto, legales } = actual.contenido;
    await escribirBorrador(c, esAdmin(u) ? vieja : { ...vieja, contacto, legales }, u.correo);
  });
  return estadoEditor();
}

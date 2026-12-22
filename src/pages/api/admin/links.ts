import { crearLink } from "@/panel/datos";
import { consultar, transaccion } from "@/servidor/db";
import { listarLinks } from "@/servidor/links";
import { cuerpo, protegida, Rechazo } from "@/servidor/sesion";

export const prerender = false;

export const GET = protegida("lector", listarLinks);

export const POST = protegida("editor", async (ctx, u) => {
  const d = await cuerpo(ctx);
  await transaccion(async (c) => {
    // Un link a la vez: así dos personas no reciben la misma referencia.
    await c.query("select pg_advisory_xact_lock(7302)");
    const { rows } = await c.query<{ ref: string }>("select ref from links");
    const link = crearLink(
      {
        destino: String(d.destino ?? ""),
        plataforma: String(d.plataforma ?? ""),
        campana: String(d.campana ?? ""),
        anuncio: String(d.anuncio ?? ""),
      },
      rows.map((r) => r.ref),
    );
    if (!link) throw new Rechazo("falta");
    const r = await c.query(
      `insert into links (codigo, ref, destino, plataforma, campana, anuncio, creado_por)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing`,
      [link.codigo, link.ref, link.destino, link.plataforma, link.campana, link.anuncio, u.correo],
    );
    if (!r.rowCount) throw new Rechazo("repetido", 409);
  });
  return listarLinks();
});

export const PATCH = protegida("editor", async (ctx) => {
  const d = await cuerpo(ctx);
  if (typeof d.archivado !== "boolean") throw new Rechazo("datos");
  await consultar("update links set archivado = $2 where codigo = $1", [
    String(d.codigo),
    d.archivado,
  ]);
  return listarLinks();
});

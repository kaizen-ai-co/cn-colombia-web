import type { PoolClient } from "pg";
import { listarAccesos } from "@/servidor/accesos";
import { transaccion } from "@/servidor/db";
import { cuerpo, NIVELES, protegida, Rechazo } from "@/servidor/sesion";

export const prerender = false;

/**
 * Cambia la lista con la tabla bloqueada y vuelve a revisar que quien pide siga siendo
 * administrador. Como nadie se puede cambiar a sí mismo, siempre queda al menos uno.
 */
const cambiar = (tarea: (c: PoolClient, correo: string, nivel: string) => Promise<unknown>) =>
  protegida("administrador", async (ctx, u) => {
    const d = await cuerpo(ctx);
    const correo = String(d.correo ?? "")
      .trim()
      .toLowerCase();
    if (correo.length > 254 || !/^[^\s@]*@[^\s@]+\.[^\s@]+$/.test(correo)) {
      throw new Rechazo("correo");
    }
    if (correo === u.correo) throw new Rechazo("propio");
    await transaccion(async (c) => {
      await c.query("lock table accesos in share row exclusive mode");
      const yo = await c.query(
        "select 1 from accesos where correo = $1 and nivel = 'administrador'",
        [u.correo],
      );
      if (!yo.rowCount) throw new Rechazo("permiso", 403);
      await tarea(c, correo, String(d.nivel ?? ""));
    });
    return listarAccesos();
  });

/** «@empresa.com» abre a toda la empresa, pero nunca como administrador: eso se da por persona. */
const validar = (correo: string, nivel: string) => {
  if (!(NIVELES as readonly string[]).includes(nivel)) throw new Rechazo("datos");
  if (correo.startsWith("@") && nivel === "administrador") throw new Rechazo("empresa");
};

export const POST = cambiar(async (c, correo, nivel) => {
  validar(correo, nivel);
  const r = await c.query(
    "insert into accesos (correo, nivel) values ($1, $2) on conflict do nothing",
    [correo, nivel],
  );
  if (!r.rowCount) throw new Rechazo("correo", 409);
});

export const PATCH = cambiar(async (c, correo, nivel) => {
  validar(correo, nivel);
  await c.query("update accesos set nivel = $2 where correo = $1", [correo, nivel]);
});

// Al borrar el acceso se borran sus sesiones: queda por fuera de inmediato.
export const DELETE = cambiar((c, correo) =>
  c.query("delete from accesos where correo = $1", [correo]),
);

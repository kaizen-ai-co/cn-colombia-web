import { createHash, randomBytes } from "node:crypto";
import type { APIContext, AstroCookies } from "astro";
import { consultar } from "./db";

export const NIVELES = ["lector", "asesor", "editor", "administrador"] as const;
export type Nivel = (typeof NIVELES)[number];
export type Usuario = { correo: string; nivel: Nivel };

const DIAS = 7;
const SEGURA = import.meta.env.PROD;
const GALLETA = SEGURA ? "__Host-panel" : "panel";

/** En la base solo queda la huella: quien la lea no puede hacerse pasar por nadie. */
const huella = (clave: string) => createHash("sha256").update(clave).digest("hex");
export const azar = () => randomBytes(32).toString("base64url");

export const opcionesGalleta = (segundos: number) => ({
  path: "/",
  httpOnly: true,
  secure: SEGURA,
  sameSite: "lax" as const,
  maxAge: segundos,
});

export async function abrirSesion(cookies: AstroCookies, correo: string) {
  const clave = azar();
  await consultar("delete from sesiones where vence < now()");
  await consultar(
    `insert into sesiones (huella, correo, vence) values ($1, $2, now() + interval '${DIAS} days')`,
    [huella(clave), correo],
  );
  cookies.set(GALLETA, clave, opcionesGalleta(DIAS * 86400));
}

export async function cerrarSesion(cookies: AstroCookies) {
  const clave = cookies.get(GALLETA)?.value;
  if (clave) await consultar("delete from sesiones where huella = $1", [huella(clave)]);
  cookies.delete(GALLETA, { path: "/", secure: SEGURA });
}

/** El nivel se lee de la base en cada petición: un cambio o retiro se aplica de inmediato. */
export async function usuarioActual(cookies: AstroCookies): Promise<Usuario | null> {
  const clave = cookies.get(GALLETA)?.value;
  if (!clave) return null;
  const [u] = await consultar<Usuario>(
    `select a.correo, a.nivel from sesiones s join accesos a using (correo)
     where s.huella = $1 and s.vence > now()`,
    [huella(clave)],
  );
  return u ?? null;
}

/** Nivel de un correo que acaba de entrar con Google. Crea al primer administrador si no hay ninguno. */
export async function nivelDe(correo: string): Promise<Nivel | null> {
  if (correo === process.env.ADMIN_INICIAL?.trim().toLowerCase()) {
    await consultar(
      `insert into accesos (correo, nivel) select $1::text, 'administrador'
       where not exists (select 1 from accesos where nivel = 'administrador')
       on conflict (correo) do update set nivel = 'administrador'`,
      [correo],
    );
  }
  const [a] = await consultar<{ nivel: Nivel }>("select nivel from accesos where correo = $1", [
    correo,
  ]);
  return a?.nivel ?? null;
}

export const json = (datos: unknown, status = 200) =>
  new Response(JSON.stringify(datos), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

export class Rechazo extends Error {
  constructor(
    public codigo: string,
    public status = 400,
    public detalle?: string,
  ) {
    super(codigo);
  }
}

export const mismoSitio = (ctx: APIContext) => ctx.request.headers.get("origin") === ctx.url.origin;

/** Envuelve cada ruta del panel: exige sesión y nivel, y que los cambios salgan del propio sitio. */
export const protegida =
  (minimo: Nivel, tarea: (ctx: APIContext, u: Usuario) => Promise<unknown>) =>
  async (ctx: APIContext) => {
    try {
      if (ctx.request.method !== "GET" && !mismoSitio(ctx)) throw new Rechazo("origen", 403);
      const u = await usuarioActual(ctx.cookies);
      if (!u) throw new Rechazo("sesion", 401);
      if (NIVELES.indexOf(u.nivel) < NIVELES.indexOf(minimo)) throw new Rechazo("permiso", 403);
      return json(await tarea(ctx, u));
    } catch (e) {
      if (e instanceof Rechazo) return json({ error: e.codigo, detalle: e.detalle }, e.status);
      console.error(e);
      return json({ error: "servidor" }, 500);
    }
  };

export const cuerpo = async (ctx: APIContext): Promise<Record<string, unknown>> => {
  const c: unknown = await ctx.request.json().catch(() => null);
  if (!c || typeof c !== "object") throw new Rechazo("datos");
  return c as Record<string, unknown>;
};

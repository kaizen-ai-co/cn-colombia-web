import { createHash, randomBytes } from "node:crypto";
import type { APIContext, AstroCookies } from "astro";
import { consultar } from "./db";
import type { Cuenta } from "./google";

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

/** `acceso` es la fila que le abre la puerta: su correo o el dominio de su empresa. */
export async function abrirSesion(cookies: AstroCookies, correo: string, acceso: string) {
  const clave = azar();
  await consultar("delete from sesiones where vence < now()");
  await consultar(
    `insert into sesiones (huella, correo, persona, vence) values ($1, $2, $3, now() + interval '${DIAS} days')`,
    [huella(clave), acceso, correo],
  );
  cookies.set(GALLETA, clave, opcionesGalleta(DIAS * 86400));
}

export async function cerrarSesion(cookies: AstroCookies) {
  const clave = cookies.get(GALLETA)?.value;
  if (clave) await consultar("delete from sesiones where huella = $1", [huella(clave)]);
  cookies.delete(GALLETA, { path: "/", secure: SEGURA });
}

/**
 * El nivel se lee de la base en cada petición: un cambio o retiro se aplica de inmediato.
 * Si la persona tiene fila propia, su nivel manda sobre el de la empresa.
 */
export async function usuarioActual(cookies: AstroCookies): Promise<Usuario | null> {
  const clave = cookies.get(GALLETA)?.value;
  if (!clave) return null;
  const [u] = await consultar<Usuario>(
    `select coalesce(s.persona, a.correo) as correo, coalesce(p.nivel, a.nivel) as nivel
     from sesiones s join accesos a on a.correo = s.correo
     left join accesos p on p.correo = s.persona
     where s.huella = $1 and s.vence > now()`,
    [huella(clave)],
  );
  return u ?? null;
}

/**
 * Fila que autoriza a quien acaba de entrar con Google: la de su correo o, si no hay, la de su
 * empresa («@empresa.com»). Crea al primer administrador si no hay ninguno.
 */
export async function accesoDe({ correo, empresa }: Cuenta): Promise<string | null> {
  if (correo === process.env.ADMIN_INICIAL?.trim().toLowerCase()) {
    await consultar(
      `insert into accesos (correo, nivel) select $1::text, 'administrador'
       where not exists (select 1 from accesos where nivel = 'administrador')
       on conflict (correo) do update set nivel = 'administrador'`,
      [correo],
    );
  }
  // El dominio sale del dato firmado de Workspace, no del texto del correo.
  const dominio = empresa && correo.endsWith(`@${empresa}`) ? `@${empresa}` : null;
  const filas = await consultar<{ correo: string }>(
    "select correo from accesos where correo in ($1, $2)",
    [correo, dominio],
  );
  return (filas.find((f) => f.correo === correo) ?? filas[0])?.correo ?? null;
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

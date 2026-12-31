import { createHash, randomBytes } from "node:crypto";
import type { APIRoute } from "astro";
import { esOficial } from "@/content/site";
import { textos } from "@/panel/datos";
import { contenidoPublicado } from "@/servidor/contenido";
import { consultar, hayBase } from "@/servidor/db";
import { json, mismoSitio, usuarioActual } from "@/servidor/sesion";

export const prerender = false;

const ROBOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|curl|wget/i;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TOPE_DIARIO = 300; // por visitante, para que nadie infle las cifras ni llene la base
const PAGINAS = new Set(
  Object.keys(import.meta.glob("/src/content/pages/*.json")).map((r) => {
    const nombre = r.split("/").at(-1)?.replace(".json", "");
    return nombre === "index" ? "/" : `/${nombre}`;
  }),
);

/** Huella que cambia cada día: cuenta visitantes sin guardar la IP ni poder seguir a nadie. */
async function visitante(ip: string, navegador: string) {
  await consultar(
    `insert into sales (dia, sal) values ((now() at time zone 'America/Bogota')::date, $1)
     on conflict do nothing`,
    [randomBytes(16).toString("hex")],
  );
  await consultar("delete from sales where dia < (now() at time zone 'America/Bogota')::date");
  const [{ sal }] = await consultar<{ sal: string }>("select sal from sales order by dia desc");
  return createHash("sha256").update(`${sal}|${ip}|${navegador}`).digest("hex").slice(0, 24);
}

/** Registra una página vista, una cotización iniciada o un WhatsApp abierto. */
export const POST: APIRoute = async (ctx) => {
  const nada = () => json({ ref: null });
  try {
    const navegador = ctx.request.headers.get("user-agent") ?? "";
    if (!hayBase() || !mismoSitio(ctx) || !navegador || ROBOT.test(navegador)) return nada();
    const d = (await ctx.request.json()) as Record<string, unknown>;
    const pagina = String(d.pagina ?? "").replace(/(.)\/$/, "$1");
    const visita = String(d.visita ?? "");
    const tipo = String(d.tipo ?? "");
    if (!["pagina", "inicia", "abre"].includes(tipo) || !UUID.test(visita)) return nada();
    const plan = pagina.startsWith("/destinos/") && pagina.slice(10);
    if (plan) {
      const { contenido } = await contenidoPublicado();
      if (!contenido.planes.some((p) => p.visible && p.id === plan)) return nada();
    } else if (!PAGINAS.has(pagina)) return nada();
    // Una dirección de prueba comparte la base con la web oficial: no suma visitas.
    const oficial = esOficial(ctx.url);
    if (!oficial && !import.meta.env.DEV) return nada();
    // En la web oficial no se cuenta al equipo.
    if (oficial && (await usuarioActual(ctx.cookies))) return nada();

    const utm = (d.utm ?? {}) as Record<string, unknown>;
    const ids = textos.plataformas
      .filter((p) => p.fuente === utm.source && p.medio === utm.medium)
      .map((p) => p.id);
    const [link] = ids.length
      ? await consultar<{ codigo: string; ref: string }>(
          `select codigo, ref from links
           where campana = $1 and anuncio = $2 and plataforma = any($3)`,
          [String(utm.campaign ?? ""), String(utm.content ?? ""), ids],
        )
      : [];
    const quien = await visitante(ctx.clientAddress, navegador);
    const dispositivo = /ipad|tablet/i.test(navegador)
      ? "tableta"
      : /mobi|android|iphone/i.test(navegador)
        ? "celular"
        : "computador";
    await consultar(
      `insert into eventos (tipo, visita, visitante, pagina, link, dispositivo)
       select $1, $2, $3, $4, $5, $6
       where (select count(*) from eventos where visitante = $3
              and creado > now() - interval '1 day') < ${TOPE_DIARIO}
       on conflict do nothing`,
      [tipo, visita, quien, pagina, link?.codigo ?? null, dispositivo],
    );
    return json({ ref: link?.ref ?? null });
  } catch (e) {
    console.error(e);
    return nada(); // medir nunca debe dañar la visita
  }
};

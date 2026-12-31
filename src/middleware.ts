import { defineMiddleware } from "astro:middleware";
import { site } from "@/content/site";
import { conConexionPropia } from "@/servidor/db";

/**
 * Lo que Cloudflare necesita y Vercel ya hacía solo: guardar unos segundos las páginas públicas y
 * abrir la base por visita. En Vercel no cambia nada.
 */
const EN_CLOUDFLARE = globalThis.navigator?.userAgent === "Cloudflare-Workers";
const OFICIAL = new URL(site.url).host;
const NAVEGADOR = "x-cache-navegador";

type Guardado = { default: Cache };

/** Segundos que la respuesta permite guardar en el servidor. Sin `s-maxage` no se guarda. */
const segundos = (h: Headers) =>
  Number(/s-maxage=(\d+)/.exec(h.get("cdn-cache-control") ?? h.get("cache-control") ?? "")?.[1]);

const entregar = (r: Response) => {
  const copia = new Response(r.body, r);
  copia.headers.set("cache-control", r.headers.get(NAVEGADOR) ?? "no-store");
  copia.headers.delete(NAVEGADOR);
  return copia;
};

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (!EN_CLOUDFLARE || ctx.isPrerendered) return next();
  const { url, request } = ctx;
  if (url.host === `www.${OFICIAL}`)
    return ctx.redirect(new URL(url.pathname + url.search, site.url).href, 308);

  const esperar = (p: Promise<unknown>) => ctx.locals.cfContext.waitUntil(p);
  // El borrador depende de quién lo pide: nunca se busca ni se guarda. En desarrollo tampoco.
  if (import.meta.env.DEV || request.method !== "GET" || url.searchParams.has("borrador"))
    return conConexionPropia(next, esperar);

  const cache = (caches as unknown as Guardado).default;
  const llave = url.origin + url.pathname; // las etiquetas de campaña no cambian la página
  const guardada = await cache.match(llave);
  if (guardada) return entregar(guardada);

  const r = await conConexionPropia(next, esperar);
  const tope = segundos(r.headers);
  if (r.status === 200 && tope > 0 && !r.headers.has("set-cookie")) {
    const copia = new Response(r.clone().body, r);
    copia.headers.set(NAVEGADOR, r.headers.get("cache-control") ?? "no-store");
    copia.headers.set("cache-control", `public, max-age=${tope}`);
    esperar(cache.put(llave, copia));
  }
  return r;
});

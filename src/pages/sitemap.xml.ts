import type { APIRoute } from "astro";
import { tieneDetalle } from "@/contenido/aplicar";
import { paginas } from "@/contenido/base";
import { site } from "@/content/site";
import { contenidoPublicado } from "@/servidor/contenido";

export const prerender = false;

export const GET: APIRoute = async () => {
  const { contenido, firme } = await contenidoPublicado();
  const rutas = [
    ...Object.keys(paginas)
      .filter((p) => !paginas[p].noindex && p !== "404")
      .map((p) => (p === "index" ? "/" : `/${p}`)),
    ...contenido.planes.filter((p) => p.visible && tieneDetalle(p)).map((p) => `/destinos/${p.id}`),
  ];
  const urls = rutas.map((r) => `<url><loc>${new URL(r, site.url).href}</loc></url>`).join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    {
      headers: {
        "content-type": "application/xml",
        "cache-control": firme ? "public, s-maxage=300" : "no-store",
      },
    },
  );
};

import type { APIRoute } from "astro";
import { ANCHOS } from "@/contenido/limites";
import { verFoto } from "@/servidor/fotos";

export const prerender = false;

/** Foto subida desde el panel. Cada foto tiene su dirección propia y nunca cambia. */
export const GET: APIRoute = async ({ params }) => {
  const [, id, ancho] = /^([a-z0-9]{20})-(\d+)$/.exec(params.foto ?? "") ?? [];
  if (!id || !(ANCHOS as readonly number[]).includes(Number(ancho)))
    return new Response(null, { status: 404 });
  try {
    const f = await verFoto(id, Number(ancho));
    if (!f) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(f.datos), {
      headers: {
        "content-type": f.tipo,
        "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response(null, { status: 503, headers: { "cache-control": "no-store" } });
  }
};

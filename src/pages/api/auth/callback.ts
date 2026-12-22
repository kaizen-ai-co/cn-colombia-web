import type { APIRoute } from "astro";
import { correoDe } from "@/servidor/google";
import { abrirSesion, json, mismoSitio, nivelDe } from "@/servidor/sesion";

export const prerender = false;

// Google devuelve la ficha después del #, que el navegador no envía al servidor.
// Esta página la pasa por POST y la quita de la dirección.
const PUENTE = `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><script>
const datos = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
history.replaceState(null, "", location.pathname);
fetch(location.pathname, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(datos),
})
  .then((r) => r.json())
  .then((r) => location.replace(r.ir))
  .catch(() => location.replace("/admin?aviso=fallo"));
</script>`;

export const GET: APIRoute = () =>
  new Response(PUENTE, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "same-origin",
    },
  });

export const POST: APIRoute = async (ctx) => {
  const ir = (aviso?: string) => json({ ir: aviso ? `/admin?aviso=${aviso}` : "/admin" });
  const [estado, nonce] = (ctx.cookies.get("entrada")?.value ?? "").split(".");
  ctx.cookies.delete("entrada", { path: "/" });
  try {
    const d = (await ctx.request.json()) as { id_token?: unknown; state?: unknown };
    if (!mismoSitio(ctx) || !estado || d.state !== estado || typeof d.id_token !== "string") {
      return ir("fallo");
    }
    const correo = await correoDe(d.id_token, nonce);
    if (!correo) return ir("fallo");
    if (!(await nivelDe(correo))) return ir("sin-acceso");
    await abrirSesion(ctx.cookies, correo);
    return ir();
  } catch (e) {
    console.error(e);
    return ir("fallo");
  }
};

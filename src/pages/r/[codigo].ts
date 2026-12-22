import type { APIRoute } from "astro";
import { urlCompleta, type LinkPauta } from "@/panel/datos";
import { consultar } from "@/servidor/db";

export const prerender = false;

/** Link corto. Uno archivado sigue funcionando: puede estar impreso. */
export const GET: APIRoute = async ({ params, url, redirect }) => {
  try {
    const [link] = await consultar<LinkPauta>("select * from links where codigo = $1", [
      params.codigo,
    ]);
    return redirect(link ? urlCompleta(url.origin, link) : "/");
  } catch (e) {
    console.error(e);
    return redirect("/"); // sin base, la persona igual llega a la web
  }
};

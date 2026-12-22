import type { APIRoute } from "astro";
import { hayGoogle, urlEntrada } from "@/servidor/google";
import { azar, opcionesGalleta } from "@/servidor/sesion";

export const prerender = false;

export const GET: APIRoute = ({ cookies, url, redirect }) => {
  if (!hayGoogle()) return redirect("/admin");
  const [estado, nonce] = [azar(), azar()];
  cookies.set("entrada", `${estado}.${nonce}`, opcionesGalleta(600));
  return redirect(urlEntrada(url.origin, estado, nonce));
};

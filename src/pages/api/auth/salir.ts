import type { APIRoute } from "astro";
import { cerrarSesion, json, mismoSitio } from "@/servidor/sesion";

export const prerender = false;

export const POST: APIRoute = async (ctx) => {
  if (!mismoSitio(ctx)) return json({ error: "origen" }, 403);
  await cerrarSesion(ctx.cookies);
  return json({ ok: true });
};

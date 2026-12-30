import { publicar } from "@/servidor/contenido";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const POST = protegida("editor", async (ctx, u) => publicar(u, (await cuerpo(ctx)).version));

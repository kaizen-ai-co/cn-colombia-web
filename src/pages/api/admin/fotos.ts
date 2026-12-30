import { subirFoto } from "@/servidor/fotos";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const POST = protegida("editor", async (ctx, u) => subirFoto(u, await cuerpo(ctx)));

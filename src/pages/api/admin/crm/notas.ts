import { agregarNota } from "@/servidor/crm";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const POST = protegida("editor", async (ctx, u) => agregarNota(u, await cuerpo(ctx)));

import { agregarNota } from "@/servidor/crm";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const POST = protegida("asesor", async (ctx, u) => agregarNota(u, await cuerpo(ctx)));

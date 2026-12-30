import { verContacto } from "@/servidor/crm";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

// POST y no GET: deja registro, así que no debe dispararse desde un enlace ni quedar en caché.
export const POST = protegida("administrador", async (ctx, u) => verContacto(u, await cuerpo(ctx)));

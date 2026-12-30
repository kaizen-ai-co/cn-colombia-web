import { cambiarCliente, listarClientes } from "@/servidor/crm";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const GET = protegida("lector", ({ url }, u) => listarClientes(u, url));
export const PATCH = protegida("asesor", async (ctx, u) => cambiarCliente(u, await cuerpo(ctx)));

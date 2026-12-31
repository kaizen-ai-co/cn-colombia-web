import { protegida } from "@/servidor/sesion";
import { crearEnlace, verWhatsApp } from "@/servidor/whatsapp";

export const prerender = false;

export const GET = protegida("administrador", () => verWhatsApp());
export const POST = protegida("administrador", (_ctx, u) => crearEnlace(u));

import { estadoEditor, guardarBorrador } from "@/servidor/contenido";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const GET = protegida("editor", estadoEditor);

export const PUT = protegida("editor", async (ctx, u) => {
  const d = await cuerpo(ctx);
  return guardarBorrador(u, d.contenido, d.version);
});

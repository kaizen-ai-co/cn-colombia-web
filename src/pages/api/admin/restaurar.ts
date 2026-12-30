import { restaurar } from "@/servidor/contenido";
import { cuerpo, protegida } from "@/servidor/sesion";

export const prerender = false;

export const POST = protegida("editor", async (ctx, u) => {
  const d = await cuerpo(ctx);
  return restaurar(u, d.id, d.version);
});

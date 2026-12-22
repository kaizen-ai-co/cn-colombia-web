import { PERIODOS } from "@/panel/datos";
import { resumen } from "@/servidor/metricas";
import { protegida, Rechazo } from "@/servidor/sesion";

export const prerender = false;

export const GET = protegida("lector", async ({ url }) => {
  const dias = Number(url.searchParams.get("dias"));
  if (!PERIODOS.includes(dias)) throw new Rechazo("datos");
  return resumen(dias, url.searchParams.get("origen") ?? "");
});

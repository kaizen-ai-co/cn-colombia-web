import type { APIRoute } from "astro";
import { correoDe } from "@/servidor/google";
import { abrirSesion, nivelDe } from "@/servidor/sesion";

export const prerender = false;

export const GET: APIRoute = async ({ cookies, url, redirect }) => {
  const [estado, nonce, verificador] = (cookies.get("entrada")?.value ?? "").split(".");
  cookies.delete("entrada", { path: "/" });
  const codigo = url.searchParams.get("code");
  if (!codigo || !verificador || url.searchParams.get("state") !== estado) {
    return redirect("/admin?aviso=fallo");
  }
  try {
    const correo = await correoDe(codigo, url.origin, nonce, verificador);
    if (!correo) return redirect("/admin?aviso=fallo");
    if (!(await nivelDe(correo))) return redirect("/admin?aviso=sin-acceso");
    await abrirSesion(cookies, correo);
    return redirect("/admin");
  } catch (e) {
    console.error(e);
    return redirect("/admin?aviso=fallo");
  }
};

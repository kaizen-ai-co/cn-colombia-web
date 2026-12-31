// Corre en local lo que `npm run build` prepara para Cloudflare, con su mismo motor (workerd).
// Sin DATABASE_URL las páginas salen con el contenido del repo.
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";

/** Páginas públicas del repo (las de los planes dependen del panel). */
export const paginas = readdirSync("src/content/pages")
  .map((f) => f.replace(".json", ""))
  .filter((p) => p !== "404")
  .map((p) => (p === "index" ? "/" : `/${p}`));

export async function levantar(puerto) {
  if (!existsSync("dist/server")) throw new Error("Falta el build. Corre primero: npm run build");
  const proceso = spawn("npx", ["astro", "preview", "--port", String(puerto)], {
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    // La primera pasa las variables al motor; la segunda evita que Astro se vaya a segundo plano.
    env: {
      ...process.env,
      CLOUDFLARE_INCLUDE_PROCESS_ENV: "true",
      ASTRO_PREVIEW_BACKGROUND: "0",
    },
  });
  let salida = "";
  proceso.stdout.on("data", (d) => (salida += d));
  proceso.stderr.on("data", (d) => (salida += d));
  const close = () => {
    try {
      process.kill(-proceso.pid); // el motor corre como hijo: se cierra todo el grupo
    } catch {
      // Ya había terminado.
    }
  };
  process.on("exit", close);
  for (let i = 0; i < 120; i++) {
    if (proceso.exitCode !== null) break;
    const r = await fetch(`http://localhost:${puerto}/`).catch(() => null);
    if (r?.ok) return { close };
    await new Promise((ok) => setTimeout(ok, 500));
  }
  close();
  throw new Error(`El sitio no arrancó:\n${salida}`);
}

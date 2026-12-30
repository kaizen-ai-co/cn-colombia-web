// Corre en local lo que `npm run build` prepara para Vercel: archivos estáticos y páginas del servidor.
// Sin DATABASE_URL las páginas salen con el contenido del repo.
import { createServer } from "node:http";
import { existsSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const SALIDA = resolve(".vercel/output");
const FUNCION = join(SALIDA, "functions/_render.func/.vercel/output/server/entry.mjs");
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** Páginas públicas del repo (las de los planes dependen del panel). */
export const paginas = readdirSync("src/content/pages")
  .map((f) => f.replace(".json", ""))
  .filter((p) => p !== "404")
  .map((p) => (p === "index" ? "/" : `/${p}`));

export async function levantar(puerto) {
  if (!existsSync(FUNCION)) throw new Error("Falta el build. Corre primero: npm run build");
  const { default: app } = await import(pathToFileURL(FUNCION).href);
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${puerto}`);
    if (extname(url.pathname))
      try {
        const datos = await readFile(join(SALIDA, "static", normalize(url.pathname)));
        res.writeHead(200, {
          "content-type": TIPOS[extname(url.pathname)] ?? "application/octet-stream",
        });
        return res.end(datos);
      } catch {
        // No es un archivo: lo responde la función.
      }
    const partes = [];
    for await (const p of req) partes.push(p);
    const r = await app.fetch(
      new Request(url, {
        method: req.method,
        headers: { "x-forwarded-for": "127.0.0.1", ...req.headers },
        body: partes.length ? Buffer.concat(partes) : undefined,
      }),
    );
    const cabeceras = Object.fromEntries(r.headers);
    const cookies = r.headers.getSetCookie();
    if (cookies.length) cabeceras["set-cookie"] = cookies;
    res.writeHead(r.status, cabeceras);
    res.end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((listo) => servidor.listen(puerto, listo));
  return servidor;
}

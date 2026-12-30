// Compila el sitio en una carpeta temporal y lo sirve junto con la función, en un puerto libre.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { chromium } from "@playwright/test";
import { POST } from "../../api/cotizacion.js";

const TIPOS = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

export const abrirNavegador = () =>
  chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());

export async function sitio(entorno = {}) {
  const carpeta = await mkdtemp(join(tmpdir(), "sitio-"));
  await promisify(execFile)(
    process.execPath,
    ["node_modules/astro/bin/astro.mjs", "build", "--outDir", carpeta],
    { env: { ...process.env, ...entorno } },
  );
  const servidor = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://local");
    if (pathname === "/api/cotizacion") {
      const partes = [];
      for await (const p of req) partes.push(p);
      const r = await POST(
        new Request(`http://local${pathname}`, {
          method: "POST",
          headers: req.headers,
          body: Buffer.concat(partes),
        }),
      );
      return res.writeHead(r.status, Object.fromEntries(r.headers)).end(await r.text());
    }
    const archivo = extname(pathname) ? pathname : join(pathname, "index.html");
    try {
      const datos = await readFile(join(carpeta, archivo));
      res.writeHead(200, { "content-type": TIPOS[extname(archivo)] ?? "" }).end(datos);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
  return {
    base: `http://127.0.0.1:${servidor.address().port}`,
    cerrar: async () => {
      servidor.closeAllConnections();
      await new Promise((listo) => servidor.close(listo));
      await rm(carpeta, { recursive: true, force: true });
    },
  };
}

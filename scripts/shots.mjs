// Capturas de evidencia en 390px (móvil) y 1440px (escritorio) de todas las páginas estáticas de dist/client/.
// El panel /admin necesita servidor y sesión: no sale aquí.
// Uso: npm run build && npm run shots   → archivos en screenshots/<fecha>/
// Usa Chrome instalado; si no existe, Chromium de Playwright (npx playwright install chromium).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { extname, join, normalize, relative } from "node:path";
import { chromium } from "@playwright/test";

const DIST = "dist/client";
const PORT = 4322;
const BASE = `http://localhost:${PORT}`;
const WIDTHS = [
  { name: "390", width: 390, height: 844 },
  { name: "1440", width: 1440, height: 900 },
];

if (!existsSync(DIST)) {
  console.error("No existe dist/. Corre primero: npm run build");
  process.exit(1);
}

const routes = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n === "index.html") routes.push("/" + relative(DIST, dir).split("\\").join("/"));
  }
})(DIST);
const paths = routes.map((r) => (r === "/" ? "/" : r.replace(/^\/+/, "/") + "/"));

// Servidor estático mínimo: el adaptador de Vercel no trae `astro preview`.
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const server = createServer(async (req, res) => {
  const ruta = normalize(decodeURIComponent(new URL(req.url, BASE).pathname));
  const archivo = join(DIST, extname(ruta) ? ruta : join(ruta, "index.html"));
  try {
    const datos = await readFile(archivo);
    res.writeHead(200, { "content-type": TIPOS[extname(archivo)] ?? "application/octet-stream" });
    res.end(datos);
  } catch {
    res.writeHead(404).end();
  }
}).listen(PORT);

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const out = join("screenshots", stamp);
mkdirSync(out, { recursive: true });

let browser;
try {
  browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  // Un ancho por pestaña, en paralelo.
  const capturar = async (w) => {
    const page = await browser.newPage({ viewport: { width: w.width, height: w.height } });
    for (const p of paths) {
      await page.goto(BASE + p, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      // Las secciones aparecen al bajar: se recorre la página antes de la captura.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
          scrollTo({ top: y, behavior: "instant" });
          await new Promise((r) => setTimeout(r, 60));
        }
        scrollTo({ top: 0, behavior: "instant" });
        // Las imágenes diferidas que siguen fuera de vista no cargan: no se esperan.
        const listas = [...document.images].filter((i) => i.complete);
        await Promise.all(listas.map((i) => i.decode().catch(() => {})));
      });
      await page.waitForTimeout(700);
      const file = join(
        out,
        `${(p.replace(/\//g, "_") || "_").replace(/^_|_$/g, "") || "inicio"}-${w.name}.png`,
      );
      await page.screenshot({ path: file, fullPage: true });
      console.log(`${overflow ? "⚠ scroll horizontal" : "✔"} ${w.name}px ${p} → ${file}`);
    }
    await page.close();
  };
  await Promise.all(WIDTHS.map(capturar));
} catch (e) {
  console.error("✖", e.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.close();
}

// Revisa enlaces internos y anclas de las páginas públicas (correr después de `npm run build`).
// Externos no se consultan para no depender de la red; se listan para revisión manual.
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { levantar, paginas } from "./servidor-local.mjs";

const PUERTO = 4323;
const BASE = `http://localhost:${PUERTO}`;
const servidor = await levantar(PUERTO);

const leidas = new Map(); // ruta → { html, ids } o null si no existe
const leer = async (ruta) => {
  if (!leidas.has(ruta)) {
    const r = await fetch(BASE + ruta);
    const html = r.ok ? await r.text() : "";
    leidas.set(
      ruta,
      r.ok && {
        html,
        ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])),
      },
    );
  }
  return leidas.get(ruta);
};
const esArchivo = (ruta) => {
  const f = join(".vercel/output/static", decodeURIComponent(ruta));
  return existsSync(f) && statSync(f).isFile();
};

const rotos = [];
const externos = new Set();
const porVer = [...paginas];
const vistas = new Set(porVer);
for (const desde of porVer) {
  const pagina = await leer(desde);
  if (!pagina) {
    rotos.push(`${desde} (no abre)`);
    continue;
  }
  for (const [, crudo] of pagina.html.matchAll(/<a\s[^>]*href="([^"]+)"/g)) {
    const href = crudo.replaceAll("&amp;", "&").replaceAll("&#38;", "&");
    if (/^(mailto:|tel:|https?:)/.test(href)) {
      if (href.startsWith("http")) externos.add(href);
      continue;
    }
    const url = new URL(href, BASE + desde);
    if (esArchivo(url.pathname)) continue;
    const destino = await leer(url.pathname);
    const ancla = url.hash.slice(1);
    if (!destino) rotos.push(`${desde} → ${href} (no existe la página)`);
    else if (ancla && !destino.ids.has(ancla))
      rotos.push(`${desde} → ${href} (no existe el ancla #${ancla})`);
    else if (!vistas.has(url.pathname) && !url.pathname.startsWith("/admin")) {
      vistas.add(url.pathname); // las páginas de planes se descubren por sus enlaces
      porVer.push(url.pathname);
    }
  }
}
servidor.close();

if (externos.size)
  console.log(
    `Enlaces externos para revisar a mano (${externos.size}):\n  ${[...externos].join("\n  ")}`,
  );
if (rotos.length) {
  console.error(`\n✖ ${rotos.length} enlace(s) roto(s):\n  ${rotos.join("\n  ")}`);
  process.exit(1);
}
console.log(`✔ Enlaces internos OK en ${porVer.length} página(s).`);
process.exit(0);

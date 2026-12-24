// Genera public/og-default.png (1200×630) con el nombre del sitio y los tokens de marca.
// Correr cuando cambie la marca: npm run og
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const site = JSON.parse(readFileSync("src/content/site.config.json", "utf8"));
const tokens = readFileSync("src/styles/tokens.css", "utf8");
// setContent no resuelve rutas locales: las fuentes y el logo van incrustados.
const datos = (ruta, tipo) => `data:${tipo};base64,${readFileSync(ruta).toString("base64")}`;
const fuente = (familia, archivo) =>
  `@font-face{font-family:"${familia}";font-weight:100 900;src:url(${datos(`public/fonts/${archivo}`, "font/woff2")})}`;
const logo = datos(`public${site.footer.logo.src}`, "image/webp");
const esc = (s) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const html = `<!doctype html><html><head><style>${fuente("Montserrat", "montserrat-latin-wght-normal.woff2")}
  ${fuente("Lora", "lora-latin-wght-normal.woff2")}
  ${tokens}
  body{margin:0;width:1200px;height:630px;display:flex;flex-direction:column;justify-content:center;
  padding:0 96px;box-sizing:border-box;background:var(--k-color-primary);color:var(--k-color-primary-fg);
  font-family:var(--k-font-display)}
  img{width:200px;margin:0 0 32px} h1{font-size:68px;margin:0;line-height:1.1;letter-spacing:-.015em}
  p{font:400 32px/1.45 var(--k-font-body);margin:24px 0 0;max-width:960px}
</style></head><body><img src="${logo}" alt="" /><h1>${esc(site.name)}</h1><p>${esc(site.description)}</p></body></html>`;

const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/og-default.png" });
await browser.close();
console.log("✔ public/og-default.png");

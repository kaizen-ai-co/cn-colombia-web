// @ts-check
import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import cloudflare from "@astrojs/cloudflare";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";

// La URL pública vive en el contenido, no aquí: src/content/site.config.json
const site = JSON.parse(
  readFileSync(new URL("./src/content/site.config.json", import.meta.url), "utf8"),
);

export default defineConfig({
  site: site.url,
  trailingSlash: "ignore",
  // Las páginas se arman en el servidor con lo último publicado en el panel y se guardan unos
  // segundos. Sin base de datos usan el contenido del repo.
  // La web vive en Cloudflare. Vercel define VERCEL=1 al compilar: sigue sirviendo como respaldo
  // hasta que se apague, y entonces se quita su adaptador.
  adapter: process.env.VERCEL ? vercel() : cloudflare({ imageService: "passthrough" }),
  session: false, // el panel tiene sus propias sesiones en la base
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});

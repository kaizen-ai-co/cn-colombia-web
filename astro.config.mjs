// @ts-check
import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";

// La URL pública vive en el contenido, no aquí: src/content/site.config.json
const site = JSON.parse(
  readFileSync(new URL("./src/content/site.config.json", import.meta.url), "utf8"),
);

export default defineConfig({
  site: site.url,
  trailingSlash: "ignore",
  // Las páginas se arman en el servidor con lo último publicado en el panel y Vercel las guarda
  // unos segundos. Sin base de datos usan el contenido del repo.
  adapter: vercel(),
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});

import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { pageSchema } from "./content/schemas";

// Cada archivo src/content/pages/<slug>.json es una ruta. "index" es la portada.
const pages = defineCollection({
  loader: glob({ pattern: "*.json", base: "./src/content/pages" }),
  schema: pageSchema,
});

export const collections = { pages };

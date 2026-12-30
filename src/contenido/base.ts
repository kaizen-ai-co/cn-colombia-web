import type { Page } from "@/content/schemas";
import { pageSchema } from "@/content/schemas";
import { site } from "@/content/site";
import type { Contenido, Foto } from "./esquema";
import { LEGALES } from "./limites";

/** Contenido de fábrica: sale de los JSON del repo y se usa mientras no se publique nada en el panel. */
const archivos = import.meta.glob<unknown>("/src/content/pages/*.json", {
  eager: true,
  import: "default",
});

export const paginas: Record<string, Page> = Object.fromEntries(
  Object.entries(archivos).map(([ruta, datos]) => [
    ruta.split("/").at(-1)!.replace(".json", ""),
    pageSchema.parse(datos),
  ]),
);

export const seccion = <T extends Page["sections"][number]["type"]>(slug: string, tipo: T) => {
  const s = paginas[slug]?.sections.find((x) => x.type === tipo);
  if (!s) throw new Error(`Falta la sección ${tipo} en ${slug}.json`);
  return s as Extract<Page["sections"][number], { type: T }>;
};

export const slug = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

type Imagen = NonNullable<ReturnType<typeof seccion<"cabecera">>["imagen"]>;
/** Todas las imágenes que ya trae la web, por su dirección. */
export const imagenes = new Map<string, Imagen>();
const juntar = (x: unknown): void => {
  if (Array.isArray(x)) return x.forEach(juntar);
  if (!x || typeof x !== "object") return;
  const o = x as Partial<Imagen>;
  if (o.src?.startsWith("/img/") && o.alt) imagenes.set(o.src, o as Imagen);
  Object.values(x).forEach(juntar);
};
juntar(paginas);

const aFoto = (i: Imagen): Foto => ({
  ref: i.src,
  alt: i.alt,
  tipo: i.aviso ? "ia" : "ejemplo",
  ancho: i.width,
  alto: i.height,
});
export const fotosBase = [...imagenes.values()].map(aFoto);

const portada = seccion("index", "portada");
const enInicio = new Set(seccion("index", "destinos").fichas.map((f) => f.titulo));

export const contenidoBase: Contenido = {
  portada: {
    titulo: portada.heading,
    texto: portada.intro,
    foto: aFoto(portada.imagen),
    pie: portada.pie,
  },
  cinta: seccion("index", "cinta").items,
  planes: seccion("destinos", "destinos").fichas.map((f) => ({
    id: slug(f.titulo),
    visible: true,
    destacado: enInicio.has(f.titulo),
    ejemplo: true,
    lugar: f.lugar,
    titulo: f.titulo,
    texto: f.texto,
    duracion: "",
    precio: { monto: null, moneda: "COP", desde: true },
    foto: f.imagen ? aFoto(f.imagen) : null,
    dias: f.dias,
    incluye: [],
    noIncluye: [],
    condiciones: "",
  })),
  servicios: seccion("servicios", "servicios").items.map((s) => ({
    id: slug(s.titulo),
    visible: true,
    titulo: s.titulo,
    texto: s.texto,
    foto: aFoto(s.imagen),
  })),
  clientes: [],
  contacto: {
    whatsapp: site.whatsapp.numero,
    correo: site.footer.empresa.correo,
    horario: "",
    redes: { instagram: "", facebook: "", tiktok: "", youtube: "" },
  },
  legales: Object.fromEntries(LEGALES.map((l) => [l, ""])) as Contenido["legales"],
};

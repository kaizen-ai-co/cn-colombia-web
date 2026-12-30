import { z } from "astro/zod";

/** Esquemas del contenido. Todo texto, precio, lista o imagen visible pasa por aquí. */

export const linkSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
});

export const imageSchema = z.object({
  src: z.string().min(1),
  srcset: z.string().optional(),
  sizes: z.string().optional(),
  alt: z.string(), // "" solo si la imagen es decorativa
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  /** Aviso visible sobre la imagen. Obligatorio si la imagen se creó con IA. */
  aviso: z.string().min(1).optional(),
});

/** Estado honesto de cada función: Disponible / Prototipo / Pendiente. */
export const featureStatus = z.enum(["disponible", "prototipo", "pendiente"]);
export const estadoSchema = z.object({ status: featureStatus, label: z.string().min(1) });

export const siteConfigSchema = z.object({
  name: z.string().min(1),
  url: z.url(),
  /** false mientras el sitio sea vista previa: agrega noindex a todas las páginas. */
  indexar: z.boolean().default(true),
  lang: z.string().default("es"),
  locale: z.string().default("es_CO"),
  description: z.string().min(1).max(160),
  ogImage: imageSchema,
  skipLinkLabel: z.string().min(1),
  menuLabel: z.string().min(1),
  logo: imageSchema,
  nav: z.array(linkSchema),
  headerCta: linkSchema,
  barraMovil: linkSchema,
  whatsapp: z.object({
    numero: z.string().regex(/^\d{10,15}$/), // con indicativo, sin +
    plantilla: z.string().min(1), // admite {destino}, {mes} y {viajeros}
    referencia: z.string().min(1), // admite {ref}: de qué anuncio llegó la persona
    errorFaltan: z.string().min(1), // admite {faltan}
    faltaDestino: z.string().min(1),
    faltaConsentimiento: z.string().min(1),
    conector: z.string().min(1),
    listo: z.string().min(1),
    abrir: z.string().min(1),
  }),
  movimiento: z.object({
    reducir: z.string().min(1),
    activar: z.string().min(1),
    sistema: z.string().min(1),
  }),
  footer: z.object({
    logo: imageSchema,
    empresa: z.object({
      heading: z.string().min(1),
      datos: z.array(z.string().min(1)).min(1),
      correo: z.email(),
      redes: z.array(linkSchema).default([]),
    }),
    legal: z.object({ heading: z.string().min(1), links: z.array(linkSchema).min(1) }),
    avisos: z.array(z.string().min(1)),
    nota: z.string().min(1),
    creditos: z.string().min(1),
  }),
});

// ---- Secciones (una por componente en src/components/sections) ----

const base = { id: z.string().regex(/^[a-z0-9-]+$/) };

/** Íconos Phosphor copiados en src/icons (MIT). */
export const iconoSchema = z.enum([
  "airplane-tilt",
  "airplane-takeoff",
  "airplane-landing",
  "bed",
  "first-aid",
  "identification-card",
  "map-trifold",
  "suitcase-rolling",
  "whatsapp-logo",
  "calendar-check",
  "chat-circle-dots",
  "users-three",
  "compass",
  "ticket",
  "map-pin",
  "globe-hemisphere-west",
  "play-circle",
  "image",
]);
export type Icono = z.infer<typeof iconoSchema>;

export const portadaSchema = z.object({
  type: z.literal("portada"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1),
  imagen: imageSchema,
  pie: z.string().min(1),
  cotizar: z.object({
    heading: z.string().min(1),
    estado: estadoSchema,
    destino: z.object({ label: z.string().min(1), placeholder: z.string() }),
    mes: z.object({ label: z.string().min(1), opciones: z.array(z.string().min(1)).min(1) }),
    viajeros: z.object({
      label: z.string().min(1),
      opciones: z.array(z.string().min(1)).min(1),
      seleccionado: z.string().min(1),
    }),
    consentimiento: z.string().min(1),
    enviar: z.string().min(1),
  }),
});

export const confianzaSchema = z.object({
  type: z.literal("confianza"),
  ...base,
  ariaLabel: z.string().min(1),
  sello: imageSchema,
  datos: z
    .array(
      z.object({
        titulo: z.string().min(1),
        texto: z.string().min(1),
        enlace: linkSchema.optional(),
      }),
    )
    .min(1),
});

export const etapasSchema = z.object({
  type: z.literal("etapas"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1),
  pasos: z
    .array(z.object({ icono: iconoSchema, titulo: z.string().min(1), texto: z.string().min(1) }))
    .min(2),
  cta: linkSchema,
});

const fichaSchema = z.object({
  lugar: z.string().min(1),
  titulo: z.string().min(1),
  texto: z.string().min(1),
  imagen: imageSchema.optional(), // sin foto con licencia: fondo de marca
  dias: z.array(z.object({ dia: z.string().min(1), texto: z.string().min(1) })).default([]),
  valor: z.object({ label: z.string().min(1), monto: z.string().min(1) }), // «Por definir» hasta aprobación
  cta: linkSchema.optional(),
  detalle: linkSchema.optional(), // página propia del plan
});

/** Página de un plan del catálogo. Sus datos salen del panel. */
export const planSchema = z.object({
  type: z.literal("plan"),
  ...base,
  heading: z.string().min(1),
  lugar: z.string().min(1),
  intro: z.string().min(1),
  duracion: z.string().min(1).optional(),
  imagen: imageSchema.optional(),
  estado: estadoSchema.optional(),
  dias: z.array(z.object({ dia: z.string().min(1), texto: z.string().min(1) })),
  incluye: z.array(z.string().min(1)),
  noIncluye: z.array(z.string().min(1)),
  condiciones: z.array(z.string().min(1)),
  valor: z.object({ label: z.string().min(1), monto: z.string().min(1) }),
  cta: linkSchema,
  volver: linkSchema,
  titulos: z.object({
    duracion: z.string().min(1),
    itinerario: z.string().min(1),
    incluye: z.string().min(1),
    noIncluye: z.string().min(1),
    condiciones: z.string().min(1),
  }),
});

export const destinosSchema = z.object({
  type: z.literal("destinos"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1),
  estado: estadoSchema.optional(),
  fichas: z.array(fichaSchema).min(1),
});

export const serviciosSchema = z.object({
  type: z.literal("servicios"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1).optional(),
  items: z
    .array(
      z.object({
        icono: iconoSchema,
        titulo: z.string().min(1),
        texto: z.string().min(1),
        imagen: imageSchema,
      }),
    )
    .min(1),
});

/** Clientes: videos y fotos. Sin `src` se muestra el espacio reservado con su etiqueta. */
export const clientesSchema = z.object({
  type: z.literal("clientes"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1).optional(),
  items: z
    .array(
      z.discriminatedUnion("tipo", [
        z.object({
          tipo: z.literal("video"),
          etiqueta: z.string().min(1),
          src: z.string().min(1).optional(),
          subtitulos: z.string().min(1).optional(), // .vtt; un video sin subtítulos no se muestra
          poster: z.string().min(1).optional(),
        }),
        z.object({
          tipo: z.literal("foto"),
          etiqueta: z.string().min(1),
          imagen: imageSchema.optional(),
        }),
      ]),
    )
    .min(1),
});

/** Cinta de destinos en movimiento (decorativa; se detiene con movimiento reducido). */
export const cintaSchema = z.object({
  type: z.literal("cinta"),
  ...base,
  ariaLabel: z.string().min(1),
  lema: z.string().min(1),
  items: z.array(z.string().min(1)).min(3),
});

export const exteriorSchema = z.object({
  type: z.literal("exterior"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1),
  horarios: z.array(z.object({ lugar: z.string().min(1), detalle: z.string().min(1) })).min(1),
  cta: linkSchema,
  globo: z.object({
    ariaLabel: z.string().min(1),
    miami: z.string().min(1),
    madrid: z.string().min(1),
    bogota: z.string().min(1),
    bogotaSub: z.string().min(1),
  }),
});

export const cierreSchema = z.object({
  type: z.literal("cierre"),
  ...base,
  heading: z.string().min(1),
  texto: z.string().min(1).optional(),
  cta: linkSchema,
  imagen: imageSchema.optional(),
});

/** Encabezado de páginas internas: el <h1>, una entrada y su estado opcional. */
export const cabeceraSchema = z.object({
  type: z.literal("cabecera"),
  ...base,
  heading: z.string().min(1),
  intro: z.string().min(1),
  estado: estadoSchema.optional(),
  imagen: imageSchema.optional(),
  pie: z.string().min(1).optional(),
});

/** Páginas de texto (legales, 404): encabezado, estado y párrafos. */
export const textoSchema = z.object({
  type: z.literal("texto"),
  ...base,
  heading: z.string().min(1),
  estado: estadoSchema.optional(),
  parrafos: z.array(z.string().min(1)).min(1),
  cta: linkSchema.optional(),
});

export const sectionSchema = z.discriminatedUnion("type", [
  portadaSchema,
  confianzaSchema,
  etapasSchema,
  destinosSchema,
  serviciosSchema,
  clientesSchema,
  exteriorSchema,
  cierreSchema,
  cintaSchema,
  cabeceraSchema,
  textoSchema,
  planSchema,
]);

export const pageSchema = z.object({
  title: z.string().min(1).max(60),
  description: z.string().min(1).max(160),
  ogImage: imageSchema.optional(),
  noindex: z.boolean().default(false),
  sections: z.array(sectionSchema).min(1),
});

export type Page = z.infer<typeof pageSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type FeatureStatus = z.infer<typeof featureStatus>;
export type Estado = z.infer<typeof estadoSchema>;
export type Imagen = z.infer<typeof imageSchema>;

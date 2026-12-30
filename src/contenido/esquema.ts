import { z } from "astro/zod";
import { FOTO_SUBIDA, LEGALES, MAX, REDES } from "./limites";

/** Lo que CN edita desde el panel. El servidor valida con este esquema antes de guardar. */

// Sin etiquetas ni caracteres de control: Astro ya escapa el texto, esto es una segunda barrera.
const limpiar = (t: string) =>
  t

    .replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, "")
    .replace(/ +/g, " ")
    .trim();
const libre = (max: number) => z.string().transform(limpiar).pipe(z.string().max(max));
const texto = (max: number) => z.string().transform(limpiar).pipe(z.string().min(1).max(max));
const lista = (max: number, largo: number) => z.array(texto(largo)).max(max);

/** `ref` es una foto que ya trae la web (/img/…) o una subida desde el panel (subida:<id>). */
export const fotoSchema = z.object({
  ref: z.union([z.string().regex(/^\/img\/[a-z0-9-]+\.webp$/), z.string().regex(FOTO_SUBIDA)]),
  alt: texto(MAX.alt),
  tipo: z.enum(["propia", "ejemplo", "ia"]),
  ancho: z.number().int().min(1).max(4000),
  alto: z.number().int().min(1).max(8000),
});

export const planSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,60}$/),
  visible: z.boolean(),
  /** También sale en la portada. */
  destacado: z.boolean(),
  /** Itinerario o datos por confirmar: la web lo rotula como ejemplo. */
  ejemplo: z.boolean(),
  lugar: texto(MAX.corto),
  titulo: texto(MAX.corto),
  texto: texto(MAX.parrafo),
  duracion: libre(MAX.corto),
  /** Sin monto, la web dice «Próximamente». */
  precio: z.object({
    monto: z.number().positive().max(999_999_999).nullable(),
    moneda: z.enum(["COP", "USD"]),
    desde: z.boolean(),
  }),
  foto: fotoSchema.nullable(),
  dias: z.array(z.object({ dia: texto(MAX.corto), texto: texto(MAX.parrafo) })).max(MAX.dias),
  incluye: lista(MAX.lista, MAX.frase),
  noIncluye: lista(MAX.lista, MAX.frase),
  condiciones: libre(MAX.largo),
});

const red = z.union([
  z.literal(""),
  z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(MAX.frase),
]);

export const contenidoSchema = z
  .object({
    portada: z.object({
      titulo: texto(MAX.corto),
      texto: texto(MAX.parrafo),
      foto: fotoSchema,
      pie: texto(MAX.corto),
    }),
    /** Nombres que pasan en la cinta de destinos. */
    cinta: lista(MAX.cinta, MAX.corto).min(3),
    planes: z.array(planSchema).min(1).max(MAX.planes),
    servicios: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9-]{1,60}$/),
          visible: z.boolean(),
          titulo: texto(MAX.corto),
          texto: texto(MAX.parrafo),
          foto: fotoSchema,
        }),
      )
      .min(1)
      .max(MAX.servicios),
    /** Fotos de clientes. Vacía: la web deja los espacios reservados. */
    clientes: z.array(z.object({ foto: fotoSchema })).max(MAX.clientes),
    contacto: z.object({
      whatsapp: z.string().regex(/^\d{10,15}$/),
      correo: z.email().max(254),
      horario: libre(MAX.frase),
      redes: z.object(
        Object.fromEntries(REDES.map((r) => [r, red])) as Record<
          (typeof REDES)[number],
          typeof red
        >,
      ),
    }),
    /** Texto vacío: la página avisa que el texto legal está pendiente. */
    legales: z.object(
      Object.fromEntries(
        LEGALES.map((l) => [
          l,
          // Conserva los renglones: una línea en blanco separa párrafos.
          libre(MAX.legal),
        ]),
      ) as Record<(typeof LEGALES)[number], ReturnType<typeof libre>>,
    ),
  })
  .superRefine((c, ctx) => {
    for (const campo of ["planes", "servicios"] as const) {
      if (new Set(c[campo].map((x) => x.id)).size !== c[campo].length)
        ctx.addIssue({ code: "custom", path: [campo], message: "repetido" });
    }
    if (!c.planes.some((p) => p.visible))
      ctx.addIssue({ code: "custom", path: ["planes"], message: "vacio" });
    if (!c.servicios.some((s) => s.visible))
      ctx.addIssue({ code: "custom", path: ["servicios"], message: "vacio" });
  });

export type Contenido = z.infer<typeof contenidoSchema>;
export type Plan = z.infer<typeof planSchema>;
export type Foto = z.infer<typeof fotoSchema>;

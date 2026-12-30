import textos from "@/content/catalogo.json";
import type { Imagen, Page, SiteConfig } from "@/content/schemas";
import { imagenes, seccion, slug as aSlug } from "./base";
import type { Contenido, Foto, Plan } from "./esquema";
import { LEGALES, REDES, urlFoto } from "./limites";

/**
 * Pone el contenido del panel sobre las páginas de fábrica. Sin efectos: se prueba sola.
 * `cola` va al final de los enlaces a planes: en el borrador es ?borrador=1.
 */

const TARJETA = "(min-width: 1100px) 300px, (min-width: 700px) 45vw, 80vw";

const aImagen = (f: Foto, sizes: string): Imagen => {
  const aviso = f.tipo === "ia" ? textos.avisoIa : undefined;
  const base = imagenes.get(f.ref);
  if (base) return { ...base, alt: f.alt, sizes, aviso };
  return {
    src: urlFoto(f.ref),
    srcset: `${urlFoto(f.ref, 800)} 800w, ${urlFoto(f.ref, 1600)} 1600w`,
    sizes,
    alt: f.alt,
    width: f.ancho,
    height: f.alto,
    aviso,
  };
};

const monto = ({ monto: m, moneda, desde }: Plan["precio"]) =>
  m === null
    ? textos.sinPrecio
    : `${desde ? `${textos.desde} ` : ""}${moneda === "COP" ? "$" : "USD"} ${m.toLocaleString("es-CO")}`;

const valor = (p: Plan) => ({
  label: p.ejemplo && p.precio.monto !== null ? textos.valorEjemplo : textos.valor,
  monto: monto(p.precio),
});

export const tieneDetalle = (p: Plan) =>
  Boolean(p.dias.length || p.incluye.length || p.noIncluye.length || p.condiciones || p.duracion);

const ficha = (p: Plan, cotizar: string, conDias: boolean, cola: string) => ({
  lugar: p.lugar,
  titulo: p.titulo,
  texto: p.texto,
  imagen: p.foto ? aImagen(p.foto, TARJETA) : undefined,
  dias: conDias ? p.dias : [],
  valor: valor(p),
  cta: { label: textos.cotizar, href: cotizar },
  detalle: tieneDetalle(p)
    ? { label: textos.verPlan, href: `/destinos/${p.id}${cola}` }
    : undefined,
});

const parrafos = (t: string) =>
  t
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export function aplicarPagina(slug: string, pagina: Page, c: Contenido, cola = ""): Page {
  const inicio = slug === "index";
  const legal = (LEGALES as readonly string[]).includes(slug)
    ? parrafos(c.legales[slug as (typeof LEGALES)[number]])
    : [];
  const iconos = new Map(
    seccion("servicios", "servicios").items.map((s) => [aSlug(s.titulo), s.icono]),
  );
  return {
    ...pagina,
    sections: pagina.sections.flatMap((s): Page["sections"] => {
      switch (s.type) {
        case "portada":
          return [
            inicio
              ? {
                  ...s,
                  heading: c.portada.titulo,
                  intro: c.portada.texto,
                  imagen: aImagen(c.portada.foto, "100vw"),
                  pie: c.portada.pie,
                }
              : s,
          ];
        case "cinta":
          return [{ ...s, items: c.cinta }];
        case "destinos": {
          const planes = c.planes.filter((p) => p.visible && (p.destacado || !inicio));
          if (!planes.length) return [];
          const cta = inicio ? "#cotizar" : "/cotizar#cotizar";
          return [
            {
              ...s,
              estado: planes.some((p) => p.ejemplo) ? s.estado : undefined,
              fichas: planes.map((p) => ficha(p, cta, !inicio, cola)),
            },
          ];
        }
        case "servicios":
          return [
            {
              ...s,
              items: c.servicios
                .filter((x) => x.visible)
                .map((x) => ({
                  icono: iconos.get(x.id) ?? "suitcase-rolling",
                  titulo: x.titulo,
                  texto: x.texto,
                  imagen: aImagen(x.foto, TARJETA),
                })),
            },
          ];
        case "clientes":
          return [
            c.clientes.length
              ? {
                  ...s,
                  items: c.clientes.map(({ foto }) => ({
                    tipo: "foto" as const,
                    etiqueta: foto.alt,
                    imagen: aImagen(foto, TARJETA),
                  })),
                }
              : s,
          ];
        case "exterior":
          return [
            {
              ...s,
              horarios: s.horarios.map((h) =>
                h.lugar === textos.horario
                  ? { ...h, detalle: c.contacto.horario || textos.horarioPendiente }
                  : h,
              ),
            },
          ];
        case "texto":
          return [legal.length ? { ...s, estado: undefined, parrafos: legal } : s];
        default:
          return [s];
      }
    }),
  };
}

/** Página propia de un plan. */
export function paginaPlan(p: Plan, molde: Page, cola = ""): Page {
  return {
    ...molde,
    title: `${p.titulo} · CN Colombia`.slice(0, 60),
    description: p.texto.slice(0, 160),
    sections: [
      {
        type: "plan",
        id: "plan",
        heading: p.titulo,
        lugar: p.lugar,
        intro: p.texto,
        duracion: p.duracion || undefined,
        imagen: p.foto ? aImagen(p.foto, "(min-width: 900px) 50vw, 100vw") : undefined,
        estado: p.ejemplo ? { status: "prototipo", label: textos.ejemplo } : undefined,
        dias: p.dias,
        incluye: p.incluye,
        noIncluye: p.noIncluye,
        condiciones: parrafos(p.condiciones),
        valor: valor(p),
        cta: { label: textos.cotizar, href: "/cotizar#cotizar" },
        volver: { label: textos.volver, href: `/destinos${cola}` },
        titulos: {
          duracion: textos.duracion,
          itinerario: textos.itinerario,
          incluye: textos.incluye,
          noIncluye: textos.noIncluye,
          condiciones: textos.condiciones,
        },
      },
    ],
  };
}

const local = (n: string) =>
  /^573\d{9}$/.test(n) ? `${n.slice(2, 5)} ${n.slice(5, 8)} ${n.slice(8)}` : `+${n}`;

export function aplicarSitio(sitio: SiteConfig, { contacto }: Contenido): SiteConfig {
  const redes = REDES.filter((r) => contacto.redes[r]).map((r) => ({
    label: textos.redes[r],
    href: contacto.redes[r],
  }));
  return {
    ...sitio,
    whatsapp: { ...sitio.whatsapp, numero: contacto.whatsapp },
    footer: {
      ...sitio.footer,
      empresa: {
        ...sitio.footer.empresa,
        datos: [
          ...sitio.footer.empresa.datos,
          `${textos.whatsapp}: ${local(contacto.whatsapp)}`,
          ...(contacto.horario ? [`${textos.horario}: ${contacto.horario}`] : []),
          ...(redes.length ? [] : [textos.redesPendientes]),
        ],
        correo: contacto.correo,
        redes,
      },
    },
  };
}

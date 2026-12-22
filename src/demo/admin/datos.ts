import fixture from "@/demo/fixtures/admin-cn.json";
import textos from "@/content/demos/admin.json";

/** Lógica del prototipo de /admin. Todo es ficticio y vive en el navegador. */
export type LinkPauta = (typeof fixture.links)[number];
export type Fila = {
  fecha: string;
  codigo: string;
  visitas: number;
  inicia: number;
  abre: number;
};
export type Suma = { visitas: number; inicia: number; abre: number };

export const SIN_LINK = "sin-link";
const DIAS = 60;

export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const plataforma = (id: string) =>
  textos.plataformas.find((p) => p.id === id) ?? textos.plataformas[0];

export const urlCompleta = (
  l: Pick<LinkPauta, "destino" | "plataforma" | "campana" | "anuncio">,
) => {
  const p = plataforma(l.plataforma);
  const url = new URL(l.destino, fixture.dominio);
  url.searchParams.set("utm_source", p.fuente);
  url.searchParams.set("utm_medium", p.medio);
  url.searchParams.set("utm_campaign", l.campana);
  url.searchParams.set("utm_content", l.anuncio);
  return url.href;
};
export const urlCorta = (codigo: string) => `${fixture.dominio}/r/${codigo}`;

export const crearLink = (
  datos: { destino: string; plataforma: string; campana: string; anuncio: string },
  existentes: LinkPauta[],
): LinkPauta => {
  const campana = normalizar(datos.campana);
  const anuncio = normalizar(datos.anuncio);
  const { sigla } = plataforma(datos.plataforma);
  const iniciales = campana
    .split("-")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const prefijo = `${iniciales}-${sigla}-`;
  const usados = existentes
    .filter((l) => l.ref.startsWith(prefijo))
    .map((l) => Number(l.ref.slice(prefijo.length)));
  return {
    codigo: `${campana}-${sigla.toLowerCase()}-${anuncio}`,
    ref: `${prefijo}${String(Math.max(0, ...usados) + 1).padStart(2, "0")}`,
    destino: datos.destino,
    plataforma: datos.plataforma,
    campana,
    anuncio,
    archivado: false,
    porDia: 0,
    inicia: 0,
    abre: 0,
  };
};

// Variación diaria estable: misma fecha y código, mismo número.
const azar = (semilla: string) => {
  let h = 2166136261;
  for (const c of semilla) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const fechaMenos = (n: number) => {
  const d = new Date(`${fixture.hasta}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

const fuentes = [...fixture.links.map((l) => ({ ...l })), { codigo: SIN_LINK, ...fixture.sinLink }];
export const filas: Fila[] = Array.from({ length: DIAS }, (_, i) => DIAS - 1 - i).flatMap((n) => {
  const fecha = fechaMenos(n);
  const finde = [0, 6].includes(new Date(`${fecha}T12:00:00Z`).getUTCDay()) ? 1.25 : 1;
  const crece = 1.15 - n / 150;
  return fuentes.map((f) => {
    const visitas = Math.round(f.porDia * finde * crece * (0.7 + 0.6 * azar(fecha + f.codigo)));
    const inicia = Math.round(visitas * f.inicia * (0.7 + 0.6 * azar(`i${fecha}${f.codigo}`)));
    const abre = Math.round(inicia * f.abre);
    return { fecha, codigo: f.codigo, visitas, inicia, abre };
  });
});

export const sumar = (fs: Fila[]): Suma =>
  fs.reduce(
    (a, f) => ({
      visitas: a.visitas + f.visitas,
      inicia: a.inicia + f.inicia,
      abre: a.abre + f.abre,
    }),
    { visitas: 0, inicia: 0, abre: 0 },
  );

/** Filas del período (0 = actual, 1 = anterior), filtradas por link u origen. */
export const delPeriodo = (dias: number, atras: 0 | 1, codigo: string) => {
  const hasta = fechaMenos(dias * atras);
  const desde = fechaMenos(dias * (atras + 1) - 1);
  return filas.filter(
    (f) => f.fecha >= desde && f.fecha <= hasta && (codigo === "" || f.codigo === codigo),
  );
};

export const porDia = (fs: Fila[]) => {
  const dias = new Map<string, Fila[]>();
  for (const f of fs) dias.set(f.fecha, [...(dias.get(f.fecha) ?? []), f]);
  return [...dias].map(([fecha, grupo]) => ({ fecha, ...sumar(grupo) }));
};

export const numero = (n: number) => n.toLocaleString("es-CO");
export const porcentaje = (a: number, b: number) =>
  b ? `${((a / b) * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %` : "–";
export const fechaCorta = (f: string) =>
  new Date(`${f}T12:00:00Z`).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

export const csv = (fs: Fila[]) =>
  ["fecha,link,visitas,cotizaciones_iniciadas,whatsapp_abiertos"]
    .concat(fs.map((f) => [f.fecha, f.codigo, f.visitas, f.inicia, f.abre].join(",")))
    .join("\n");
export { fixture, textos };

import textos from "@/content/panel/admin.json";

/** Tipos y cálculos que comparten el servidor y el panel. */
export type LinkPauta = {
  codigo: string;
  ref: string;
  destino: string;
  plataforma: string;
  campana: string;
  anuncio: string;
  archivado: boolean;
};
export type Acceso = { correo: string; nivel: string };
export type Suma = { visitas: number; visitantes: number; inicia: number; abre: number };
export type Resumen = {
  total: Suma;
  antes: Suma;
  dias: { fecha: string; visitas: number; abre: number }[];
  porLink: ({ codigo: string } & Omit<Suma, "visitantes">)[];
  filas: { fecha: string; codigo: string; visitas: number; inicia: number; abre: number }[];
  paginas: { nombre: string; valor: number }[];
  dispositivos: { nombre: string; valor: number }[];
};

/** Cliente del CRM. Nombre y teléfono llegan ocultos; el contacto completo se pide aparte. */
export type Cliente = {
  id: string;
  nombre: string;
  telefono: string;
  canal: string;
  destino: string;
  estado: string;
  fecha: string;
  siguiente: string;
  version: number;
  notas: { id: string; texto: string; fecha: string }[];
};
export type PaginaClientes = { clientes: Cliente[]; hayMas: boolean };
export type Contacto = { nombre: string; telefono: string; contactable: boolean };
export const ESTADOS_CRM = Object.keys(textos.clientes.estados);

export const SIN_LINK = "sin-link";
export const PERIODOS = [7, 30, 90];

export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-|-$/g, "");

export const plataforma = (id: string) => textos.plataformas.find((p) => p.id === id);

export const urlCompleta = (
  base: string,
  l: Pick<LinkPauta, "destino" | "plataforma" | "campana" | "anuncio">,
) => {
  const p = plataforma(l.plataforma);
  const url = new URL(l.destino, base);
  url.searchParams.set("utm_source", p?.fuente ?? "");
  url.searchParams.set("utm_medium", p?.medio ?? "");
  url.searchParams.set("utm_campaign", l.campana);
  url.searchParams.set("utm_content", l.anuncio);
  return url.href;
};
export const urlCorta = (base: string, codigo: string) => `${base}/r/${codigo}`;

export type DatosLink = Pick<LinkPauta, "destino" | "plataforma" | "campana" | "anuncio">;

/** Arma el link a partir de lo que escribió la persona. null si falta algo o no es válido. */
export const crearLink = (datos: DatosLink, refs: string[]): LinkPauta | null => {
  const campana = normalizar(datos.campana);
  const anuncio = normalizar(datos.anuncio);
  const p = plataforma(datos.plataforma);
  const destino = textos.destinos.find((d) => d.valor === datos.destino)?.valor;
  if (!campana || !anuncio || !p || !destino) return null;
  const palabras = campana.split("-");
  const iniciales = (palabras[1] ? palabras[0][0] + palabras[1][0] : campana.slice(0, 2))
    .toUpperCase()
    .padEnd(2, "X");
  const prefijo = `${iniciales}-${p.sigla}-`;
  const usados = refs
    .filter((r) => r.startsWith(prefijo))
    .map((r) => Number(r.slice(prefijo.length)));
  return {
    codigo: `${campana}-${p.sigla.toLowerCase()}-${anuncio}`,
    ref: `${prefijo}${String(Math.max(0, ...usados) + 1).padStart(2, "0")}`,
    destino,
    plataforma: p.id,
    campana,
    anuncio,
    archivado: false,
  };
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
export const csv = (filas: Resumen["filas"]) =>
  ["fecha,link,visitas,cotizaciones_iniciadas,whatsapp_abiertos"]
    .concat(filas.map((f) => [f.fecha, f.codigo, f.visitas, f.inicia, f.abre].join(",")))
    .join("\n");

/** Llama a la API del panel. Si falla, lanza el mensaje listo para mostrar. */
export async function pedir<T>(ruta: string, metodo = "GET", datos?: unknown): Promise<T> {
  const errores: Record<string, string> = textos.errores;
  const r = await fetch(`/api/admin/${ruta}`, {
    method: metodo,
    headers: datos ? { "content-type": "application/json" } : undefined,
    body: datos ? JSON.stringify(datos) : undefined,
  }).catch(() => null);
  const c = await r?.json().catch(() => null);
  if (!r?.ok || !c) throw new Error(errores[c?.error] ?? errores.servidor);
  return c as T;
}
export { textos };

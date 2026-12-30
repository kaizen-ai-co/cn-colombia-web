/** Topes y listas que comparten el panel y el servidor. Sin dependencias: también van al navegador. */
export const MAX = {
  corto: 60,
  frase: 160,
  alt: 200,
  parrafo: 320,
  largo: 1500,
  legal: 40_000,
  dias: 30,
  lista: 20,
  cinta: 20,
  planes: 60,
  servicios: 12,
  clientes: 12,
  /** Bytes de cada foto ya reducida en el navegador. */
  foto: 900_000,
} as const;

export const FOTO_SUBIDA = /^subida:[a-z0-9]{20}$/;
/** Anchos en que se guarda cada foto. Si la original es más angosta, se guarda en su tamaño. */
export const ANCHOS = [800, 1600] as const;
export const REDES = ["instagram", "facebook", "tiktok", "youtube"] as const;
export const LEGALES = [
  "politica-de-datos",
  "terminos-y-condiciones",
  "pagos-y-cancelacion",
  "pqrs",
] as const;

export const urlFoto = (ref: string, ancho: (typeof ANCHOS)[number] = 800) =>
  ref.startsWith("subida:") ? `/api/foto/${ref.slice(7)}-${ancho}` : ref;

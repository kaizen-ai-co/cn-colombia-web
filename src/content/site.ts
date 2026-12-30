import raw from "./site.config.json";
import { siteConfigSchema } from "./schemas";

/** Configuración global validada. Si el JSON es inválido, el build falla con el error de Zod. */
export const site = siteConfigSchema.parse(raw);

/**
 * Interruptor del registro de solicitudes (el mismo que lee api/cotizacion.js), apagado por defecto.
 * Encendido, vale la versión de la política de datos que acepta el visitante.
 */
export const registroPolitica =
  process.env.COTIZACION_REGISTRO === "activo"
    ? process.env.COTIZACION_POLITICA_VERSION
    : undefined;
if (process.env.COTIZACION_REGISTRO === "activo" && !registroPolitica)
  throw new Error("COTIZACION_REGISTRO está activo, pero falta COTIZACION_POLITICA_VERSION.");

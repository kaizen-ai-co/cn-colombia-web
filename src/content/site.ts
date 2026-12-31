import raw from "./site.config.json";
import { siteConfigSchema } from "./schemas";

/** Configuración global validada. Si el JSON es inválido, el build falla con el error de Zod. */
export const site = siteConfigSchema.parse(raw);

/** Falso en direcciones de prueba, que comparten la base con la web oficial. */
export const esOficial = (url: URL) => url.host.replace(/^www\./, "") === new URL(site.url).host;

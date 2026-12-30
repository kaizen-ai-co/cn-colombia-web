// @ts-check
/**
 * Registro de la solicitud de cotización. Función de Vercel (carpeta /api de la raíz), apagada
 * salvo que COTIZACION_REGISTRO valga «activo». Variables, solo en el servidor: ver README.
 * El visitante sigue por WhatsApp aunque esto falle: el navegador no espera la respuesta.
 */
import { z } from "zod";

const ESPERA_MS = 3000;
const LIMITE = { solicitudes: 10, ventanaMs: 10 * 60_000, ips: 5000 };

/** Texto de una línea. La barra separa los datos del resumen, así que no se admite dentro de uno.
 * @param {number} max */
const texto = (max) =>
  z
    .string()
    .max(max)
    .transform((v) => v.replace(/[\s|\p{Cc}]+/gu, " ").trim())
    .pipe(z.string().min(1));

const solicitud = z.strictObject({
  nombre: texto(160),
  telefono_e164: z.string().regex(/^\+[1-9]\d{7,14}$/),
  // Los tres máximos sumados caben en los 200 caracteres del resumen.
  destino: texto(120),
  mes: texto(40),
  viajeros: texto(20),
  acepto: z.literal(true),
  policy_version: z.string(),
  trampa: z.string(),
});

/** Conteo por IP en la memoria de cada instancia: frena repeticiones, no reemplaza un firewall.
 * @type {Map<string, { desde: number, n: number }>} */
const conteo = new Map();
/** @param {string} ip */
const excedido = (ip) => {
  const ahora = Date.now();
  const previo = conteo.get(ip);
  if (previo && ahora - previo.desde < LIMITE.ventanaMs) return ++previo.n > LIMITE.solicitudes;
  if (conteo.size >= LIMITE.ips) conteo.clear();
  conteo.set(ip, { desde: ahora, n: 1 });
  return false;
};

/** @param {number} status */
const responder = (status) =>
  Response.json({ ok: status === 202 }, { status, headers: { "cache-control": "no-store" } });

/** @param {string} motivo Nunca incluye datos del visitante. */
const fallo = (motivo) => {
  console.error(`cotizacion: ${motivo}`);
  return responder(503);
};

/** https siempre; http solo hacia el propio equipo, para pruebas. @param {string | undefined} v */
const destinoSeguro = (v) => {
  if (!v || !URL.canParse(v)) return null;
  const u = new URL(v);
  return u.protocol === "https:" || (u.protocol === "http:" && u.hostname === "127.0.0.1")
    ? u
    : null;
};

/** @param {Request} request */
export async function POST(request) {
  const env = process.env;
  if (env.COTIZACION_REGISTRO !== "activo") return responder(404);

  const origen = request.headers.get("sec-fetch-site");
  if (origen && origen !== "same-origin") return responder(403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return responder(415);
  // Vercel escribe x-real-ip; el visitante no puede cambiarla.
  if (excedido(request.headers.get("x-real-ip") ?? "")) return responder(429);

  const destino = destinoSeguro(env.COTIZACION_DESTINO_URL);
  const token = env.COTIZACION_DESTINO_TOKEN;
  const politica = env.COTIZACION_POLITICA_VERSION;
  if (!destino || !token || !politica) return fallo("falta configuración");

  const cuerpo = await request.text();
  if (cuerpo.length > 4000) return responder(422);
  let datos;
  try {
    datos = solicitud.parse(JSON.parse(cuerpo));
  } catch {
    return responder(422);
  }
  if (datos.policy_version !== politica) return responder(422);
  if (datos.trampa) return responder(202); // un robot no debe notar que se descartó

  try {
    const r = await fetch(destino, {
      method: "POST",
      redirect: "error", // los datos no viajan a otra dirección
      signal: AbortSignal.timeout(ESPERA_MS),
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({
        nombre: datos.nombre,
        telefono_e164: datos.telefono_e164,
        canal: "web",
        destino_interes: `${datos.destino} | ${datos.mes} | ${datos.viajeros} viajeros`,
        consentimiento_ley_1581: true,
        policy_version: politica,
      }),
    });
    return r.ok ? responder(202) : fallo(`el destino respondió ${r.status}`);
  } catch (e) {
    return fallo(`sin respuesta del destino (${e instanceof Error ? e.name : "error"})`);
  }
}

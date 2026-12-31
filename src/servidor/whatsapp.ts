import type { EnlaceWhatsApp, EstadoWhatsApp } from "@/panel/datos";
import { consultar } from "./db";
import { Rechazo, type Usuario } from "./sesion";

/**
 * Conexión del WhatsApp de CN. La hace la web de Kaizen, que tiene la app aprobada por Meta; aquí
 * solo se consulta el número de CN y se piden enlaces. La clave vive en el servidor, abre solo lo de CN
 * y nunca llega al navegador.
 */
const direccion = () => {
  const base = process.env.WHATSAPP_PANEL_URL?.trim().replace(/\/+$/, "");
  const local = import.meta.env.DEV && base?.startsWith("http://127.0.0.1:");
  return base?.startsWith("https://") || local ? base : null;
};

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null;
const texto = (v: unknown) => (typeof v === "string" ? v : "");

const ERRORES: Record<number, [string, number]> = {
  409: ["whatsapp-conectado", 409],
  429: ["whatsapp-tope", 429],
  503: ["whatsapp-apagado", 503],
};

async function llamar(metodo: "GET" | "POST"): Promise<{ base: string; datos: Objeto }> {
  const base = direccion();
  const clave = process.env.WHATSAPP_PANEL_CLAVE?.trim();
  if (!base || !clave) throw new Rechazo("whatsapp-apagado", 503);
  const r = await fetch(`${base}/api/whatsapp/cliente`, {
    method: metodo,
    redirect: "manual", // Cloudflare no admite "error"; un 3xx cae como fallo abajo
    signal: AbortSignal.timeout(10000),
    headers: { authorization: `Bearer ${clave}`, accept: "application/json" },
  }).catch(() => null);
  if (!r) throw new Rechazo("whatsapp", 502);
  if (!r.ok) {
    if (r.status === 401) console.error("WhatsApp: revise WHATSAPP_PANEL_CLAVE, no sirve");
    const [codigo, estado] = ERRORES[r.status] ?? ["whatsapp", 502];
    throw new Rechazo(codigo, estado);
  }
  const datos: unknown = await r.json().catch(() => null);
  if (!esObjeto(datos)) throw new Rechazo("whatsapp", 502);
  return { base, datos };
}

/** Solo pasan al navegador los campos que el panel muestra. */
export async function verWhatsApp(): Promise<EstadoWhatsApp> {
  const { datos } = await llamar("GET");
  if (datos.lista !== true) throw new Rechazo("whatsapp-apagado", 503);
  const c = esObjeto(datos.conexion) ? datos.conexion : null;
  const i = esObjeto(datos.invitacion) ? datos.invitacion : null;
  return {
    conexion: c && {
      numero: texto(c.numero),
      nombre: texto(c.nombre),
      estado: texto(c.estado),
      envio: texto(c.envio),
      desde: texto(c.desde),
      problemas: (Array.isArray(c.problemas) ? c.problemas : [])
        .filter(esObjeto)
        .map((p) => ({ texto: texto(p.texto), solucion: texto(p.solucion) })),
    },
    invitacion: i && { vence: texto(i.vence_en), vista: i.vista === true, fallo: Boolean(i.error) },
  };
}

/** Enlace de un solo uso. Quién lo pidió queda anotado antes de crearlo. */
export async function crearEnlace(u: Usuario): Promise<EnlaceWhatsApp> {
  if (!direccion() || !process.env.WHATSAPP_PANEL_CLAVE) throw new Rechazo("whatsapp-apagado", 503);
  await consultar(
    "insert into crm_cambios (correo, cliente, accion) values ($1, 'cn', 'whatsapp:enlace')",
    [u.correo],
  );
  const { base, datos } = await llamar("POST");
  const enlace = texto(datos.enlace);
  // El panel lo abre: no puede llevar a otro sitio.
  if (!enlace.startsWith(`${base}/conectar/#`)) throw new Rechazo("whatsapp", 502);
  return { enlace, vence: texto(datos.vence_en) };
}

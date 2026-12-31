import { ESTADOS_CRM, type Cliente, type PaginaClientes } from "@/panel/datos";
import { consultar } from "./db";
import { Rechazo, type Nivel, type Usuario } from "./sesion";

/**
 * Conexión con el CRM de Kaizen. El servidor le habla con una credencial por nivel, que vive en
 * el servidor y nunca llega al navegador. El CRM vuelve a revisar el permiso y solo entrega datos de CN.
 */
const NEGOCIO = "cn-colombia";
const POR_PAGINA = 25;

const CLAVES: Record<Nivel, string> = {
  lector: "CRM_TOKEN_LECTOR",
  // En el CRM el asesor puede lo mismo que el editor: estado y notas. No hace falta otra credencial.
  asesor: "CRM_TOKEN_EDITOR",
  editor: "CRM_TOKEN_EDITOR",
  administrador: "CRM_TOKEN_ADMINISTRADOR",
};

const direccion = () => {
  const base = process.env.CRM_URL?.trim().replace(/\/+$/, "");
  // Sin https la credencial viajaría a la vista; solo se admite para probar en el mismo equipo.
  const local = import.meta.env.DEV && base?.startsWith("http://127.0.0.1:");
  return base?.startsWith("https://") || local ? base : null;
};

const ERRORES: Record<number, [string, number]> = {
  400: ["datos", 400],
  403: ["permiso", 403],
  404: ["cliente", 404],
  409: ["cambio", 409],
  422: ["datos", 400],
  429: ["ritmo", 429],
};

type Objeto = Record<string, unknown>;
const esObjeto = (v: unknown): v is Objeto => typeof v === "object" && v !== null;
const texto = (v: unknown) => (typeof v === "string" ? v : "");

async function llamar(nivel: Nivel, ruta: string, metodo = "GET", datos?: Objeto): Promise<Objeto> {
  const base = direccion();
  const clave = process.env[CLAVES[nivel]]?.trim();
  if (!base || !clave) throw new Rechazo("crm-apagado", 503);
  const r = await fetch(`${base}/${ruta}`, {
    method: metodo,
    redirect: "manual", // Cloudflare no admite "error"; un 3xx cae como fallo abajo
    signal: AbortSignal.timeout(10000),
    headers: {
      authorization: `Bearer ${clave}`,
      accept: "application/json",
      ...(datos && { "content-type": "application/json" }),
    },
    body: datos && JSON.stringify(datos),
  }).catch(() => null);
  if (!r) throw new Rechazo(metodo === "GET" ? "crm" : "crm-duda", 502);
  if (!r.ok) {
    // Un 401 habla de la credencial del panel, no de la sesión de la persona.
    if (r.status === 401) console.error(`CRM: revise ${CLAVES[nivel]}, venció o no sirve`);
    const [codigo, estado] = ERRORES[r.status] ?? ["crm", 502];
    throw new Rechazo(codigo, estado);
  }
  const cuerpo: unknown = await r.json().catch(() => null);
  if (!esObjeto(cuerpo)) throw new Rechazo("crm", 502);
  return cuerpo;
}

/** Solo pasan al navegador los campos que el panel muestra. */
const aCliente = (l: Objeto): Cliente => ({
  id: texto(l.id),
  nombre: texto(l.nombre),
  telefono: texto(l.telefono_enmascarado),
  canal: texto(l.canal),
  destino: texto(l.destino_interes),
  estado: texto(l.estado),
  fecha: texto(l.fecha_ingreso),
  siguiente: texto(l.siguiente_accion),
  version: Number(l.version),
  notas: (Array.isArray(l.notas) ? l.notas : []).filter(esObjeto).map((n) => ({
    id: texto(n.id),
    texto: texto(n.texto),
    fecha: texto(n.creado_en).slice(0, 10),
  })),
});

export async function listarClientes(u: Usuario, url: URL): Promise<PaginaClientes> {
  const estado = url.searchParams.get("estado") ?? "";
  const despues = url.searchParams.get("despues") ?? "0";
  if ((estado && !ESTADOS_CRM.includes(estado)) || !/^\d{1,18}$/.test(despues)) {
    throw new Rechazo("datos");
  }
  const filtro = new URLSearchParams({
    orden: "desc",
    limit: String(POR_PAGINA),
    after_id: despues,
    ...(estado && { estado }),
  });
  const r = await llamar(u.nivel, `leads?${filtro}`);
  const leads = Array.isArray(r.leads) ? r.leads.filter(esObjeto) : null;
  const ajeno = leads?.some((l) => l.tenant_id !== NEGOCIO);
  if (!leads || !esObjeto(r.meta) || r.meta.tenant_id !== NEGOCIO || ajeno) {
    console.error("CRM: la respuesta no es de este negocio");
    throw new Rechazo("crm", 502);
  }
  return { clientes: leads.map(aCliente), hayMas: leads.length === POR_PAGINA };
}

/** La credencial es una por nivel, así que quién hizo cada cosa se anota aquí antes de pedirla. */
const anotar = (u: Usuario, cliente: string, accion: string) =>
  consultar("insert into crm_cambios (correo, cliente, accion) values ($1, $2, $3)", [
    u.correo,
    cliente,
    accion,
  ]);

const leerId = (d: Objeto) => {
  if (typeof d.id !== "string" || !/^[1-9]\d{0,17}$/.test(d.id)) throw new Rechazo("datos");
  return d.id;
};
const leerVersion = (d: Objeto) => {
  if (!Number.isSafeInteger(d.version) || Number(d.version) < 1) throw new Rechazo("datos");
  return Number(d.version);
};
const leerTexto = (v: unknown) => {
  const t = texto(v).trim();
  if (!t || t.length > 1000) throw new Rechazo("datos");
  return t;
};

/** Cambia el estado o el siguiente paso, uno a la vez. */
export async function cambiarCliente(u: Usuario, d: Objeto) {
  const id = leerId(d);
  const version = leerVersion(d);
  let cambio: Objeto;
  let accion: string;
  if ("estado" in d) {
    if (typeof d.estado !== "string" || !ESTADOS_CRM.includes(d.estado)) throw new Rechazo("datos");
    cambio = { estado: d.estado };
    accion = `estado:${d.estado}`;
  } else {
    // El CRM reserva los demás campos para quien administra; aquí se avisa sin gastar el viaje.
    if (u.nivel !== "administrador") throw new Rechazo("permiso", 403);
    cambio = { siguiente_accion: leerTexto(d.siguiente) };
    accion = "siguiente";
  }
  await anotar(u, id, accion);
  const r = await llamar(u.nivel, `leads/${id}`, "PATCH", { version, ...cambio });
  return { version: Number(r.version) };
}

export async function agregarNota(u: Usuario, d: Objeto) {
  const id = leerId(d);
  const nota = { version: leerVersion(d), texto: leerTexto(d.texto) };
  await anotar(u, id, "nota");
  const r = await llamar(u.nivel, `leads/${id}/notas`, "POST", nota);
  return { version: Number(r.version) };
}

/** Nombre y teléfono completos. El CRM también registra cada consulta. */
export async function verContacto(u: Usuario, d: Objeto) {
  const id = leerId(d);
  await anotar(u, id, "contacto");
  const r = await llamar(u.nivel, `leads/${id}/contacto`);
  return {
    nombre: texto(r.nombre),
    telefono: texto(r.telefono_e164),
    contactable: r.contactable === true,
  };
}

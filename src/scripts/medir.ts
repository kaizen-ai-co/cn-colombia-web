/**
 * Medición propia, sin cookies ni datos personales. Un número al azar une las páginas de una
 * misma visita y se borra al cerrar la pestaña. Lo que se escribe en la caja no se envía.
 */
const leer = (k: string) => {
  try {
    return sessionStorage.getItem(k);
  } catch {
    return null; // navegación sin almacenamiento
  }
};
const guardar = (k: string, v: string) => {
  try {
    sessionStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento, cada página cuenta como una visita */
  }
};

const visita = leer("cn-visita") ?? crypto.randomUUID();
guardar("cn-visita", visita);

// Las etiquetas del anuncio solo vienen en la primera página: se recuerdan durante la visita.
const q = new URLSearchParams(location.search);
if (q.has("utm_source")) {
  const nombres = ["source", "medium", "campaign", "content"];
  guardar("cn-utm", JSON.stringify(Object.fromEntries(nombres.map((n) => [n, q.get(`utm_${n}`)]))));
  guardar("cn-ref", "");
}
const utm = JSON.parse(leer("cn-utm") ?? "{}");

export const medir = async (tipo: "pagina" | "inicia" | "abre") => {
  if (q.has("borrador")) return; // revisar el borrador no es una visita
  try {
    const r = await fetch("/api/evento", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tipo, visita, pagina: location.pathname, utm }),
    });
    const { ref } = await r.json();
    if (ref) guardar("cn-ref", ref);
  } catch {
    /* sin medición, la página sigue igual */
  }
};

/** Referencia del anuncio que trajo a la persona, para ponerla en el mensaje de WhatsApp. */
export const referencia = () => leer("cn-ref") ?? "";

void medir("pagina");

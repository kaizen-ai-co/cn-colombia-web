/**
 * Cotización exprés → WhatsApp con el mensaje armado. Todos los textos y el número llegan
 * en data-* desde site.config.json (el número es ficticio hasta que el cliente entregue el real).
 */
const rellenar = (plantilla: string, datos: Record<string, string>) =>
  plantilla.replace(/\{(\w+)\}/g, (_, k: string) => datos[k] ?? "");

/** Celular a formato internacional. Diez dígitos que empiezan por 3 son de Colombia. */
const internacional = (valor: string) => {
  let n = valor.replace(/[^\d+]/g, "").replace(/^00/, "+");
  if (/^3\d{9}$/.test(n)) n = `+57${n}`;
  else if (/^573\d{9}$/.test(n)) n = `+${n}`;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : "";
};

for (const form of document.querySelectorAll<HTMLFormElement>("form[data-cotizar]")) {
  const d = form.dataset;
  let registrada = "";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const datos = new FormData(form);
    const error = form.querySelector<HTMLElement>(".error");
    const destino = String(datos.get("destino") ?? "").trim();
    const faltan: string[] = [];
    if (!destino) faltan.push(d.faltaDestino ?? "");
    // Con el registro encendido (data-politica) la caja también pide nombre y celular.
    const nombre = String(datos.get("nombre") ?? "").trim();
    const telefono = internacional(String(datos.get("celular") ?? ""));
    if (d.politica && !nombre) faltan.push(d.faltaNombre ?? "");
    if (d.politica && !telefono) faltan.push(d.faltaCelular ?? "");
    if (!datos.get("acepto")) faltan.push(d.faltaConsentimiento ?? "");
    if (faltan.length && error) {
      error.textContent = rellenar(d.errorFaltan ?? "", {
        faltan: [faltan.slice(0, -1).join(", "), faltan.at(-1)]
          .filter(Boolean)
          .join(d.conector ?? " y "),
      });
      error.hidden = false;
      const campo = !destino
        ? "destino"
        : d.politica && !nombre
          ? "nombre"
          : d.politica && !telefono
            ? "celular"
            : "acepto";
      form.querySelector<HTMLInputElement>(`[name=${campo}]`)?.focus();
      return;
    }
    if (error) error.hidden = true;
    const mes = String(datos.get("mes") ?? "");
    const viajeros = String(datos.get("viajeros") ?? "");
    const texto = rellenar(d.plantilla ?? "", { destino, mes, viajeros });
    const url = `https://wa.me/${d.numero}?text=${encodeURIComponent(texto)}`;

    // Enlace de respaldo por si el navegador bloquea la ventana nueva.
    let aviso = form.querySelector<HTMLParagraphElement>(".abrir-wa");
    if (!aviso) {
      aviso = document.createElement("p");
      aviso.className = "abrir-wa";
      form.append(aviso);
    }
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.target = "_blank";
    enlace.rel = "noopener";
    enlace.textContent = d.abrir ?? "";
    aviso.replaceChildren(`${d.listo ?? ""} `, enlace);
    window.open(url, "_blank", "noopener");

    // Después de abrir WhatsApp y sin esperar respuesta: si el registro falla, el visitante sigue igual.
    if (!d.politica) return;
    const cuerpo = JSON.stringify({
      nombre,
      telefono_e164: telefono,
      destino: destino.slice(0, 120),
      mes,
      viajeros,
      acepto: true,
      policy_version: d.politica,
      trampa: String(datos.get("trampa") ?? ""),
    });
    if (cuerpo === registrada) return; // doble clic
    registrada = cuerpo;
    const olvidar = () => (registrada = "");
    fetch("/api/cotizacion", {
      method: "POST",
      keepalive: true, // termina aunque el celular salte a WhatsApp
      headers: { "content-type": "application/json" },
      body: cuerpo,
    }).then((r) => r.ok || olvidar(), olvidar);
  });
}

// Destino elegido en una tarjeta: llena el campo sin mover el foco (en celular abriría el teclado).
const elegir = (destino: string | null | undefined) => {
  const campo = document.querySelector<HTMLInputElement>(
    "form[data-cotizar] input[name='destino']",
  );
  if (campo && destino) campo.value = destino;
};
elegir(new URLSearchParams(location.search).get("destino")?.slice(0, 80));
document.addEventListener("click", (e) => {
  if (e.target instanceof Element)
    elegir(e.target.closest<HTMLElement>("[data-destino]")?.dataset.destino);
});

// Barra fija de WhatsApp en móvil: aparece cuando el formulario de la portada sale de la vista.
const barra = document.querySelector<HTMLElement>(".barra-movil");
const ancla = document.querySelector("#cotizar");
if (barra && ancla && "IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => {
    barra.hidden = e.isIntersecting || e.boundingClientRect.top > 0;
  }).observe(ancla);
} else if (barra && !ancla) {
  barra.hidden = false; // páginas sin formulario: la barra lleva a la portada
}

/**
 * Cotización exprés → WhatsApp con el mensaje armado. Todos los textos y el número llegan
 * en data-* desde site.config.json (el número es ficticio hasta que el cliente entregue el real).
 */
import { medir, referencia } from "./medir";

const rellenar = (plantilla: string, datos: Record<string, string>) =>
  plantilla.replace(/\{(\w+)\}/g, (_, k: string) => datos[k] ?? "");

for (const form of document.querySelectorAll<HTMLFormElement>("form[data-cotizar]")) {
  const d = form.dataset;
  form.addEventListener("input", () => void medir("inicia"), { once: true });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const datos = new FormData(form);
    const error = form.querySelector<HTMLElement>(".error");
    const destino = String(datos.get("destino") ?? "").trim();
    const faltan: string[] = [];
    if (!destino) faltan.push(d.faltaDestino ?? "");
    if (!datos.get("acepto")) faltan.push(d.faltaConsentimiento ?? "");
    if (faltan.length && error) {
      error.textContent = rellenar(d.errorFaltan ?? "", {
        faltan: faltan.join(d.conector ?? " y "),
      });
      error.hidden = false;
      const foco = destino
        ? form.querySelector<HTMLInputElement>("[name=acepto]")
        : form.querySelector<HTMLInputElement>("[name=destino]");
      foco?.focus();
      return;
    }
    if (error) error.hidden = true;
    const ref = referencia();
    const mensaje = rellenar(d.plantilla ?? "", {
      destino,
      mes: String(datos.get("mes") ?? ""),
      viajeros: String(datos.get("viajeros") ?? ""),
    });
    const texto = ref ? `${mensaje}\n${rellenar(d.referencia ?? "", { ref })}` : mensaje;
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
    void medir("abre");
    window.open(url, "_blank", "noopener");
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

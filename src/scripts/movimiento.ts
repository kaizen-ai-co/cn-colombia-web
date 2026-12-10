/**
 * Movimiento de la web. Adaptado de kaizen-web (src/scripts/motion.ts, premium.ts y
 * components/Fondo3D.astro; propiedad de Kaizen). Dos modos en <html data-motion="full|soft">:
 * «soft» con prefers-reduced-motion o si el visitante pulsa «Reducir animaciones».
 * Sin JavaScript todo el contenido queda visible y quieto. Textos y colores: contenido y tokens.
 */
type Vec = [number, number, number];
type Lienzo = HTMLCanvasElement & { arrancar?: () => void };

const raiz = document.documentElement;
const CLAVE = "cn:movimiento";
const sistemaReduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const guardado = () => {
  try {
    return localStorage.getItem(CLAVE);
  } catch {
    return null;
  }
};
const modo = () => (sistemaReduce() || guardado() === "soft" ? "soft" : "full");
const completo = () => raiz.dataset.motion === "full";
raiz.dataset.motion = modo();
const token = (nombre: string) => getComputedStyle(raiz).getPropertyValue(nombre).trim();

// 1. Titular palabra por palabra (una sola vez al cargar). El lector de pantalla oye la frase entera.
for (const h1 of document.querySelectorAll<HTMLElement>(".portada h1")) {
  const texto = (h1.textContent ?? "").trim();
  h1.setAttribute("aria-label", texto);
  h1.replaceChildren(
    ...texto.split(/\s+/).flatMap((p, k) => {
      const s = document.createElement("span");
      s.className = "palabra";
      s.setAttribute("aria-hidden", "true");
      s.style.setProperty("--k", String(k));
      s.textContent = p;
      return k ? [" ", s] : [s];
    }),
  );
}

// 2. Entradas escalonadas al hacer scroll, solo en grupos con contenido en secuencia.
document.querySelectorAll(".etapas, .destinos, .servicios").forEach((g) =>
  [...g.children].forEach((el, i) => {
    el.classList.add("aparece");
    (el as HTMLElement).style.setProperty("--retraso", `${Math.min(i, 6) * 90}ms`);
  }),
);
const piezas = [...document.querySelectorAll(".aparece, .etapas")];
const revelar = (el: Element) => el.classList.add("visto");
if ("IntersectionObserver" in window) {
  raiz.classList.add("con-mov");
  const vigia = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          revelar(e.target);
          vigia.unobserve(e.target);
        }
      }),
    { rootMargin: "0px 0px -8% 0px" },
  );
  piezas.forEach((el) => vigia.observe(el));
}

// 3. Progreso de lectura como ruta punteada bajo la cabecera, y parallax suave en fotos (escritorio).
const capas = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];
let cuadro = 0;
const actualizar = () => {
  cuadro = 0;
  const max = raiz.scrollHeight - innerHeight;
  raiz.style.setProperty("--progreso", max > 0 ? Math.min(1, scrollY / max).toFixed(4) : "0");
  const quieto = !completo() || matchMedia("(max-width: 900px)").matches;
  for (const c of capas) {
    if (quieto || !c.parentElement) {
      c.style.removeProperty("--parallax");
      continue;
    }
    const r = c.parentElement.getBoundingClientRect();
    const d = (r.top + r.height / 2 - innerHeight / 2) * -(Number(c.dataset.parallax) || 0.08);
    c.style.setProperty("--parallax", `${Math.max(-28, Math.min(28, d)).toFixed(1)}px`);
  }
};
const programar = () => {
  if (!cuadro) cuadro = requestAnimationFrame(actualizar);
};
addEventListener("scroll", programar, { passive: true });
addEventListener("resize", programar, { passive: true });
actualizar();

// 4. Brillo que sigue al puntero en fichas y formulario (solo mouse).
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  document.addEventListener(
    "pointermove",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(".foco") : null;
      if (!el || !completo()) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    },
    { passive: true },
  );
}

// 5. Globo (el globo del sello) con Miami, Madrid y Bogotá en su lugar real y las rutas como arcos de
//    vuelo sobre la esfera. Proyección ortográfica en canvas 2D. El globo se mece para que las tres
//    ciudades sigan a la vista; se pausa fuera de pantalla.
const rad = Math.PI / 180;
const vec = (lat: number, lon: number): Vec => [
  Math.cos(lat * rad) * Math.cos(lon * rad),
  Math.sin(lat * rad),
  Math.cos(lat * rad) * Math.sin(lon * rad),
];
const arco = (a: Vec, b: Vec): Vec[] => {
  const om = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const so = Math.sin(om);
  const n = Math.max(12, Math.round(om * 48)); // misma separación en rutas cortas y largas
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    const k1 = Math.sin((1 - f) * om) / so;
    const k2 = Math.sin(f * om) / so;
    const alto = 1 + 0.12 * Math.sin(Math.PI * f);
    return [
      (a[0] * k1 + b[0] * k2) * alto,
      (a[1] * k1 + b[1] * k2) * alto,
      (a[2] * k1 + b[2] * k2) * alto,
    ];
  });
};

for (const lienzo of document.querySelectorAll<Lienzo>("canvas[data-globo]")) {
  const ctx = lienzo.getContext("2d");
  if (!ctx) continue;
  const color = {
    cielo: token("--k-cn-cielo"),
    verde: token("--k-cn-verde"),
    blanco: token("--k-cn-blanco"),
    noche: token("--k-cn-noche"),
    titular: token("--k-font-display"),
    texto: token("--k-font-body"),
  };
  const puntos: Vec[] = [];
  const N = 1100;
  const aureo = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    puntos.push([Math.cos(aureo * i) * r, y, Math.sin(aureo * i) * r]);
  }
  const d = lienzo.dataset;
  const ciudades = [
    { v: vec(25.8, -80.2), nombre: d.miami ?? "", lado: "right" as const, base: false },
    { v: vec(40.4, -3.7), nombre: d.madrid ?? "", lado: "left" as const, base: false },
    {
      v: vec(4.7, -74.1),
      nombre: d.bogota ?? "",
      sub: d.bogotaSub,
      lado: "center" as const,
      base: true,
    },
  ];
  const rutas = [arco(ciudades[0].v, ciudades[2].v), arco(ciudades[1].v, ciudades[2].v)];

  let w = 0;
  let h = 0;
  const medir = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = lienzo.clientWidth;
    h = lienzo.clientHeight;
    lienzo.width = Math.round(w * dpr);
    lienzo.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const punto = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Las etiquetas nunca se salen del lienzo.
  const dentro = (texto: string, x: number) => {
    const m = ctx.measureText(texto).width;
    const ini = ctx.textAlign === "center" ? x - m / 2 : ctx.textAlign === "right" ? x - m : x;
    return x + Math.max(0, 4 - ini) - Math.max(0, ini + m - (w - 4));
  };

  const dibujar = (t: number) => {
    ctx.clearRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.43;
    const cx = w / 2;
    const cy = h / 2;
    // Centro de la vista: 20° N y una longitud que se mece entre -50° y -30°.
    const lon0 = (-40 + 10 * Math.sin(t * 0.00022)) * rad;
    const lat0 = 20 * rad;
    const [cl, sl, cp, sp] = [Math.cos(lon0), Math.sin(lon0), Math.cos(lat0), Math.sin(lat0)];
    const proyectar = ([x, y, z]: Vec): Vec => {
      const x1 = -x * sl + z * cl;
      const z1 = x * cl + z * sl;
      return [cx + x1 * R, cy - (y * cp - z1 * sp) * R, y * sp + z1 * cp];
    };

    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = color.cielo;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = color.cielo;
    for (const p of puntos) {
      const [px, py, z] = proyectar(p);
      if (z < -0.15) continue;
      const cerca = (z + 0.15) / 1.15;
      ctx.globalAlpha = 0.1 + cerca * 0.5;
      punto(px, py, 0.6 + cerca * 1.3);
    }

    for (const ruta of rutas) {
      ctx.fillStyle = color.blanco;
      for (const p of ruta) {
        const [px, py, z] = proyectar(p);
        ctx.globalAlpha = z > 0 ? 0.95 : 0.2;
        punto(px, py, 1.6);
      }
      const f = completo() ? (t * 0.00016) % 1 : 0.6;
      const [ax, ay] = proyectar(ruta[Math.round(f * (ruta.length - 1))]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = color.verde;
      punto(ax, ay, 4);
    }

    const fs = Math.max(13, Math.min(16, R * 0.07));
    for (const c of ciudades) {
      const [px, py] = proyectar(c.v);
      ctx.globalAlpha = 1;
      ctx.fillStyle = c.base ? color.blanco : color.verde;
      punto(px, py, c.base ? 8 : 6.5);
      ctx.strokeStyle = color.noche;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = color.blanco;
      ctx.font = `700 ${fs}px ${color.titular}`;
      ctx.textAlign = c.lado;
      const dx = c.lado === "left" ? 12 : c.lado === "right" ? -12 : 0;
      const dy = c.base ? 28 : -10;
      ctx.fillText(c.nombre, dentro(c.nombre, px + dx), py + dy);
      if (c.sub) {
        ctx.font = `400 ${fs - 2}px ${color.texto}`;
        ctx.fillStyle = color.cielo;
        ctx.fillText(c.sub, dentro(c.sub, px), py + dy + fs + 2);
      }
    }
    ctx.globalAlpha = 1;
  };

  let visible = false;
  let id = 0;
  const bucle = (t: number) => {
    dibujar(t);
    if (visible && completo()) id = requestAnimationFrame(bucle);
  };
  lienzo.arrancar = () => {
    cancelAnimationFrame(id);
    if (completo() && visible) id = requestAnimationFrame(bucle);
    else dibujar(0);
  };
  medir();
  new ResizeObserver(() => {
    medir();
    dibujar(0);
  }).observe(lienzo);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    lienzo.arrancar?.();
  }).observe(lienzo);
  document.fonts?.ready.then(() => dibujar(0));
}

// 6. Botón «Reducir animaciones» en el pie (textos desde el contenido).
const sincronizar = () =>
  document.querySelectorAll<HTMLButtonElement>("[data-mov-boton]").forEach((b) => {
    b.disabled = sistemaReduce();
    b.textContent =
      (sistemaReduce() ? b.dataset.sistema : completo() ? b.dataset.reducir : b.dataset.activar) ??
      "";
  });
const fijar = (m: "full" | "soft", guardar: boolean) => {
  raiz.dataset.motion = sistemaReduce() ? "soft" : m;
  if (guardar) {
    try {
      localStorage.setItem(CLAVE, m);
    } catch {
      // Sin almacenamiento local: el modo dura solo esta visita.
    }
  }
  piezas.forEach(revelar);
  sincronizar();
  actualizar();
  document.querySelectorAll<Lienzo>("canvas[data-globo]").forEach((c) => c.arrancar?.());
};
document.addEventListener("click", (e) => {
  if (e.target instanceof Element && e.target.closest("[data-mov-boton]")) {
    fijar(completo() ? "soft" : "full", true);
  }
});
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () =>
  fijar(modo(), false),
);
sincronizar();

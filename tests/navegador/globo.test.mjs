// Ninguna ruta del globo pasa por encima ni por detrás de un rótulo, en todo el vaivén.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { abrirNavegador, sitio } from "./sitio.mjs";

let web;
let navegador;
before(async () => {
  [web, navegador] = await Promise.all([sitio(), abrirNavegador()]);
});
after(() => Promise.all([web?.cerrar(), navegador?.close()]));

for (const width of [320, 390, 768, 1440]) {
  test(`rótulos despejados y dentro del lienzo a ${width} px`, async () => {
    const pagina = await navegador.newPage({ viewport: { width, height: 900 } });
    // El reloj del globo se controla desde la prueba, y se anota dónde pinta rutas y textos.
    await pagina.addInitScript(() => {
      const pintado = (window.pintado = { textos: [], puntos: [] });
      const P = CanvasRenderingContext2D.prototype;
      const { arc, fillText } = P;
      P.arc = function (x, y, r, ...resto) {
        if (r === 1.6 || r === 4) pintado.puntos.push({ x, y, r });
        return arc.call(this, x, y, r, ...resto);
      };
      P.fillText = function (texto, x, y, ...resto) {
        const m = this.measureText(texto);
        pintado.textos.push({
          texto,
          izq: x - m.actualBoundingBoxLeft,
          der: x + m.actualBoundingBoxRight,
          sup: y - m.actualBoundingBoxAscent,
          inf: y + m.actualBoundingBoxDescent,
        });
        return fillText.call(this, texto, x, y, ...resto);
      };
      window.requestAnimationFrame = (f) => ((window.cuadro = f), 1);
    });
    await pagina.goto(web.base, { waitUntil: "networkidle" });
    const globo = pagina.locator("canvas[data-globo]");
    await globo.scrollIntoViewIfNeeded();
    await pagina.waitForTimeout(300);
    const choques = await globo.evaluate((lienzo) => {
      const mal = new Set();
      for (let t = 0; t < 30000; t += 100) {
        window.pintado.textos.length = window.pintado.puntos.length = 0;
        window.cuadro(t);
        if (window.pintado.textos.length !== 4) mal.add(`t=${t}: no se pintaron 4 rótulos`);
        for (const c of window.pintado.textos) {
          if (c.izq < 0 || c.der > lienzo.clientWidth) mal.add(`${c.texto}: se sale`);
          for (const p of window.pintado.puntos)
            if (
              p.x + p.r > c.izq - 1 &&
              p.x - p.r < c.der + 1 &&
              p.y + p.r > c.sup - 1 &&
              p.y - p.r < c.inf + 1
            )
              mal.add(`${c.texto}: choca con una ruta`);
        }
      }
      return [...mal];
    });
    assert.deepEqual(choques, []);
    await pagina.close();
  });
}

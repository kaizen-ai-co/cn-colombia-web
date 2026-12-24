// Caja «Cotice en un minuto» con el registro apagado y encendido. Destino falso, datos ficticios.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { destinoFalso } from "../destino-falso.mjs";
import { abrirNavegador, sitio } from "./sitio.mjs";

const ENCENDIDO = { COTIZACION_REGISTRO: "activo", COTIZACION_POLITICA_VERSION: "prueba-1" };
const CONTACTO = "[name=nombre], [name=celular], [name=trampa], .enlace-politica";
let apagado, encendido, navegador, falso;

before(async () => {
  // Uno tras otro: Astro comparte su carpeta temporal entre compilaciones.
  apagado = await sitio({ COTIZACION_REGISTRO: "" });
  encendido = await sitio(ENCENDIDO);
  [navegador, falso] = await Promise.all([abrirNavegador(), destinoFalso()]);
  Object.assign(process.env, ENCENDIDO, {
    COTIZACION_DESTINO_URL: falso.url,
    COTIZACION_DESTINO_TOKEN: "token-de-prueba",
  });
});
beforeEach(() => {
  falso.modo = 201;
  falso.recibidas.length = 0;
});
after(() =>
  Promise.all([apagado?.cerrar(), encendido?.cerrar(), navegador?.close(), falso?.cerrar()]),
);

let ip = 0;
/** Abre la página y anota las ventanas de WhatsApp (sin salir a internet) y los envíos. */
async function abrir(web, width = 390) {
  const contexto = await navegador.newContext({
    viewport: { width, height: 900 },
    extraHTTPHeaders: { "x-real-ip": `10.3.0.${++ip}` },
  });
  const pagina = await contexto.newPage();
  const envios = [];
  pagina.on("request", (r) => r.url().includes("/api/") && envios.push(r));
  await pagina.addInitScript(() => {
    window.abiertas = [];
    window.open = (url) => (window.abiertas.push(url), null);
  });
  await pagina.goto(`${web.base}/cotizar`, { waitUntil: "networkidle" });
  return { pagina, envios, abiertas: () => pagina.evaluate(() => window.abiertas) };
}
const llenar = async (pagina, { celular = "300 000 0001", acepto = true } = {}) => {
  await pagina.getByLabel("¿A dónde quiere ir?").fill("San Andrés");
  await pagina.getByLabel("Su nombre").fill("Persona Ficticia");
  await pagina.getByLabel("Su celular").fill(celular);
  if (acepto) await pagina.locator("[name=acepto]").check();
};
const cotizar = (pagina) => pagina.getByRole("button", { name: "Cotizar por WhatsApp" }).click();

test("apagado: sin campos nuevos, WhatsApp abre y no hay envíos", async () => {
  const { pagina, envios, abiertas } = await abrir(apagado);
  assert.equal(await pagina.locator(CONTACTO).count(), 0);
  assert.equal(await pagina.locator("form[data-politica]").count(), 0);
  await cotizar(pagina);
  assert.equal(
    await pagina.locator(".error").textContent(),
    "Para continuar, indique el destino y su autorización de datos.",
  );
  await pagina.locator("[name=destino]").fill("San Andrés");
  await pagina.locator("[name=acepto]").check();
  await cotizar(pagina);
  const [url] = await abiertas();
  assert.equal(
    new URL(url).searchParams.get("text"),
    "Hola, quisiera cotizar un viaje.\nDestino: San Andrés\nMes: Enero 2027\nViajeros: 2",
  );
  await pagina.waitForTimeout(300);
  assert.equal(envios.length, 0);
});

for (const [modo, estado] of [
  [201, 202],
  [429, 503],
  [503, 503],
  ["colgado", 503],
]) {
  test(`encendido, destino ${modo}: WhatsApp abre de inmediato`, async () => {
    falso.modo = modo;
    const { pagina, abiertas } = await abrir(encendido);
    await llenar(pagina);
    const respuesta = pagina.waitForResponse("**/api/cotizacion");
    await cotizar(pagina);
    assert.equal((await abiertas()).length, 1);
    assert.ok(await pagina.locator(".abrir-wa a").isVisible());
    assert.equal((await respuesta).status(), estado);
    assert.equal(falso.recibidas.length, 1);
    assert.equal(falso.recibidas[0].cuerpo.telefono_e164, "+573000000001");
    assert.equal(falso.recibidas[0].cuerpo.destino_interes, "San Andrés | Enero 2027 | 2 viajeros");
    assert.ok(await pagina.locator(".error").isHidden());
  });
}

test("sin aceptar no se envía nada ni se abre WhatsApp", async () => {
  const { pagina, envios, abiertas } = await abrir(encendido);
  await llenar(pagina, { acepto: false });
  await cotizar(pagina);
  assert.equal(
    await pagina.locator(".error").textContent(),
    "Para continuar, indique su autorización de datos.",
  );
  assert.equal(await pagina.evaluate(() => document.activeElement.name), "acepto");
  assert.equal((await abiertas()).length, 0);
  assert.equal(envios.length, 0);
});

test("vacío: enumera lo que falta y lleva el foco al primero", async () => {
  const { pagina } = await abrir(encendido);
  await cotizar(pagina);
  assert.equal(
    await pagina.locator(".error").textContent(),
    "Para continuar, indique el destino, su nombre, un celular válido y su autorización de datos.",
  );
  assert.equal(await pagina.evaluate(() => document.activeElement.name), "destino");
});

test("celular: normaliza Colombia y exterior, rechaza lo incompleto", async () => {
  for (const [escrito, esperado] of [
    ["57 300 000 0001", "+573000000001"],
    ["+61 400 000 001", "+61400000001"],
    ["0034 600 000 001", "+34600000001"],
    ["300 000", null],
  ]) {
    falso.recibidas.length = 0;
    const { pagina, abiertas } = await abrir(encendido);
    await llenar(pagina, { celular: escrito });
    const respuesta = esperado && pagina.waitForResponse("**/api/cotizacion");
    await cotizar(pagina);
    if (respuesta) await respuesta;
    else assert.equal((await abiertas()).length, 0);
    assert.equal(falso.recibidas[0]?.cuerpo.telefono_e164 ?? null, esperado);
  }
});

test("doble clic: un solo registro; si falló, se puede reintentar", async () => {
  const { pagina, envios } = await abrir(encendido);
  await llenar(pagina);
  falso.modo = 503;
  let respuesta = pagina.waitForResponse("**/api/cotizacion");
  await cotizar(pagina);
  await respuesta;
  falso.modo = 201;
  respuesta = pagina.waitForResponse("**/api/cotizacion");
  await cotizar(pagina);
  await cotizar(pagina);
  await respuesta;
  await pagina.waitForTimeout(200);
  assert.equal(envios.length, 2);
});

for (const width of [390, 1440]) {
  test(`encendido a ${width} px: sin scroll horizontal; el token no llega al navegador`, async () => {
    const { pagina } = await abrir(encendido, width);
    assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(!(await pagina.content()).includes("token-de-prueba"));
    if (process.env.CAPTURAS)
      await pagina.screenshot({ path: `${process.env.CAPTURAS}/encendido-${width}.png` });
  });
}

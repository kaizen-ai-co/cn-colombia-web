// Función /api/cotizacion contra un destino falso local. Datos ficticios, sin internet.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { POST } from "../api/cotizacion.js";
import { destinoFalso } from "./destino-falso.mjs";

const falso = await destinoFalso();
const errores = [];
const errorOriginal = console.error;
let ip = 0;

before(() => {
  console.error = (...a) => errores.push(a.join(" "));
});
after(() => {
  console.error = errorOriginal;
  return falso.cerrar();
});
beforeEach(() => {
  falso.modo = 201;
  falso.recibidas.length = 0;
  errores.length = 0;
  ip++;
  Object.assign(process.env, {
    COTIZACION_REGISTRO: "activo",
    COTIZACION_POLITICA_VERSION: "prueba-1",
    COTIZACION_DESTINO_URL: falso.url,
    COTIZACION_DESTINO_TOKEN: "token-de-prueba",
  });
});

const valida = {
  nombre: "Persona Ficticia",
  telefono_e164: "+573000000001",
  destino: "San Andrés",
  mes: "Enero 2027",
  viajeros: "2",
  acepto: true,
  policy_version: "prueba-1",
  trampa: "",
};
const enviar = (cambios = {}, cabeceras = {}) =>
  POST(
    new Request("https://sitio.ejemplo.test/api/cotizacion", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": `10.0.0.${ip}`, ...cabeceras },
      body: typeof cambios === "string" ? cambios : JSON.stringify({ ...valida, ...cambios }),
    }),
  );

test("apagada por defecto: 404 y ninguna petición", async () => {
  for (const valor of [undefined, "", "0", "false", "no"]) {
    if (valor === undefined) delete process.env.COTIZACION_REGISTRO;
    else process.env.COTIZACION_REGISTRO = valor;
    assert.equal((await enviar()).status, 404);
  }
  assert.equal(falso.recibidas.length, 0);
});

test("registra la solicitud con el formato acordado", async () => {
  const r = await enviar();
  assert.equal(r.status, 202);
  assert.deepEqual(await r.json(), { ok: true });
  assert.equal(falso.recibidas.length, 1);
  assert.equal(falso.recibidas[0].autorizacion, "Bearer token-de-prueba");
  assert.deepEqual(falso.recibidas[0].cuerpo, {
    nombre: "Persona Ficticia",
    telefono_e164: "+573000000001",
    canal: "web",
    destino_interes: "San Andrés | Enero 2027 | 2 viajeros",
    consentimiento_ley_1581: true,
    policy_version: "prueba-1",
  });
});

test("un contacto que ya existía (200) también es éxito", async () => {
  falso.modo = 200;
  assert.equal((await enviar()).status, 202);
});

test("acepta celulares de otros países", async () => {
  assert.equal((await enviar({ telefono_e164: "+61400000001" })).status, 202);
});

test("datos inválidos: 422 y ninguna petición", async () => {
  const casos = [
    { acepto: false },
    { acepto: "true" },
    { nombre: "   " },
    { nombre: "x".repeat(161) },
    { telefono_e164: "3000000001" },
    { destino: "" },
    { destino: "x".repeat(121) },
    { mes: undefined },
    { policy_version: "otra" },
    { sobra: "dato" },
    "esto no es JSON",
    `"${"x".repeat(5000)}"`,
  ];
  for (const [i, caso] of casos.entries()) {
    const r = await enviar(caso, { "x-real-ip": `10.1.0.${i}` });
    assert.equal(r.status, 422, JSON.stringify(caso).slice(0, 60));
    assert.equal((await r.json()).ok, false);
  }
  assert.equal(falso.recibidas.length, 0);
});

test("el resumen del viaje no pasa de 200 caracteres ni admite separadores ajenos", async () => {
  const r = await enviar({
    destino: "a|\n".repeat(40),
    mes: "m".repeat(40),
    viajeros: "9".repeat(20),
  });
  assert.equal(r.status, 202);
  const resumen = falso.recibidas[0].cuerpo.destino_interes;
  assert.ok(resumen.length <= 200);
  assert.equal(resumen.split("|").length, 3);
  assert.ok(!resumen.includes("\n"));
});

test("campo trampa lleno: responde igual y no registra", async () => {
  const r = await enviar({ trampa: "https://spam.ejemplo.test" });
  assert.equal(r.status, 202);
  assert.equal(falso.recibidas.length, 0);
});

test("solo JSON y desde el mismo sitio", async () => {
  assert.equal((await enviar({}, { "content-type": "text/plain" })).status, 415);
  assert.equal((await enviar({}, { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await enviar({}, { "sec-fetch-site": "same-origin" })).status, 202);
  assert.equal(falso.recibidas.length, 1);
});

test("límite por IP: frena a una sin afectar a otra", async () => {
  const estados = [];
  for (let i = 0; i < 11; i++) estados.push((await enviar()).status);
  assert.deepEqual(estados, [...Array(10).fill(202), 429]);
  assert.equal((await enviar({}, { "x-real-ip": "10.2.0.1" })).status, 202);
});

for (const modo of [401, 429, 503, 302]) {
  test(`destino responde ${modo}: 503 sin repetir ni dejar datos personales en el registro`, async () => {
    falso.modo = modo;
    const r = await enviar();
    assert.equal(r.status, 503);
    assert.deepEqual(await r.json(), { ok: false });
    assert.equal(falso.recibidas.length, 1);
    assert.equal(errores.length, 1);
    assert.doesNotMatch(errores[0], /Ficticia|3000000001|token-de-prueba|San Andrés/);
  });
}

test("destino que no responde: corta a los 3 segundos", async () => {
  falso.modo = "colgado";
  const inicio = performance.now();
  assert.equal((await enviar()).status, 503);
  const ms = performance.now() - inicio;
  assert.ok(ms > 2800 && ms < 4000, `${ms} ms`);
});

test("encendida sin configuración completa: 503 y ninguna petición", async () => {
  for (const falta of [
    { COTIZACION_DESTINO_TOKEN: "" },
    { COTIZACION_DESTINO_URL: "" },
    { COTIZACION_POLITICA_VERSION: "" },
    { COTIZACION_DESTINO_URL: "http://destino.ejemplo.test/" }, // sin cifrar
  ]) {
    const antes = { ...process.env };
    Object.assign(process.env, falta);
    assert.equal((await enviar()).status, 503);
    Object.assign(process.env, antes);
  }
  assert.equal(falso.recibidas.length, 0);
});

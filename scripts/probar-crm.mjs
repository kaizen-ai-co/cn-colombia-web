// Prueba la sección «Clientes» del panel de punta a punta contra un CRM ficticio, sin salir del equipo.
// Uso: DATABASE_URL=<base vacía de pruebas> npm run test:crm
// Borra y vuelve a crear las cuentas de prueba: nunca la corra contra la base publicada.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "@playwright/test";
import pg from "pg";

const { DATABASE_URL } = process.env;
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL ?? "")) {
  console.error("DATABASE_URL debe ser una base local de pruebas.");
  process.exit(1);
}
const SITIO = "http://127.0.0.1:4331";
const CLAVES = { lector: "clave-lectura", editor: "clave-operador", administrador: "clave-editor" };

// ---- CRM ficticio: mismas respuestas que /api/v1/crm ----
const pedidos = [];
let fallo = null; // código que responde el CRM en vez de contestar bien
let negocio = "cn-colombia";
const lead = (id) => ({
  id: String(id),
  tenant_id: negocio,
  nombre: "A***",
  telefono_enmascarado: "***01",
  canal: id % 2 ? "whatsapp" : "web",
  destino_interes: "San Andrés",
  estado: "nuevo",
  fecha_ingreso: "2026-12-30",
  siguiente_accion: "",
  notas: [{ id: "1", autor: "equipo", texto: "Viaja en enero", creado_en: "2026-12-30 10:00" }],
  version: 3,
  fuente_url: "campo-que-el-panel-no-muestra",
});
const crm = createServer(async (req, res) => {
  let datos = "";
  for await (const parte of req) datos += parte;
  const url = new URL(req.url, "http://crm");
  const rol = Object.keys(CLAVES).find((n) => req.headers.authorization === `Bearer ${CLAVES[n]}`);
  pedidos.push({ metodo: req.method, ruta: url.pathname + url.search, rol, datos });
  const responder = (estado, cuerpo) => {
    res.writeHead(estado, { "content-type": "application/json" });
    res.end(JSON.stringify(cuerpo));
  };
  if (fallo) return responder(fallo, { detail: "detalle-interno-del-crm" });
  if (!rol) return responder(401, { detail: "unauthorized" });
  if (req.method === "GET" && url.pathname === "/leads") {
    const despues = Number(url.searchParams.get("after_id")) || 31;
    const ids = Array.from({ length: Math.min(25, despues - 1) }, (_, i) => despues - 1 - i);
    return responder(200, { meta: { tenant_id: negocio }, leads: ids.map(lead) });
  }
  if (url.pathname.endsWith("/contacto")) {
    return responder(200, {
      nombre: "Ana Ficticia",
      telefono_e164: "+573000000001",
      contactable: true,
    });
  }
  return responder(200, { id: "30", version: JSON.parse(datos).version + 1 });
});
await new Promise((ok) => crm.listen(0, "127.0.0.1", ok));

// ---- Cuentas y servidor ----
const base = new pg.Client({ connectionString: DATABASE_URL });
await base.connect();
const servidor = spawn("npx", ["astro", "dev", "--host", "127.0.0.1", "--port", "4331"], {
  detached: true,
  env: {
    ...process.env,
    CLOUDFLARE_INCLUDE_PROCESS_ENV: "true", // pasa estas variables al motor de Cloudflare
    ASTRO_DEV_BACKGROUND: "0",
    GOOGLE_CLIENT_ID: "prueba",
    CRM_URL: `http://127.0.0.1:${crm.address().port}`,
    CRM_TOKEN_LECTOR: CLAVES.lector,
    CRM_TOKEN_EDITOR: CLAVES.editor,
    CRM_TOKEN_ADMINISTRADOR: CLAVES.administrador,
  },
});
let salida = "";
servidor.stdout.on("data", (d) => (salida += d));
servidor.stderr.on("data", (d) => (salida += d));

const pedir = (nivel, ruta, metodo = "GET", datos, origen = SITIO) =>
  fetch(`${SITIO}/api/admin/crm/${ruta}`, {
    method: metodo,
    headers: {
      ...(nivel && { cookie: `panel=sesion-${nivel}` }),
      ...(datos && { "content-type": "application/json" }),
      origin: origen,
    },
    body: datos && JSON.stringify(datos),
  });
const espera = async (respuesta, estado, codigo) => {
  const r = await respuesta;
  const cuerpo = await r.json();
  assert.equal(r.status, estado, JSON.stringify(cuerpo));
  if (codigo) assert.deepEqual(cuerpo, { error: codigo });
  return cuerpo;
};

let navegador;
try {
  for (let i = 0; ; i++) {
    const listo = await pedir("nadie", "clientes").catch(() => null);
    if (listo?.status === 401) break; // ya creó las tablas
    if (i > 120) throw new Error(`El sitio no arrancó:\n${salida}`);
    await new Promise((ok) => setTimeout(ok, 500));
  }
  await base.query("delete from accesos where correo like '%@ejemplo.test'");
  await base.query("delete from crm_cambios where correo like '%@ejemplo.test'");
  for (const nivel of ["asesor", ...Object.keys(CLAVES)]) {
    const huella = createHash("sha256").update(`sesion-${nivel}`).digest("hex");
    await base.query("insert into accesos values ($1, $2)", [`${nivel}@ejemplo.test`, nivel]);
    await base.query("insert into sesiones values ($1, $2, now() + interval '1 hour')", [
      huella,
      `${nivel}@ejemplo.test`,
    ]);
  }

  // Cada nivel usa su credencial y solo salen los campos previstos.
  const pagina = await espera(pedir("lector", "clientes?despues=0"), 200);
  assert.equal(pagina.clientes.length, 25);
  assert.equal(pagina.hayMas, true);
  assert.equal(pedidos.at(-1).rol, "lector");
  assert.ok(!JSON.stringify(pagina).includes("campo-que-el-panel-no-muestra"));

  // Sin sesión, sin nivel o desde otro sitio no se llama al CRM.
  const antes = pedidos.length;
  await espera(pedir(null, "clientes"), 401, "sesion");
  const cambio = { id: "30", version: 3, estado: "contactado" };
  await espera(pedir("lector", "clientes", "PATCH", cambio), 403, "permiso");
  await espera(pedir("editor", "contacto", "POST", { id: "30" }), 403, "permiso");
  await espera(pedir("editor", "clientes", "PATCH", cambio, "https://otro.test"), 403, "origen");
  const paso = { id: "30", version: 3, siguiente: "Llamar" };
  await espera(pedir("editor", "clientes", "PATCH", paso), 403, "permiso");
  for (const malo of [
    { ...cambio, id: "../conocimiento" },
    { ...cambio, id: 30 },
    { ...cambio, version: 0 },
    { ...cambio, estado: "descartado" },
  ]) {
    await espera(pedir("editor", "clientes", "PATCH", malo), 400, "datos");
  }
  await espera(pedir("lector", "clientes?despues=0%26limit=99"), 400, "datos");
  await espera(pedir("lector", "clientes?estado=inventado"), 400, "datos");
  assert.equal(pedidos.length, antes);

  // Los cambios llegan completos y queda quién los hizo.
  assert.deepEqual(await espera(pedir("editor", "clientes", "PATCH", cambio), 200), { version: 4 });
  assert.deepEqual(pedidos.at(-1), {
    metodo: "PATCH",
    ruta: "/leads/30",
    rol: "editor",
    datos: '{"version":3,"estado":"contactado"}',
  });
  await espera(pedir("administrador", "contacto", "POST", { id: "30" }), 200);
  // El asesor cambia estados y notas con la credencial del editor, pero no ve teléfonos.
  await espera(pedir("asesor", "clientes", "PATCH", cambio), 200);
  await espera(pedir("asesor", "notas", "POST", { id: "30", version: 4, texto: "Llamó" }), 200);
  assert.equal(pedidos.at(-1).rol, "editor");
  await espera(pedir("asesor", "contacto", "POST", { id: "30" }), 403, "permiso");
  const { rows } = await base.query("select correo, cliente, accion from crm_cambios order by id");
  assert.deepEqual(rows, [
    { correo: "editor@ejemplo.test", cliente: "30", accion: "estado:contactado" },
    { correo: "administrador@ejemplo.test", cliente: "30", accion: "contacto" },
    { correo: "asesor@ejemplo.test", cliente: "30", accion: "estado:contactado" },
    { correo: "asesor@ejemplo.test", cliente: "30", accion: "nota" },
  ]);

  // Las fallas del CRM se explican sin repetir su detalle.
  for (const [codigo, estado, error] of [
    [401, 502, "crm"],
    [409, 409, "cambio"],
    [429, 429, "ritmo"],
    [503, 502, "crm"],
  ]) {
    fallo = codigo;
    await espera(pedir("editor", "clientes", "PATCH", cambio), estado, error);
  }
  fallo = null;
  negocio = "otro-negocio";
  await espera(pedir("lector", "clientes"), 502, "crm");
  negocio = "cn-colombia";
  // Astro puede dejar el servidor en segundo plano: sus mensajes se leen aparte.
  salida += spawnSync("npx", ["astro", "dev", "logs"], { encoding: "utf8" }).stdout;
  assert.match(salida, /CRM: revise CRM_TOKEN_EDITOR/);
  assert.ok(!Object.values(CLAVES).some((c) => salida.includes(c)), "una clave salió en el log");

  // Recorrido en pantalla, en celular y computador.
  navegador = await chromium
    .launch({ channel: "chrome", executablePath: process.env.CHROMIUM || undefined })
    .catch(() => chromium.launch({ executablePath: process.env.CHROMIUM || undefined }));
  mkdirSync("screenshots/crm", { recursive: true });
  for (const width of [390, 1440]) {
    const contexto = await navegador.newContext({ viewport: { width, height: 900 } });
    await contexto.addCookies([
      { name: "panel", value: "sesion-administrador", url: SITIO, httpOnly: true },
    ]);
    const p = await contexto.newPage();
    await p.goto(`${SITIO}/admin`, { waitUntil: "networkidle" });
    await p.getByRole("button", { name: "Clientes", exact: true }).click();
    const ficha = p.locator(".adm-links > li").first();
    await ficha.getByRole("button", { name: /^Ver completo/ }).click();
    await ficha.getByText("+573000000001").waitFor();
    await ficha.getByRole("combobox").selectOption("cotizado");
    await ficha.getByLabel("Siguiente paso", { exact: true }).fill("Enviar cotización");
    await ficha.getByRole("button", { name: /^Guardar/ }).click();
    await ficha.locator("summary").click();
    await ficha.getByLabel("Nueva nota").fill("Pidió hotel con piscina");
    await ficha.getByRole("button", { name: /^Agregar/ }).click();
    await ficha.getByText("Pidió hotel con piscina").waitFor();
    assert.equal(JSON.parse(pedidos.at(-1).datos).version, 5, "cada cambio usa la versión nueva");
    await p.screenshot({ path: `screenshots/crm/clientes-${width}.png` });
    await p.getByRole("button", { name: "Ver más clientes" }).click();
    await p.waitForFunction(() => document.querySelectorAll(".adm-links > li").length === 30);
    const sobra = await p.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.equal(sobra, 0, `scroll horizontal en ${width}px`);
    fallo = 409;
    await ficha.getByRole("combobox").selectOption("ganado");
    await ficha.getByText("Otra persona cambió este cliente").waitFor();
    assert.equal(await ficha.getByRole("combobox").inputValue(), "cotizado");
    fallo = null;
    await contexto.close();
  }
  console.log("✔ La sección Clientes pasó todas las pruebas (capturas en screenshots/crm/).");
} finally {
  await navegador?.close();
  spawnSync("npx", ["astro", "dev", "stop"]);
  if (servidor.exitCode === null) process.kill(-servidor.pid);
  crm.close();
  await base.end();
}

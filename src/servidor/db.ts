import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";

/** Base de datos del panel. Las tablas se crean solas la primera vez que se usa. */
const ESQUEMA = `
create table if not exists accesos (
  correo text primary key check (correo = lower(correo)),
  nivel text not null check (nivel in ('administrador', 'editor', 'asesor', 'lector')),
  creado timestamptz not null default now()
);
create table if not exists sesiones (
  huella text primary key,
  correo text not null references accesos on delete cascade,
  vence timestamptz not null
);
create table if not exists links (
  codigo text primary key,
  ref text not null unique,
  destino text not null,
  plataforma text not null,
  campana text not null,
  anuncio text not null,
  archivado boolean not null default false,
  creado_por text,
  creado timestamptz not null default now(),
  unique (campana, plataforma, anuncio)
);
create table if not exists eventos (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  tipo text not null check (tipo in ('pagina', 'inicia', 'abre')),
  visita uuid not null,
  visitante text not null,
  pagina text not null,
  link text references links,
  dispositivo text not null
);
create index if not exists eventos_creado on eventos (creado);
create index if not exists eventos_visitante on eventos (visitante, creado);
create unique index if not exists eventos_una_vez on eventos (visita, tipo) where tipo <> 'pagina';
create table if not exists borrador (
  id int primary key check (id = 1),
  datos json not null,
  version int not null,
  por text not null,
  actualizado timestamptz not null default now()
);
create table if not exists publicaciones (
  id bigint generated always as identity primary key,
  datos json not null,
  por text not null,
  creado timestamptz not null default now()
);
create table if not exists fotos (
  id text not null,
  ancho int not null,
  tipo text not null,
  datos bytea not null,
  por text not null,
  creado timestamptz not null default now(),
  primary key (id, ancho)
);
do $$ begin
  -- Quien entra por el dominio de su empresa no tiene fila propia: aquí queda su correo.
  if not exists (select 1 from pg_attribute where attrelid = 'sesiones'::regclass
                 and attname = 'persona' and not attisdropped) then
    alter table sesiones add column persona text;
  end if;
  -- Las bases creadas antes del nivel «asesor» todavía lo rechazan.
  if not exists (select 1 from pg_constraint where conrelid = 'accesos'::regclass
                 and conname = 'accesos_nivel_check' and pg_get_constraintdef(oid) like '%asesor%') then
    alter table accesos drop constraint if exists accesos_nivel_check;
    alter table accesos add constraint accesos_nivel_check
      check (nivel in ('administrador', 'editor', 'asesor', 'lector'));
  end if;
end $$;
create table if not exists crm_cambios (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  correo text not null,
  cliente text not null,
  accion text not null
);
create table if not exists sales (dia date primary key, sal text not null);
`;

/**
 * En Cloudflare una conexión solo sirve para la visita que la abrió: cada una usa la suya. En los
 * demás servidores se comparte entre visitas.
 */
type Conexion = { pool?: pg.Pool; lista?: Promise<unknown> };
const comun: Conexion = {};
const propia = new AsyncLocalStorage<Conexion>();
const conexion = () => propia.getStore() ?? comun;
let tablasListas = false;

/** Atiende una visita con su propia conexión y la cierra después de responder. */
export async function conConexionPropia<T>(
  tarea: () => Promise<T>,
  esperar: (p: Promise<unknown>) => void,
): Promise<T> {
  const mia: Conexion = {};
  try {
    return await propia.run(mia, tarea);
  } finally {
    if (mia.pool) esperar(mia.pool.end().catch(() => {}));
  }
}

export const hayBase = () => Boolean(process.env.DATABASE_URL);

const abrir = () => {
  const actual = conexion();
  if (!actual.pool) {
    actual.pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 8000,
      query_timeout: 15_000,
    });
    // Una conexión inactiva que el proveedor cierra no debe tumbar el servidor.
    actual.pool.on("error", (e) => console.error("Conexión de base cerrada:", e.message));
  }
  return actual.pool;
};

/** El candado evita que dos servidores que arrancan a la vez creen las tablas al tiempo. */
const crearTablas = () =>
  enTransaccion(async (c) => {
    await c.query("select pg_advisory_xact_lock(7301)");
    await c.query(ESQUEMA);
  });

const preparar = async () => {
  if (tablasListas) return;
  const actual = conexion();
  await (actual.lista ??= crearTablas().catch((e) => {
    actual.lista = undefined; // el próximo intento vuelve a probar
    throw e;
  }));
  tablasListas = true;
};

export async function consultar<T extends pg.QueryResultRow>(
  sql: string,
  valores: unknown[] = [],
): Promise<T[]> {
  await preparar();
  return (await abrir().query<T>(sql, valores)).rows;
}

/** Lectura de la web pública: no crea tablas ni espera más de `tope` ms. Sin tabla, no hay filas. */
export async function leerRapido<T extends pg.QueryResultRow>(sql: string, tope: number) {
  let reloj: NodeJS.Timeout | undefined;
  const demora = new Promise<never>((_, mal) => {
    reloj = setTimeout(() => mal(new Error("La base tardó demasiado")), tope);
  });
  const lectura = abrir()
    .query<T>(sql)
    .then((r) => r.rows)
    .catch((e: { code?: string }) => {
      if (e.code === "42P01") return [] as T[]; // la tabla todavía no existe
      throw e;
    });
  lectura.catch(() => {}); // si falla después del tope, ya se respondió
  return Promise.race([lectura, demora]).finally(() => clearTimeout(reloj));
}

/** Varias consultas en una transacción: se guardan todas o ninguna. */
export async function transaccion<T>(tarea: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  await preparar();
  return enTransaccion(tarea);
}

async function enTransaccion<T>(tarea: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await abrir().connect();
  try {
    await c.query("begin");
    const r = await tarea(c);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

import pg from "pg";

/** Base de datos del panel. Las tablas se crean solas la primera vez que se usa. */
const ESQUEMA = `
create table if not exists accesos (
  correo text primary key check (correo = lower(correo)),
  nivel text not null check (nivel in ('administrador', 'editor', 'lector')),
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
create table if not exists crm_cambios (
  id bigint generated always as identity primary key,
  creado timestamptz not null default now(),
  correo text not null,
  cliente text not null,
  accion text not null
);
create table if not exists sales (dia date primary key, sal text not null);
`;

let pool: pg.Pool | undefined;
let lista: Promise<unknown> | undefined;

export const hayBase = () => Boolean(process.env.DATABASE_URL);

const abrir = () => {
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 8000,
    });
    // Una conexión inactiva que el proveedor cierra no debe tumbar el servidor.
    pool.on("error", (e) => console.error("Conexión de base cerrada:", e.message));
  }
  return pool;
};

/** El candado evita que dos servidores que arrancan a la vez creen las tablas al tiempo. */
const crearTablas = () =>
  enTransaccion(async (c) => {
    await c.query("select pg_advisory_xact_lock(7301)");
    await c.query(ESQUEMA);
  });

const preparar = () =>
  (lista ??= crearTablas().catch((e) => {
    lista = undefined; // el próximo intento vuelve a probar
    throw e;
  }));

export async function consultar<T extends pg.QueryResultRow>(
  sql: string,
  valores: unknown[] = [],
): Promise<T[]> {
  await preparar();
  return (await abrir().query<T>(sql, valores)).rows;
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

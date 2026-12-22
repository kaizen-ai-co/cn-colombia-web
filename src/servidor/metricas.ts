import { SIN_LINK, type Resumen, type Suma } from "@/panel/datos";
import { consultar } from "./db";

const HOY = "(now() at time zone 'America/Bogota')::date";
const FECHA = "(e.creado at time zone 'America/Bogota')::date";
const CUENTAS = `count(distinct visita)::int as visitas,
  count(*) filter (where tipo = 'inicia')::int as inicia,
  count(*) filter (where tipo = 'abre')::int as abre`;

/** Resumen de los últimos `dias` días (con hoy) y del período igual anterior, en hora de Bogotá. */
export async function resumen(dias: number, origen: string): Promise<Resumen> {
  const base = (atras: number) => `with e as (
    select e.*, ${FECHA} as fecha, coalesce(link, '${SIN_LINK}') as codigo from eventos e
    where e.creado >= ((${HOY} - $1::int * ${atras + 1} + 1)::timestamp at time zone 'America/Bogota')
      and e.creado < ((${HOY} - $1::int * ${atras} + 1)::timestamp at time zone 'America/Bogota')
      and ($2 = '' or coalesce(link, '${SIN_LINK}') = $2))`;
  const pedir = <T extends object>(sql: string, atras = 0) =>
    consultar<T>(`${base(atras)} ${sql}`, [dias, origen]);
  const suma = `select ${CUENTAS}, count(distinct visitante)::int as visitantes from e`;

  const [[total], [antes], serie, porLink, filas, paginas, dispositivos] = await Promise.all([
    pedir<Suma>(suma),
    pedir<Suma>(suma, 1),
    pedir<Resumen["dias"][number]>(
      `select to_char(d, 'YYYY-MM-DD') as fecha, count(distinct visita)::int as visitas,
         count(*) filter (where tipo = 'abre')::int as abre
       from generate_series(${HOY} - $1::int + 1, ${HOY}, interval '1 day') d
       left join e on e.fecha = d::date group by d order by d`,
    ),
    pedir<Resumen["porLink"][number]>(
      `select codigo, ${CUENTAS} from e group by codigo order by abre desc, visitas desc`,
    ),
    pedir<Resumen["filas"][number]>(
      `select to_char(fecha, 'YYYY-MM-DD') as fecha, codigo, ${CUENTAS}
       from e group by e.fecha, codigo order by e.fecha, codigo`,
    ),
    pedir<Resumen["paginas"][number]>(
      `select pagina as nombre, count(*)::int as valor from e where tipo = 'pagina'
       group by pagina order by valor desc, pagina limit 10`,
    ),
    pedir<Resumen["dispositivos"][number]>(
      `select dispositivo as nombre, count(distinct visita)::int as valor from e
       group by dispositivo order by valor desc`,
    ),
  ]);
  return { total, antes, dias: serie, porLink, filas, paginas, dispositivos };
}

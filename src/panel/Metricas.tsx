import { useEffect, useState } from "react";
import {
  csv,
  fechaCorta,
  numero,
  pedir,
  PERIODOS,
  porcentaje,
  SIN_LINK,
  textos,
  type LinkPauta,
  type Resumen,
} from "./datos";

const t = textos.metricas;
const dispositivos: Record<string, string> = t.nombresDispositivo;
const W = 720;
const H = 220;
const M = { izq: 40, der: 12, sup: 12, inf: 26 };

function Linea({ datos }: { datos: Resumen["dias"] }) {
  const [activo, setActivo] = useState<number | null>(null);
  const tope = Math.max(4, ...datos.map((d) => d.visitas));
  const paso = Math.ceil(tope / 4 / (tope > 40 ? 10 : 1)) * (tope > 40 ? 10 : 1);
  const max = paso * 4;
  const x = (i: number) => M.izq + (i / Math.max(1, datos.length - 1)) * (W - M.izq - M.der);
  const y = (v: number) => M.sup + (1 - v / max) * (H - M.sup - M.inf);
  const cada = Math.ceil(datos.length / 7);
  const d = activo === null ? null : datos[activo];
  return (
    <div className="adm-grafica">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t.porDia}
        onPointerLeave={() => setActivo(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - M.izq) / (W - M.izq - M.der)) * (datos.length - 1));
          setActivo(Math.max(0, Math.min(datos.length - 1, i)));
        }}
      >
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line
              className="adm-guia"
              x1={M.izq}
              x2={W - M.der}
              y1={y(k * paso)}
              y2={y(k * paso)}
            />
            <text className="adm-eje" x={M.izq - 8} y={y(k * paso) + 4} textAnchor="end">
              {numero(k * paso)}
            </text>
          </g>
        ))}
        {datos.map((p, i) =>
          i % cada === 0 ? (
            <text key={p.fecha} className="adm-eje" x={x(i)} y={H - 6} textAnchor="middle">
              {fechaCorta(p.fecha)}
            </text>
          ) : null,
        )}
        <polyline
          className="adm-linea"
          points={datos.map((p, i) => `${x(i)},${y(p.visitas)}`).join(" ")}
        />
        {d && activo !== null && (
          <g>
            <line className="adm-cruz" x1={x(activo)} x2={x(activo)} y1={M.sup} y2={H - M.inf} />
            <circle className="adm-punto" cx={x(activo)} cy={y(d.visitas)} r="5" />
          </g>
        )}
      </svg>
      {d && activo !== null && (
        <p
          className="adm-nota"
          style={{ left: `${Math.min(82, Math.max(12, (x(activo) / W) * 100))}%` }}
        >
          <strong>{numero(d.visitas)}</strong> {fechaCorta(d.fecha)}
        </p>
      )}
    </div>
  );
}

function Barras({ filas }: { filas: { nombre: string; valor: number; nota: string }[] }) {
  const max = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <ul className="adm-barras">
      {filas.map((f) => (
        <li key={f.nombre} title={`${f.nombre}: ${numero(f.valor)}`}>
          <span>{f.nombre}</span>
          <span className="adm-barras__valor">
            <strong>{numero(f.valor)}</strong> {f.nota}
          </span>
          <span className="adm-barras__pista">
            <span style={{ width: `${(f.valor / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Metricas({ links }: { links: LinkPauta[] }) {
  const [dias, setDias] = useState(30);
  const [codigo, setCodigo] = useState("");
  const f = textos.filtros;
  const [r, setR] = useState<Resumen | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    pedir<Resumen>(`metricas?${new URLSearchParams({ dias: String(dias), origen: codigo })}`)
      .then((d) => {
        if (!vigente) return;
        setR(d);
        setError("");
      })
      .catch((e: Error) => vigente && setError(e.message));
    return () => {
      vigente = false; // llegó otro filtro: esta respuesta ya no sirve
    };
  }, [dias, codigo]);

  const tarjetas = (["visitas", "visitantes", "inicia", "abre"] as const).map((k) => ({
    nombre: t[k],
    hoy: r?.total[k] ?? 0,
    antes: r?.antes[k] ?? 0,
  }));
  const s = r?.total ?? { visitas: 0, inicia: 0, abre: 0 };
  const nombreDe = (c: string) => (c === SIN_LINK ? t.sinLink : c);
  const bajar = () => {
    const url = URL.createObjectURL(new Blob([csv(r?.filas ?? [])], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `cn-metricas-${dias}-dias.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="adm-filtros">
        <label>
          {f.periodo}
          <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
            {PERIODOS.map((p) => (
              <option key={p} value={p}>
                {{ 7: f.dias7, 30: f.dias30, 90: f.dias90 }[p]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {f.origen}
          <select value={codigo} onChange={(e) => setCodigo(e.target.value)}>
            <option value="">{f.todos}</option>
            {[...links.map((l) => l.codigo), SIN_LINK].map((c) => (
              <option key={c} value={c}>
                {nombreDe(c)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="boton boton--linea" onClick={bajar} disabled={!r}>
          {f.csv}
        </button>
      </div>

      <p className="error" role="alert">
        {error}
      </p>
      {!r && !error && <p role="status">{t.cargando}</p>}
      {r && s.visitas === 0 && <p role="status">{t.vacio}</p>}
      {r && s.visitas > 0 && (
        <>
          <dl className="adm-cifras">
            {tarjetas.map((c) => {
              const cambio = c.antes ? Math.round(((c.hoy - c.antes) / c.antes) * 100) : null;
              return (
                <div key={c.nombre} className="adm-caja">
                  <dt>{c.nombre}</dt>
                  <dd>{numero(c.hoy)}</dd>
                  <dd className="adm-cambio">
                    {cambio === null
                      ? t.sinAnterior
                      : `${cambio > 0 ? "+" : ""}${cambio} % ${t.anterior}`}
                  </dd>
                </div>
              );
            })}
          </dl>

          <div className="adm-dos">
            <section className="adm-caja">
              <h2>{t.porDia}</h2>
              <Linea datos={r.dias} />
              <details>
                <summary>{t.tabla}</summary>
                <div className="adm-desliza">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{t.fecha}</th>
                        <th scope="col">{t.visitas}</th>
                        <th scope="col">{t.abre}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.dias.map((d) => (
                        <tr key={d.fecha}>
                          <th scope="row">{fechaCorta(d.fecha)}</th>
                          <td>{numero(d.visitas)}</td>
                          <td>{numero(d.abre)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
            <section className="adm-caja">
              <h2>{t.embudo}</h2>
              <Barras
                filas={[
                  { nombre: t.visitas, valor: s.visitas, nota: "" },
                  { nombre: t.inicia, valor: s.inicia, nota: porcentaje(s.inicia, s.visitas) },
                  { nombre: t.abre, valor: s.abre, nota: porcentaje(s.abre, s.visitas) },
                ]}
              />
            </section>
          </div>

          <section className="adm-caja">
            <h2>{t.porLink}</h2>
            <div className="adm-desliza">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t.link}</th>
                    <th scope="col">{t.visitas}</th>
                    <th scope="col">{t.inicia}</th>
                    <th scope="col">{t.abre}</th>
                    <th scope="col">{t.conversion}</th>
                  </tr>
                </thead>
                <tbody>
                  {r.porLink.map((l) => (
                    <tr key={l.codigo}>
                      <th scope="row">{nombreDe(l.codigo)}</th>
                      <td>{numero(l.visitas)}</td>
                      <td>{numero(l.inicia)}</td>
                      <td>{numero(l.abre)}</td>
                      <td>
                        <strong>{porcentaje(l.abre, l.visitas)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="adm-ayuda">{t.conversionAyuda}</p>
          </section>

          <div className="adm-dos adm-dos--pareja">
            {[
              { titulo: t.paginas, datos: r.paginas },
              {
                titulo: t.dispositivos,
                datos: r.dispositivos.map((x) => ({
                  ...x,
                  nombre: dispositivos[x.nombre] ?? x.nombre,
                })),
              },
            ].map((b) => {
              const todo = b.datos.reduce((a, x) => a + x.valor, 0);
              return (
                <section key={b.titulo} className="adm-caja">
                  <h2>{b.titulo}</h2>
                  <Barras filas={b.datos.map((x) => ({ ...x, nota: porcentaje(x.valor, todo) }))} />
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

import { useState } from "react";
import {
  csv,
  delPeriodo,
  fechaCorta,
  fixture,
  numero,
  porcentaje,
  porDia,
  SIN_LINK,
  sumar,
  textos,
  type LinkPauta,
} from "./datos";

const t = textos.metricas;
const W = 720;
const H = 220;
const M = { izq: 40, der: 12, sup: 12, inf: 26 };

function Linea({ datos }: { datos: ReturnType<typeof porDia> }) {
  const [activo, setActivo] = useState<number | null>(null);
  const tope = Math.max(10, ...datos.map((d) => d.visitas));
  const paso = Math.ceil(tope / 4 / 10) * 10;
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
  const actual = delPeriodo(dias, 0, codigo);
  const s = sumar(actual);
  const antes = sumar(delPeriodo(dias, 1, codigo));
  const serie = porDia(actual);
  const v = fixture.visitantesPorVisita;
  const tarjetas = [
    { nombre: t.visitas, hoy: s.visitas, antes: antes.visitas },
    { nombre: t.visitantes, hoy: Math.round(s.visitas * v), antes: Math.round(antes.visitas * v) },
    { nombre: t.inicia, hoy: s.inicia, antes: antes.inicia },
    { nombre: t.abre, hoy: s.abre, antes: antes.abre },
  ];
  const nombreDe = (c: string) => (c === SIN_LINK ? t.sinLink : c);
  const porLink = [...links.map((l) => l.codigo), SIN_LINK]
    .filter((c) => codigo === "" || c === codigo)
    .map((c) => ({ codigo: c, ...sumar(actual.filter((x) => x.codigo === c)) }))
    .sort((a, b) => b.abre - a.abre);

  const bajar = () => {
    const url = URL.createObjectURL(new Blob([csv(actual)], { type: "text/csv" }));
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
            <option value={7}>{f.dias7}</option>
            <option value={30}>{f.dias30}</option>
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
        <button type="button" className="boton boton--linea" onClick={bajar}>
          {f.csv}
        </button>
      </div>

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
          <Linea datos={serie} />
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
                  {serie.map((d) => (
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
              {porLink.map((l) => (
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
          { titulo: t.paginas, datos: fixture.paginas },
          { titulo: t.dispositivos, datos: fixture.dispositivos },
        ].map((b) => (
          <section key={b.titulo} className="adm-caja">
            <h2>{b.titulo}</h2>
            <Barras
              filas={b.datos.map((p) => ({
                nombre: p.nombre,
                valor: Math.round(s.visitas * p.parte),
                nota: porcentaje(p.parte, 1),
              }))}
            />
          </section>
        ))}
      </div>
    </>
  );
}

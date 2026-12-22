import { useState } from "react";
import {
  crearLink,
  normalizar,
  plataforma,
  textos,
  urlCompleta,
  urlCorta,
  type LinkPauta,
} from "./datos";

const t = textos.links;

function Copiar({ texto, nombre }: { texto: string; nombre: string }) {
  const [listo, setListo] = useState(false);
  return (
    <button
      type="button"
      className="adm-accion"
      aria-label={`${t.copiar}: ${nombre}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setListo(true);
          setTimeout(() => setListo(false), 1800);
        } catch {
          setListo(false); // sin permiso de portapapeles: el link sigue visible para copiarlo a mano
        }
      }}
    >
      <span aria-live="polite">{listo ? t.copiado : t.copiar}</span>
    </button>
  );
}

interface Props {
  links: LinkPauta[];
  puedeEditar: boolean;
  alCambiar: (links: LinkPauta[]) => void;
}

export default function Links({ links, puedeEditar, alCambiar }: Props) {
  const inicial = { destino: "/destinos", plataforma: "instagram-ads", campana: "", anuncio: "" };
  const [datos, setDatos] = useState(inicial);
  const [error, setError] = useState("");
  const completo = normalizar(datos.campana) !== "" && normalizar(datos.anuncio) !== "";
  const nuevo = completo ? crearLink(datos, links) : null;
  const poner = (campo: keyof typeof inicial) => (e: { target: { value: string } }) => {
    setDatos({ ...datos, [campo]: e.target.value });
    setError("");
  };

  return (
    <>
      {puedeEditar && (
        <section className="adm-caja">
          <h2>{t.titulo}</h2>
          <form
            className="adm-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!nuevo) return setError(t.falta);
              if (
                links.some(
                  (l) => urlCompleta(l) === urlCompleta(nuevo) || l.codigo === nuevo.codigo,
                )
              )
                return setError(t.repetido);
              alCambiar([nuevo, ...links]);
              setDatos({ ...datos, anuncio: "" });
            }}
          >
            <label>
              {t.destino}
              <select value={datos.destino} onChange={poner("destino")}>
                {textos.destinos.map((d) => (
                  <option key={d.valor} value={d.valor}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t.plataforma}
              <select value={datos.plataforma} onChange={poner("plataforma")}>
                {textos.plataformas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t.campana}
              <input
                value={datos.campana}
                onChange={poner("campana")}
                placeholder={t.campanaEjemplo}
              />
            </label>
            <label>
              {t.anuncio}
              <input
                value={datos.anuncio}
                onChange={poner("anuncio")}
                placeholder={t.anuncioEjemplo}
              />
            </label>
            <div className="adm-previa">
              {nuevo ? (
                <dl>
                  <dt>{t.completo}</dt>
                  <dd>{urlCompleta(nuevo)}</dd>
                  <dt>{t.corto}</dt>
                  <dd>{urlCorta(nuevo.codigo)}</dd>
                  <dt>{t.referencia}</dt>
                  <dd>{`Ref: ${nuevo.ref}`}</dd>
                </dl>
              ) : (
                <p>{t.vacio}</p>
              )}
            </div>
            <p className="error" role="alert">
              {error}
            </p>
            <button type="submit" className="boton boton--verde">
              {t.crear}
            </button>
          </form>
          <p className="adm-ayuda">{t.qr}</p>
        </section>
      )}

      <section className="adm-caja">
        <h2>{t.lista}</h2>
        <ul className="adm-links">
          {links.map((l) => (
            <li key={l.codigo} className={l.archivado ? "adm-archivado" : undefined}>
              <div>
                <strong>{l.codigo}</strong>
                <span className="adm-ayuda">
                  {plataforma(l.plataforma).nombre} · Ref: {l.ref}
                  {l.archivado && ` · ${t.archivado}`}
                </span>
              </div>
              <dl>
                <dt>{t.completo}</dt>
                <dd>
                  <span>{urlCompleta(l)}</span>
                  <Copiar texto={urlCompleta(l)} nombre={`${t.completo}, ${l.codigo}`} />
                </dd>
                <dt>{t.corto}</dt>
                <dd>
                  <span>{urlCorta(l.codigo)}</span>
                  <Copiar texto={urlCorta(l.codigo)} nombre={`${t.corto}, ${l.codigo}`} />
                </dd>
              </dl>
              {puedeEditar && (
                <div className="adm-acciones">
                  <button
                    type="button"
                    className="adm-accion"
                    onClick={() => {
                      setDatos({
                        destino: l.destino,
                        plataforma: l.plataforma,
                        campana: l.campana,
                        anuncio: "",
                      });
                      scrollTo({ top: 0 });
                    }}
                  >
                    {t.duplicar}
                  </button>
                  <button
                    type="button"
                    className="adm-accion"
                    onClick={() =>
                      alCambiar(
                        links.map((x) =>
                          x.codigo === l.codigo ? { ...x, archivado: !x.archivado } : x,
                        ),
                      )
                    }
                  >
                    {l.archivado ? t.activar : t.archivar}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

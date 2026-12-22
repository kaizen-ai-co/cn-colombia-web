import qrcode from "qrcode-generator";
import { useState } from "react";
import {
  crearLink,
  pedir,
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

/** El QR lleva el link corto: tiene menos puntos y se lee mejor impreso. */
const bajarQr = (base: string, codigo: string) => {
  const qr = qrcode(0, "M");
  qr.addData(urlCorta(base, codigo));
  qr.make();
  const svg = qr.createSvgTag({ cellSize: 10, margin: 40, scalable: true });
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `qr-${codigo}.svg`;
  a.click();
  URL.revokeObjectURL(url);
};

interface Props {
  base: string;
  links: LinkPauta[];
  puedeEditar: boolean;
  alCambiar: (links: LinkPauta[]) => void;
}

export default function Links({ base, links, puedeEditar, alCambiar }: Props) {
  const inicial = { destino: "/destinos", plataforma: "instagram-ads", campana: "", anuncio: "" };
  const [datos, setDatos] = useState(inicial);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const nuevo = crearLink(
    datos,
    links.map((l) => l.ref),
  );
  const guardar = async (metodo: string, cambio: unknown) => {
    setOcupado(true);
    setError("");
    try {
      alCambiar(await pedir<LinkPauta[]>("links", metodo, cambio));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  };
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
            onSubmit={async (e) => {
              e.preventDefault();
              if (!nuevo) return setError(textos.errores.falta);
              if (await guardar("POST", datos)) setDatos({ ...datos, anuncio: "" });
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
                  <dd>{urlCompleta(base, nuevo)}</dd>
                  <dt>{t.corto}</dt>
                  <dd>{urlCorta(base, nuevo.codigo)}</dd>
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
            <button type="submit" className="boton boton--verde" disabled={ocupado}>
              {t.crear}
            </button>
          </form>
        </section>
      )}

      <section className="adm-caja">
        <h2>{t.lista}</h2>
        {links.length === 0 && <p>{t.ninguno}</p>}
        <ul className="adm-links">
          {links.map((l) => (
            <li key={l.codigo} className={l.archivado ? "adm-archivado" : undefined}>
              <div>
                <strong>{l.codigo}</strong>
                <span className="adm-ayuda">
                  {plataforma(l.plataforma)?.nombre} · Ref: {l.ref}
                  {l.archivado && ` · ${t.archivado}`}
                </span>
              </div>
              <dl>
                <dt>{t.completo}</dt>
                <dd>
                  <span>{urlCompleta(base, l)}</span>
                  <Copiar texto={urlCompleta(base, l)} nombre={`${t.completo}, ${l.codigo}`} />
                </dd>
                <dt>{t.corto}</dt>
                <dd>
                  <span>{urlCorta(base, l.codigo)}</span>
                  <Copiar texto={urlCorta(base, l.codigo)} nombre={`${t.corto}, ${l.codigo}`} />
                </dd>
              </dl>
              <div className="adm-acciones">
                <button
                  type="button"
                  className="adm-accion"
                  onClick={() => bajarQr(base, l.codigo)}
                >
                  {t.qr}
                </button>
                {puedeEditar && (
                  <>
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
                      disabled={ocupado}
                      onClick={() =>
                        void guardar("PATCH", { codigo: l.codigo, archivado: !l.archivado })
                      }
                    >
                      {l.archivado ? t.activar : t.archivar}
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

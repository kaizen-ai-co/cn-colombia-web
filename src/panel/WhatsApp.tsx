import { useEffect, useState } from "react";
import {
  fechaHora,
  llenar,
  pedir,
  textos,
  type EnlaceWhatsApp,
  type EstadoWhatsApp,
} from "./datos";

const t = textos.whatsapp;
const estados: Record<string, string> = t.estados;
const envios: Record<string, string> = t.envios;

/** Conexión del número de CN con el asistente. Solo la ve quien administra; lo revisa el servidor. */
export default function WhatsApp() {
  const [datos, setDatos] = useState<EstadoWhatsApp | null>(null);
  const [enlace, setEnlace] = useState<EnlaceWhatsApp | null>(null);
  const [error, setError] = useState("");
  const [apagado, setApagado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    pedir<EstadoWhatsApp>("whatsapp")
      .then((d) => {
        if (!vigente) return;
        setDatos(d);
        setError("");
        // Con el número ya conectado, el enlace que quedó en pantalla no sirve.
        if (d.conexion) setEnlace(null);
      })
      .catch((e: Error & { codigo?: string }) => {
        if (!vigente) return;
        setError(e.message);
        setApagado(e.codigo === "whatsapp-apagado");
      });
    return () => {
      vigente = false;
    };
  }, [vuelta]);

  if (apagado) {
    return (
      <section className="adm-caja">
        <p role="status">{error}</p>
      </section>
    );
  }

  const crear = async () => {
    if (datos?.invitacion && !confirm(t.confirmar)) return;
    setOcupado(true);
    setError("");
    await pedir<EnlaceWhatsApp>("whatsapp", "POST")
      .then(setEnlace)
      .catch((e) => setError((e as Error).message));
    setOcupado(false);
  };
  const c = datos?.conexion;

  return (
    <section className="adm-caja">
      <div className="adm-titulo">
        <h2>{c ? t.conectado : t.conectar}</h2>
        <button type="button" className="adm-accion" onClick={() => setVuelta((v) => v + 1)}>
          {t.actualizar}
        </button>
      </div>
      <p className="error" role="alert">
        {error}
      </p>
      {!datos && !error && <p role="status">{t.cargando}</p>}
      {c && (
        <>
          <dl className="adm-niveles">
            <div>
              <dt>{t.numero}</dt>
              <dd>
                {c.numero}
                {c.nombre && ` · ${c.nombre}`}
              </dd>
            </div>
            <div>
              <dt>{t.estado}</dt>
              <dd>{estados[c.estado] ?? c.estado}</dd>
            </div>
            <div>
              <dt>{t.envio}</dt>
              <dd>{envios[c.envio] ?? t.sinDato}</dd>
            </div>
            <div>
              <dt>{t.desde}</dt>
              <dd>{fechaHora(c.desde)}</dd>
            </div>
          </dl>
          {c.problemas.length > 0 && (
            <ul>
              {c.problemas.map((p) => (
                <li key={p.texto}>
                  <strong>{p.texto}</strong> {p.solucion}
                </li>
              ))}
            </ul>
          )}
          <p className="adm-ayuda">{t.soporte}</p>
        </>
      )}
      {datos && !c && (
        <>
          <p>{t.texto}</p>
          <ol className="adm-pasos">
            {t.pasos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          {datos.invitacion && !enlace && (
            <p className="adm-ayuda">
              {llenar(datos.invitacion.fallo ? t.fallo : t.pendiente, {
                vence: fechaHora(datos.invitacion.vence),
              })}
            </p>
          )}
          {enlace ? (
            <div role="status" className="adm-enlace-listo">
              <p>{llenar(t.listo, { vence: fechaHora(enlace.vence) })}</p>
              <a
                className="boton boton--verde"
                href={enlace.enlace}
                target="_blank"
                rel="noreferrer"
              >
                {t.abrir}
              </a>
            </div>
          ) : (
            <button
              type="button"
              className="boton boton--azul"
              disabled={ocupado}
              onClick={() => void crear()}
            >
              {t.crear}
            </button>
          )}
        </>
      )}
    </section>
  );
}

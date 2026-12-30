import { useState } from "react";
import { pedir, textos, type Acceso } from "./datos";

const t = textos.accesos;
const esEmpresa = (correo: string) => correo.trim().startsWith("@");

interface Props {
  accesos: Acceso[];
  yo: string;
  alCambiar: (accesos: Acceso[]) => void;
}

export default function Accesos({ accesos, yo, alCambiar }: Props) {
  const [correo, setCorreo] = useState("");
  const [nivel, setNivel] = useState("lector");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const guardar = async (metodo: string, datos: Partial<Acceso>) => {
    setOcupado(true);
    setError("");
    try {
      alCambiar(await pedir<Acceso[]>("accesos", metodo, datos));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  };
  /** Una empresa completa no puede quedar como administradora. */
  const opciones = (de: string) =>
    t.niveles
      .filter((n) => n.id !== "administrador" || !esEmpresa(de))
      .map((n) => (
        <option key={n.id} value={n.id}>
          {n.nombre}
        </option>
      ));

  return (
    <section className="adm-caja">
      <h2>{t.titulo}</h2>
      <p>{t.texto}</p>
      <form
        className="adm-form"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (await guardar("POST", { correo, nivel })) setCorreo("");
        }}
      >
        <label>
          {t.correo}
          <input
            type="email"
            autoComplete="off"
            value={correo}
            onChange={(e) => {
              setCorreo(e.target.value);
              if (esEmpresa(e.target.value) && nivel === "administrador") setNivel("lector");
            }}
          />
        </label>
        <label>
          {t.nivel}
          <select value={nivel} onChange={(e) => setNivel(e.target.value)}>
            {opciones(correo)}
          </select>
        </label>
        <p className="error" role="alert">
          {error}
        </p>
        <button type="submit" className="boton boton--azul" disabled={ocupado}>
          {t.agregar}
        </button>
      </form>
      <dl className="adm-niveles">
        {t.niveles.map((n) => (
          <div key={n.id}>
            <dt>{n.nombre}</dt>
            <dd>{n.detalle}</dd>
          </div>
        ))}
      </dl>
      <ul className="adm-links">
        {accesos.map((a) => (
          <li key={a.correo} className="adm-acceso">
            <strong>
              {a.correo}
              {esEmpresa(a.correo) && <span className="adm-ayuda"> · {t.empresa}</span>}
            </strong>
            {a.correo === yo ? (
              <span className="adm-ayuda">
                {t.niveles.find((n) => n.id === a.nivel)?.nombre} · {t.propio}
              </span>
            ) : (
              <>
                <select
                  aria-label={`${t.nivel}: ${a.correo}`}
                  value={a.nivel}
                  disabled={ocupado}
                  onChange={(e) =>
                    void guardar("PATCH", { correo: a.correo, nivel: e.target.value })
                  }
                >
                  {opciones(a.correo)}
                </select>
                <button
                  type="button"
                  className="adm-accion"
                  aria-label={`${t.quitar}: ${a.correo}`}
                  disabled={ocupado}
                  onClick={() => {
                    if (confirm(t.confirmar.replace("{correo}", a.correo))) {
                      void guardar("DELETE", { correo: a.correo });
                    }
                  }}
                >
                  {t.quitar}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

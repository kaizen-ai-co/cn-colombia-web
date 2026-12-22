import { useState } from "react";
import { fixture, textos } from "./datos";
import Links from "./Links";
import Metricas from "./Metricas";

type Seccion = keyof typeof textos.secciones;
type Vista = "entrada" | "rechazo" | "panel";
const yo = fixture.accesos[0].correo;

function Accesos() {
  const t = textos.accesos;
  const [lista, setLista] = useState(fixture.accesos);
  const [correo, setCorreo] = useState("");
  const [permiso, setPermiso] = useState("ver");
  const [error, setError] = useState("");
  return (
    <section className="adm-caja">
      <h2>{t.titulo}</h2>
      <p>{t.texto}</p>
      <ul className="adm-links">
        {lista.map((a) => (
          <li key={a.correo} className="adm-acceso">
            <strong>{a.correo}</strong>
            <span>{a.permiso === "administrar" ? t.administrar : t.ver}</span>
            {a.correo === yo ? (
              <span className="adm-ayuda">{t.propio}</span>
            ) : (
              <button
                type="button"
                className="adm-accion"
                aria-label={`${t.quitar}: ${a.correo}`}
                onClick={() => setLista(lista.filter((x) => x.correo !== a.correo))}
              >
                {t.quitar}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form
        className="adm-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const c = correo.trim().toLowerCase();
          if (!/^\S+@\S+\.\S+$/.test(c) || lista.some((a) => a.correo === c))
            return setError(t.error);
          setLista([...lista, { correo: c, permiso }]);
          setCorreo("");
          setError("");
        }}
      >
        <label>
          {t.correo}
          <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <label>
          {t.permiso}
          <select value={permiso} onChange={(e) => setPermiso(e.target.value)}>
            <option value="ver">{t.ver}</option>
            <option value="administrar">{t.administrar}</option>
          </select>
        </label>
        <p className="error" role="alert">
          {error}
        </p>
        <button type="submit" className="boton boton--azul">
          {t.agregar}
        </button>
      </form>
    </section>
  );
}

export default function PanelAdmin({ logo }: { logo: string }) {
  const [vista, setVista] = useState<Vista>("entrada");
  const [seccion, setSeccion] = useState<Seccion>("metricas");
  const [links, setLinks] = useState(fixture.links);
  const e = textos.entrada;

  return (
    <>
      <p className="adm-aviso">
        <span className="estado estado--prototipo">{textos.estado}</span> {textos.aviso}
      </p>
      {vista !== "panel" ? (
        <main className="adm-entrada">
          <div className="adm-caja">
            <img src={logo} alt={textos.logoAlt} width="171" height="53" />
            <h1>{vista === "entrada" ? e.titulo : e.sinAccesoTitulo}</h1>
            <p>{vista === "entrada" ? e.texto : e.sinAcceso}</p>
            {vista === "entrada" ? (
              <>
                <button
                  type="button"
                  className="boton boton--azul"
                  onClick={() => setVista("panel")}
                >
                  {e.google}
                </button>
                <button type="button" className="adm-accion" onClick={() => setVista("rechazo")}>
                  {e.rechazo}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="boton boton--azul"
                onClick={() => setVista("entrada")}
              >
                {e.volver}
              </button>
            )}
          </div>
        </main>
      ) : (
        <>
          <header className="adm-cabecera">
            <img src={logo} alt={textos.logoAlt} width="171" height="53" />
            <nav aria-label={textos.titulo}>
              {(Object.keys(textos.secciones) as Seccion[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-current={s === seccion ? "page" : undefined}
                  onClick={() => setSeccion(s)}
                >
                  {textos.secciones[s]}
                </button>
              ))}
            </nav>
            <button type="button" className="adm-accion" onClick={() => setVista("entrada")}>
              {textos.salir}
            </button>
          </header>
          <main className="adm-cuerpo">
            <h1>{textos.secciones[seccion]}</h1>
            {seccion === "metricas" && <Metricas links={links} />}
            {seccion === "links" && <Links links={links} puedeEditar alCambiar={setLinks} />}
            {seccion === "accesos" && <Accesos />}
          </main>
        </>
      )}
    </>
  );
}

import { useState } from "react";
import Accesos from "./Accesos";
import Clientes from "./Clientes";
import { textos, type Acceso, type LinkPauta } from "./datos";
import Links from "./Links";
import Metricas from "./Metricas";

type Seccion = keyof typeof textos.secciones;

interface Props {
  logo: string;
  base: string;
  usuario: Acceso;
  links: LinkPauta[];
  accesos: Acceso[];
}

/** Lo que se muestra según el nivel es comodidad: el permiso lo revisa el servidor en cada petición. */
export default function PanelAdmin({ logo, base, usuario, ...inicial }: Props) {
  const [seccion, setSeccion] = useState<Seccion>("metricas");
  const [links, setLinks] = useState(inicial.links);
  const [accesos, setAccesos] = useState(inicial.accesos);
  const secciones = (Object.keys(textos.secciones) as Seccion[]).filter(
    (s) => s !== "accesos" || usuario.nivel === "administrador",
  );
  const salir = async () => {
    await fetch("/api/auth/salir", { method: "POST" }).catch(() => null);
    location.assign("/admin");
  };

  return (
    <>
      <header className="adm-cabecera">
        <img src={logo} alt={textos.logoAlt} width="171" height="53" />
        <nav aria-label={textos.titulo}>
          {secciones.map((s) => (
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
        <span className="adm-ayuda adm-cuenta">{usuario.correo}</span>
        <button type="button" className="adm-accion" onClick={() => void salir()}>
          {textos.salir}
        </button>
      </header>
      <main className="adm-cuerpo">
        <h1>{textos.secciones[seccion]}</h1>
        {seccion === "metricas" && <Metricas links={links} />}
        {seccion === "links" && (
          <Links
            base={base}
            links={links}
            puedeEditar={usuario.nivel !== "lector"}
            alCambiar={setLinks}
          />
        )}
        {seccion === "clientes" && <Clientes nivel={usuario.nivel} />}
        {seccion === "accesos" && (
          <Accesos accesos={accesos} yo={usuario.correo} alCambiar={setAccesos} />
        )}
      </main>
    </>
  );
}

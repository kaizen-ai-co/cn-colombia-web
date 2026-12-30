import type { Foto } from "@/contenido/esquema";
import { fechaHora, llenar, textos } from "./datos";
import Catalogo from "./editor/Catalogo";
import Paginas from "./editor/Paginas";
import type { EditorWeb } from "./editor/useEditor";

const t = textos.editor;

interface Props {
  editor: EditorWeb;
  seccion: "catalogo" | "paginas";
  fotosBase: Foto[];
  esAdmin: boolean;
}

/** Edita la web: guardar deja un borrador y publicar lo pasa a la web. */
export default function Editor({ editor, seccion, fotosBase, esAdmin }: Props) {
  const { contenido, estado, aviso, cambios, ocupado } = editor;
  if (!contenido || !estado) {
    return aviso ? (
      <section className="adm-caja">
        <p className="error" role="alert">
          {aviso.texto}
        </p>
        <button type="button" className="adm-accion adm-solo" onClick={editor.recargar}>
          {t.reintentar}
        </button>
      </section>
    ) : (
      <p role="status">{t.cargando}</p>
    );
  }
  const b = t.barra;
  const situacion = cambios ? b.sinGuardar : estado.pendiente ? b.pendiente : b.publicado;
  return (
    <>
      <div className="adm-barra" role="region" aria-label={b.titulo}>
        <div className="adm-barra__estado">
          <strong>{situacion}</strong>
          {estado.cambiado && (
            <span className="adm-ayuda">
              {llenar(b.ultimo, { fecha: fechaHora(estado.cambiado) })}
              {estado.por && llenar(b.por, { por: estado.por })}
            </span>
          )}
        </div>
        <div className="adm-acciones">
          <button
            type="button"
            className="adm-accion"
            disabled={!cambios || ocupado !== ""}
            onClick={() => void editor.guardar()}
          >
            {ocupado === "guardar" ? b.guardando : b.guardar}
          </button>
          <a
            className="adm-accion"
            href={seccion === "catalogo" ? "/destinos?borrador=1" : "/?borrador=1"}
            target="_blank"
            rel="noopener"
            aria-label={b.verAyuda}
          >
            {b.ver}
          </a>
          <button
            type="button"
            className="boton boton--verde"
            disabled={(!cambios && !estado.pendiente) || ocupado !== ""}
            onClick={() => void editor.publicar()}
          >
            {ocupado === "publicar" ? b.publicando : b.publicar}
          </button>
        </div>
        <p
          className={aviso?.error ? "error" : "adm-barra__aviso"}
          role={aviso?.error ? "alert" : "status"}
        >
          {aviso?.texto}
        </p>
        {aviso?.codigo === "version" && (
          <button type="button" className="adm-accion adm-solo" onClick={editor.recargar}>
            {b.recargar}
          </button>
        )}
      </div>
      {seccion === "catalogo" ? (
        <Catalogo contenido={contenido} cambiar={editor.cambiar} fotosBase={fotosBase} />
      ) : (
        <Paginas editor={editor} contenido={contenido} fotosBase={fotosBase} esAdmin={esAdmin} />
      )}
    </>
  );
}

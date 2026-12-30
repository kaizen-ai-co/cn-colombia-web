import { useEffect, useId, useRef, useState } from "react";
import type { Foto } from "@/contenido/esquema";
import { ANCHOS, MAX, urlFoto } from "@/contenido/limites";
import { pedir, textos } from "../datos";
import { Campo } from "./Campos";

const t = textos.editor.foto;
const TIPOS = Object.keys(t.tipos) as Foto["tipo"][];

const aBlob = (lienzo: HTMLCanvasElement, tipo: string, calidad: number) =>
  new Promise<Blob | null>((r) => lienzo.toBlob(r, tipo, calidad));
const aBase64 = (blob: Blob) =>
  new Promise<string>((bien, mal) => {
    const lector = new FileReader();
    lector.onload = () => bien(String(lector.result).split(",")[1]);
    lector.onerror = () => mal(lector.error);
    lector.readAsDataURL(blob);
  });

/** Reduce la foto en el navegador, sin recortarla. Safari no guarda WebP: en ese caso va en JPEG. */
async function reducir(archivo: File) {
  const mapa = await createImageBitmap(archivo);
  try {
    const dibujar = (tope: number) => {
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.min(tope, mapa.width);
      lienzo.height = Math.max(1, Math.round((lienzo.width * mapa.height) / mapa.width));
      const g = lienzo.getContext("2d");
      if (!g) throw new Error("lienzo");
      g.imageSmoothingQuality = "high";
      // El papel de la tarjeta es blanco: en JPEG lo transparente saldría negro.
      g.fillStyle = "white";
      g.fillRect(0, 0, lienzo.width, lienzo.height);
      g.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
      return lienzo;
    };
    const lienzos = ANCHOS.map(dibujar);
    const prueba = await aBlob(lienzos[0], "image/webp", 0.82);
    const tipo = prueba?.type === "image/webp" ? "image/webp" : "image/jpeg";
    const partes: Record<string, string> = {};
    for (const [i, lienzo] of lienzos.entries()) {
      let calidad = 0.82;
      let blob = await aBlob(lienzo, tipo, calidad);
      while (blob && blob.size > MAX.foto && calidad > 0.35) {
        calidad -= 0.12;
        blob = await aBlob(lienzo, tipo, calidad);
      }
      if (!blob || blob.size > MAX.foto) throw new Error("tamaño");
      partes[ANCHOS[i]] = await aBase64(blob);
    }
    return { tipo, ancho: lienzos[0].width, alto: lienzos[0].height, partes };
  } finally {
    mapa.close();
  }
}

interface Props {
  foto: Foto | null;
  fotosBase: Foto[];
  alCambiar: (foto: Foto) => void;
  alQuitar?: () => void;
  titulo?: string;
}

export default function SelectorFoto({ foto, fotosBase, alCambiar, alQuitar, titulo }: Props) {
  const id = useId();
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(false);

  // La subida tarda: al terminar usa la versión vigente, no la de cuando empezó.
  const entregar = useRef(alCambiar);
  useEffect(() => {
    entregar.current = alCambiar;
  });

  const subir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setSubiendo(true);
    setError("");
    try {
      const datos = await reducir(archivo).catch(() => {
        throw new Error(t.error);
      });
      const { ref } = await pedir<{ ref: string }>("fotos", "POST", datos);
      entregar.current({ ref, alt: "", tipo: "propia", ancho: datos.ancho, alto: datos.alto });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <fieldset className="adm-foto">
      <legend>{titulo ?? t.titulo}</legend>
      {foto ? (
        <img src={urlFoto(foto.ref)} alt={foto.alt} width={foto.ancho} height={foto.alto} />
      ) : (
        <p className="adm-foto__vacia">{t.sinFoto}</p>
      )}
      <div className="adm-foto__datos">
        <div className="adm-acciones">
          <input
            id={`${id}-archivo`}
            className="adm-archivo"
            type="file"
            accept="image/*"
            disabled={subiendo}
            onChange={(e) => {
              void subir(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <label htmlFor={`${id}-archivo`} className="adm-accion">
            {subiendo ? t.subiendo : t.subir}
          </label>
          <button
            type="button"
            className="adm-accion"
            aria-expanded={abierto}
            aria-controls={`${id}-galeria`}
            onClick={() => setAbierto(!abierto)}
          >
            {t.escoger}
          </button>
          {foto && alQuitar && (
            <button type="button" className="adm-accion" onClick={alQuitar}>
              {t.quitar}
            </button>
          )}
        </div>
        <p className="adm-ayuda">{t.permiso}</p>
        <p className="error" role="alert">
          {error}
        </p>
        <ul className="adm-galeria" id={`${id}-galeria`} hidden={!abierto}>
          {abierto &&
            fotosBase.map((f) => (
              <li key={f.ref}>
                <button
                  type="button"
                  aria-pressed={f.ref === foto?.ref}
                  onClick={() => {
                    alCambiar({ ...f });
                    setAbierto(false);
                  }}
                >
                  <img src={urlFoto(f.ref)} alt={f.alt} loading="lazy" />
                </button>
              </li>
            ))}
        </ul>
        {foto && (
          <>
            <Campo
              etiqueta={t.alt}
              ayuda={t.altAyuda}
              max={MAX.alt}
              valor={foto.alt}
              alCambiar={(alt) => alCambiar({ ...foto, alt })}
            />
            <div className="adm-campo">
              <label htmlFor={`${id}-tipo`}>{t.tipo}</label>
              <select
                id={`${id}-tipo`}
                aria-describedby={`${id}-tipo-ayuda`}
                value={foto.tipo}
                onChange={(e) => alCambiar({ ...foto, tipo: e.target.value as Foto["tipo"] })}
              >
                {TIPOS.map((x) => (
                  <option key={x} value={x}>
                    {t.tipos[x]}
                  </option>
                ))}
              </select>
              <span id={`${id}-tipo-ayuda`} className="adm-ayuda">
                {t.tipoAyuda}
              </span>
            </div>
          </>
        )}
      </div>
    </fieldset>
  );
}

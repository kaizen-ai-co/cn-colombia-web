import { useCallback, useEffect, useRef, useState } from "react";
import type { Contenido } from "@/contenido/esquema";
import { REDES } from "@/contenido/limites";
import { llenar, normalizar, pedir, textos, type EstadoContenido } from "../datos";

const t = textos.editor;
type Falla = Error & { codigo?: string; detalle?: string };
type Aviso = { texto: string; error: boolean; codigo?: string };

/** Un plan nuevo recibe su dirección definitiva al guardar, cuando ya tiene nombre. */
// Con dos guiones no se confunde con un plan que de verdad se llame «Nuevo…».
export const PROVISIONAL = "nuevo--";
export const idProvisional = () => PROVISIONAL + crypto.randomUUID().slice(0, 8);

export const normalizarWhatsapp = (valor: string) => {
  const digitos = valor.replace(/\D/g, "");
  return /^3\d{9}$/.test(digitos) ? `57${digitos}` : digitos;
};
const enlace = (valor: string) => {
  const v = valor.trim();
  return !v || /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`;
};
const conTexto = (lista: string[]) => lista.filter((x) => x.trim());

/** Arregla lo que la persona no tiene por qué cuidar: renglones vacíos, indicativo y direcciones. */
const preparar = (c: Contenido): Contenido => {
  const usados = new Set(c.planes.map((p) => p.id));
  return {
    ...c,
    cinta: conTexto(c.cinta),
    planes: c.planes.map((p) => {
      let id = p.id;
      if (id.startsWith(PROVISIONAL) && p.titulo.trim()) {
        const base = normalizar(p.titulo) || "plan";
        id = base;
        for (let n = 2; usados.has(id); n++) id = `${base}-${n}`;
        usados.add(id);
      }
      return { ...p, id, incluye: conTexto(p.incluye), noIncluye: conTexto(p.noIncluye) };
    }),
    contacto: {
      ...c.contacto,
      whatsapp: normalizarWhatsapp(c.contacto.whatsapp),
      correo: c.contacto.correo.trim(),
      redes: Object.fromEntries(
        REDES.map((r) => [r, enlace(c.contacto.redes[r])]),
      ) as Contenido["contacto"]["redes"],
    },
  };
};

/** «planes.2.dias.0.texto» → «Catálogo, San Andrés, itinerario 1, descripción». */
const explicar = (detalle: string, c: Contenido) => {
  const vacio = (t.revisar.vacio as Record<string, string>)[detalle];
  if (vacio) return vacio;
  const campos: Record<string, string> = t.revisar.campos;
  const partes: string[] = [];
  const claves = detalle.split(".");
  claves.forEach((clave, i) => {
    if (!/^\d+$/.test(clave)) {
      if (campos[clave]) partes.push(campos[clave]);
      return;
    }
    const nombre =
      i === 1 && (claves[0] === "planes" || claves[0] === "servicios")
        ? c[claves[0]][Number(clave)]?.titulo.trim()
        : "";
    if (nombre) partes.push(`«${nombre}»`);
    else if (partes.length) partes.push(`${partes.pop()} ${Number(clave) + 1}`);
  });
  return partes.length
    ? llenar(t.revisar.mensaje, { campo: partes.join(", ") })
    : textos.errores.datos;
};

/** Guarda el borrador en memoria mientras la persona pasa por las secciones del panel. */
export function useEditor(activo: boolean) {
  const [estado, setEstado] = useState<EstadoContenido | null>(null);
  const [contenido, setContenido] = useState<Contenido | null>(null);
  const [cambios, setCambios] = useState(false);
  const [ocupado, setOcupado] = useState<"" | "guardar" | "publicar" | "cargar">("");
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const actual = useRef<Contenido | null>(null);
  const pedido = useRef(false);

  const poner = (c: Contenido) => {
    actual.current = c;
    setContenido(c);
  };
  const fallar = (e: unknown, enviado?: Contenido) => {
    const { message, codigo, detalle } = e as Falla;
    const texto = codigo === "datos" && enviado ? explicar(detalle ?? "", enviado) : message;
    setAviso({ texto, error: true, codigo });
  };

  const cargar = useCallback(async () => {
    setOcupado("cargar");
    setAviso(null);
    try {
      const e = await pedir<EstadoContenido>("contenido");
      setEstado(e);
      poner(e.borrador);
      setCambios(false);
    } catch (e) {
      fallar(e);
    } finally {
      setOcupado("");
    }
  }, []);

  useEffect(() => {
    if (!activo || pedido.current) return;
    pedido.current = true;
    void cargar();
  }, [activo, cargar]);

  useEffect(() => {
    if (!cambios) return;
    const frenar = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", frenar);
    return () => removeEventListener("beforeunload", frenar);
  }, [cambios]);

  /** Recibe una copia para modificarla. Usa siempre lo último, aunque una foto termine tarde. */
  const cambiar = (tarea: (c: Contenido) => void) => {
    if (!actual.current) return;
    const copia = structuredClone(actual.current);
    tarea(copia);
    poner(copia);
    setCambios(true);
    setAviso(null);
  };

  const enviar = async () => {
    const antes = actual.current;
    if (!antes || !estado) return null;
    const enviado = preparar(antes);
    try {
      const e = await pedir<EstadoContenido>("contenido", "PUT", {
        contenido: enviado,
        version: estado.version,
      });
      setEstado(e);
      // Si siguió escribiendo mientras se guardaba, lo nuevo se conserva como cambio pendiente.
      if (actual.current === antes) {
        poner(e.borrador);
        setCambios(false);
      }
      return e;
    } catch (e) {
      fallar(e, enviado);
      return null;
    }
  };

  const guardar = async () => {
    setOcupado("guardar");
    setAviso(null);
    if (await enviar()) setAviso({ texto: t.barra.guardado, error: false });
    setOcupado("");
  };

  const publicar = async () => {
    if (!estado || !confirm(t.barra.confirmar)) return;
    setOcupado("publicar");
    setAviso(null);
    const base = cambios ? await enviar() : estado;
    if (base) {
      try {
        setEstado(await pedir<EstadoContenido>("publicar", "POST", { version: base.version }));
        setAviso({ texto: t.barra.listo, error: false });
      } catch (e) {
        fallar(e);
      }
    }
    setOcupado("");
  };

  const restaurar = async (id: number) => {
    setOcupado("cargar");
    setAviso(null);
    try {
      const e = await pedir<EstadoContenido>("restaurar", "POST", {
        id,
        version: estado?.version,
      });
      setEstado(e);
      poner(e.borrador);
      setCambios(false);
      setAviso({ texto: t.paginas.publicaciones.listo, error: false });
    } catch (e) {
      fallar(e);
    }
    setOcupado("");
  };

  const recargar = () => {
    if (!cambios || confirm(t.barra.confirmarRecargar)) void cargar();
  };

  const soltar = () => setCambios(false);

  return {
    soltar,
    estado,
    contenido,
    cambios,
    ocupado,
    aviso,
    cambiar,
    guardar,
    publicar,
    restaurar,
    recargar,
  };
}
export type EditorWeb = ReturnType<typeof useEditor>;

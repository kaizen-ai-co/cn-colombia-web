import { useEffect, useRef, useState } from "react";
import type { Contenido, Foto, Plan } from "@/contenido/esquema";
import { MAX, urlFoto } from "@/contenido/limites";
import { llenar, numero, textos } from "../datos";
import { Campo, Casilla } from "./Campos";
import SelectorFoto from "./SelectorFoto";
import { idProvisional, type EditorWeb } from "./useEditor";

const t = textos.editor.catalogo;
const MONEDAS = Object.keys(t.monedas) as Plan["precio"]["moneda"][];

const planNuevo = (): Plan => ({
  id: idProvisional(),
  visible: true,
  destacado: false,
  ejemplo: false,
  lugar: "",
  titulo: "",
  texto: "",
  duracion: "",
  precio: { monto: null, moneda: "COP", desde: false },
  foto: null,
  dias: [],
  incluye: [],
  noIncluye: [],
  condiciones: "",
});

const precioCorto = ({ monto, moneda, desde }: Plan["precio"]) =>
  monto ? `${desde ? `${t.desdeCorto} ` : ""}${moneda} ${numero(monto)}` : t.sinPrecio;

interface Props {
  contenido: Contenido;
  cambiar: EditorWeb["cambiar"];
  fotosBase: Foto[];
}

export default function Catalogo({ contenido, cambiar, fotosBase }: Props) {
  const { planes } = contenido;
  // Por posición: el id de un plan nuevo cambia al guardarlo.
  const [abierto, setAbierto] = useState<number | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const primera = useRef(true);
  const plan = abierto === null ? undefined : planes[abierto];

  // Al entrar o salir de un plan, el foco y la vista van al título de la pantalla nueva.
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    titulo.current?.focus();
  }, [abierto]);

  if (plan && abierto !== null) {
    return (
      <FormularioPlan
        key={abierto}
        plan={plan}
        titulo={titulo}
        fotosBase={fotosBase}
        cerrar={() => setAbierto(null)}
        // Se busca por id: una foto puede terminar de subir después de mover la lista.
        cambiar={(tarea) =>
          cambiar((c) => {
            const p =
              c.planes.find((x) => x.id === plan.id) ??
              // Un plan nuevo cambia de id si se guarda mientras sube la foto.
              c.planes.slice(abierto, abierto + 1).find((x) => x.titulo === plan.titulo);
            if (p) tarea(p);
          })
        }
      />
    );
  }

  const lleno = planes.length >= MAX.planes;
  const mover = (i: number, paso: number) =>
    cambiar((c) => c.planes.splice(i + paso, 0, ...c.planes.splice(i, 1)));

  return (
    <section className="adm-caja">
      <h2 ref={titulo} tabIndex={-1}>
        {t.titulo}
      </h2>
      <p className="adm-ayuda">{lleno ? llenar(t.tope, { max: MAX.planes }) : t.ayuda}</p>
      <button
        type="button"
        className="boton boton--azul adm-solo"
        disabled={lleno}
        onClick={() => {
          cambiar((c) => c.planes.push(planNuevo()));
          setAbierto(planes.length);
        }}
      >
        {t.agregar}
      </button>
      <ul className="adm-links">
        {planes.map((p, i) => {
          const nombre = p.titulo.trim() || t.nuevo;
          const marcas = [
            !p.visible && t.oculto,
            p.destacado && t.enPortada,
            p.ejemplo && t.deEjemplo,
          ].filter((x) => x !== false);
          return (
            <li key={p.id} className={p.visible ? undefined : "adm-archivado"}>
              <div className="adm-plan">
                {p.foto ? (
                  <img src={urlFoto(p.foto.ref)} alt="" loading="lazy" />
                ) : (
                  <span className="adm-plan__vacia" />
                )}
                <div>
                  <strong>{nombre}</strong>
                  <span className="adm-ayuda">
                    {[p.lugar, precioCorto(p.precio)].filter(Boolean).join(" · ")}
                  </span>
                  {marcas.length > 0 && <span className="adm-ayuda">{marcas.join(" · ")}</span>}
                </div>
              </div>
              <div className="adm-acciones">
                <button
                  type="button"
                  className="adm-accion"
                  aria-label={`${t.editar}: ${nombre}`}
                  onClick={() => setAbierto(i)}
                >
                  {t.editar}
                </button>
                <button
                  type="button"
                  className="adm-accion"
                  aria-label={`${t.subir}: ${nombre}`}
                  disabled={i === 0}
                  onClick={() => mover(i, -1)}
                >
                  {t.subir}
                </button>
                <button
                  type="button"
                  className="adm-accion"
                  aria-label={`${t.bajar}: ${nombre}`}
                  disabled={i === planes.length - 1}
                  onClick={() => mover(i, 1)}
                >
                  {t.bajar}
                </button>
                <button
                  type="button"
                  className="adm-accion"
                  aria-label={`${t.duplicar}: ${nombre}`}
                  disabled={lleno}
                  onClick={() => {
                    // La copia nace oculta para no publicar dos planes iguales por descuido.
                    cambiar((c) =>
                      c.planes.splice(i + 1, 0, {
                        ...structuredClone(c.planes[i]),
                        id: idProvisional(),
                        titulo: `${p.titulo.slice(0, MAX.corto - t.copia.length - 3)} (${t.copia})`,
                        visible: false,
                      }),
                    );
                    setAbierto(i + 1);
                  }}
                >
                  {t.duplicar}
                </button>
                <button
                  type="button"
                  className="adm-accion"
                  aria-label={`${t.eliminar}: ${nombre}`}
                  onClick={() => {
                    if (confirm(llenar(t.confirmar, { plan: nombre }))) {
                      cambiar((c) => c.planes.splice(i, 1));
                      titulo.current?.focus();
                    }
                  }}
                >
                  {t.eliminar}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface PropsPlan {
  plan: Plan;
  titulo: React.RefObject<HTMLHeadingElement | null>;
  fotosBase: Foto[];
  cambiar: (tarea: (p: Plan) => void) => void;
  cerrar: () => void;
}

function FormularioPlan({ plan, titulo, fotosBase, cambiar, cerrar }: PropsPlan) {
  const renglones = (campo: "incluye" | "noIncluye", etiqueta: string) => (
    <Campo
      etiqueta={etiqueta}
      ayuda={llenar(t.porRenglon, { max: MAX.lista })}
      renglones={5}
      valor={plan[campo].join("\n")}
      alCambiar={(v) => cambiar((p) => void (p[campo] = v ? v.split("\n") : []))}
    />
  );
  return (
    <section className="adm-caja">
      <button type="button" className="adm-accion adm-solo" onClick={cerrar}>
        {t.volver}
      </button>
      <h2 ref={titulo} tabIndex={-1}>
        {plan.titulo.trim() || t.nuevo}
      </h2>
      <div className="adm-casillas">
        <Casilla
          etiqueta={t.visible}
          valor={plan.visible}
          alCambiar={(v) => cambiar((p) => void (p.visible = v))}
        />
        <Casilla
          etiqueta={t.destacado}
          valor={plan.destacado}
          alCambiar={(v) => cambiar((p) => void (p.destacado = v))}
        />
        <Casilla
          etiqueta={t.ejemplo}
          valor={plan.ejemplo}
          alCambiar={(v) => cambiar((p) => void (p.ejemplo = v))}
        />
      </div>
      <div className="adm-form adm-form--arriba">
        <Campo
          etiqueta={t.nombre}
          max={MAX.corto}
          valor={plan.titulo}
          alCambiar={(v) => cambiar((p) => void (p.titulo = v))}
        />
        <Campo
          etiqueta={t.lugar}
          max={MAX.corto}
          valor={plan.lugar}
          alCambiar={(v) => cambiar((p) => void (p.lugar = v))}
        />
        <Campo
          etiqueta={t.texto}
          max={MAX.parrafo}
          renglones={3}
          valor={plan.texto}
          alCambiar={(v) => cambiar((p) => void (p.texto = v))}
        />
        <Campo
          etiqueta={t.monto}
          ayuda={t.montoAyuda}
          numerico
          ejemplo={t.sinPrecio}
          valor={plan.precio.monto ? numero(plan.precio.monto) : ""}
          alCambiar={(v) =>
            cambiar((p) => void (p.precio.monto = Number(v.replace(/\D/g, "").slice(0, 9)) || null))
          }
        />
        <div className="adm-campo">
          <label htmlFor="plan-moneda">{t.moneda}</label>
          <select
            id="plan-moneda"
            value={plan.precio.moneda}
            onChange={(e) =>
              cambiar((p) => void (p.precio.moneda = e.target.value as Plan["precio"]["moneda"]))
            }
          >
            {MONEDAS.map((m) => (
              <option key={m} value={m}>
                {t.monedas[m]}
              </option>
            ))}
          </select>
          <Casilla
            etiqueta={t.desde}
            valor={plan.precio.desde}
            alCambiar={(v) => cambiar((p) => void (p.precio.desde = v))}
          />
        </div>
        <Campo
          etiqueta={t.duracion}
          max={MAX.corto}
          ejemplo={t.duracionEjemplo}
          valor={plan.duracion}
          alCambiar={(v) => cambiar((p) => void (p.duracion = v))}
        />
      </div>
      <SelectorFoto
        foto={plan.foto}
        fotosBase={fotosBase}
        alCambiar={(foto) => cambiar((p) => void (p.foto = foto))}
        alQuitar={() => cambiar((p) => void (p.foto = null))}
      />
      <h3>{t.itinerario}</h3>
      {plan.dias.length > 0 && (
        <ol className="adm-dias">
          {plan.dias.map((d, i) => (
            <li key={i}>
              <Campo
                etiqueta={t.dia}
                max={MAX.corto}
                valor={d.dia}
                alCambiar={(v) => cambiar((p) => void (p.dias[i].dia = v))}
              />
              <Campo
                etiqueta={t.diaTexto}
                max={MAX.parrafo}
                renglones={2}
                valor={d.texto}
                alCambiar={(v) => cambiar((p) => void (p.dias[i].texto = v))}
              />
              <button
                type="button"
                className="adm-accion"
                aria-label={`${t.quitarDia}: ${d.dia}`}
                onClick={() => cambiar((p) => void p.dias.splice(i, 1))}
              >
                {t.quitarDia}
              </button>
            </li>
          ))}
        </ol>
      )}
      <button
        type="button"
        className="adm-accion adm-solo"
        disabled={plan.dias.length >= MAX.dias}
        onClick={() =>
          cambiar(
            (p) =>
              void p.dias.push({ dia: llenar(t.diaNuevo, { n: p.dias.length + 1 }), texto: "" }),
          )
        }
      >
        {t.agregarDia}
      </button>
      <div className="adm-dos adm-dos--pareja">
        {renglones("incluye", t.incluye)}
        {renglones("noIncluye", t.noIncluye)}
      </div>
      <Campo
        etiqueta={t.condiciones}
        max={MAX.largo}
        renglones={4}
        valor={plan.condiciones}
        alCambiar={(v) => cambiar((p) => void (p.condiciones = v))}
      />
      <button type="button" className="adm-accion adm-solo" onClick={cerrar}>
        {t.volver}
      </button>
    </section>
  );
}

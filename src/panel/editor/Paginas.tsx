import { useState } from "react";
import type { Contenido, Foto } from "@/contenido/esquema";
import { LEGALES, MAX, REDES } from "@/contenido/limites";
import { fechaHora, llenar, textos } from "../datos";
import { Campo, Casilla } from "./Campos";
import SelectorFoto from "./SelectorFoto";
import { normalizarWhatsapp, type EditorWeb } from "./useEditor";

const t = textos.editor.paginas;
type Parte = keyof typeof t.partes;
const SOLO_ADMIN: Parte[] = ["contacto", "legales"];

interface Props {
  editor: EditorWeb;
  contenido: Contenido;
  fotosBase: Foto[];
  esAdmin: boolean;
}

export default function Paginas({ editor, contenido: c, fotosBase, esAdmin }: Props) {
  const [parte, setParte] = useState<Parte>("portada");
  const { cambiar } = editor;
  const partes = (Object.keys(t.partes) as Parte[]).filter(
    (p) => esAdmin || !SOLO_ADMIN.includes(p),
  );
  // Cada foto de cliente sale una sola vez.
  const libres = fotosBase.filter((f) => !c.clientes.some((k) => k.foto.ref === f.ref));

  return (
    <>
      <nav className="adm-partes" aria-label={t.menu}>
        {partes.map((p) => (
          <button
            key={p}
            type="button"
            className="adm-accion"
            aria-current={p === parte ? "page" : undefined}
            onClick={() => setParte(p)}
          >
            {t.partes[p]}
          </button>
        ))}
      </nav>
      <section className="adm-caja">
        <h2>{t.partes[parte]}</h2>

        {parte === "portada" && (
          <>
            <Campo
              etiqueta={t.portada.titulo}
              max={MAX.corto}
              valor={c.portada.titulo}
              alCambiar={(v) => cambiar((x) => void (x.portada.titulo = v))}
            />
            <Campo
              etiqueta={t.portada.texto}
              max={MAX.parrafo}
              renglones={3}
              valor={c.portada.texto}
              alCambiar={(v) => cambiar((x) => void (x.portada.texto = v))}
            />
            <SelectorFoto
              foto={c.portada.foto}
              fotosBase={fotosBase}
              alCambiar={(foto) => cambiar((x) => void (x.portada.foto = foto))}
            />
            <Campo
              etiqueta={t.portada.pie}
              max={MAX.corto}
              valor={c.portada.pie}
              alCambiar={(v) => cambiar((x) => void (x.portada.pie = v))}
            />
            <Campo
              etiqueta={t.portada.cinta}
              ayuda={llenar(t.portada.cintaAyuda, { max: MAX.cinta })}
              renglones={8}
              valor={c.cinta.join("\n")}
              alCambiar={(v) => cambiar((x) => void (x.cinta = v.split("\n")))}
            />
          </>
        )}

        {parte === "servicios" && (
          <ul className="adm-links">
            {c.servicios.map((s, i) => (
              <li key={s.id}>
                <h3>{s.titulo}</h3>
                <Casilla
                  etiqueta={t.servicios.visible}
                  valor={s.visible}
                  alCambiar={(v) => cambiar((x) => void (x.servicios[i].visible = v))}
                />
                <Campo
                  etiqueta={t.servicios.nombre}
                  max={MAX.corto}
                  valor={s.titulo}
                  alCambiar={(v) => cambiar((x) => void (x.servicios[i].titulo = v))}
                />
                <Campo
                  etiqueta={t.servicios.texto}
                  max={MAX.parrafo}
                  renglones={2}
                  valor={s.texto}
                  alCambiar={(v) => cambiar((x) => void (x.servicios[i].texto = v))}
                />
                <SelectorFoto
                  foto={s.foto}
                  fotosBase={fotosBase}
                  alCambiar={(foto) => cambiar((x) => void (x.servicios[i].foto = foto))}
                />
              </li>
            ))}
          </ul>
        )}

        {parte === "fotos" && (
          <>
            <p className="adm-ayuda">{t.fotos.ayuda}</p>
            {c.clientes.map(({ foto }, i) => (
              <SelectorFoto
                key={foto.ref}
                titulo={llenar(t.fotos.foto, { n: i + 1 })}
                foto={foto}
                fotosBase={libres}
                // Por referencia: la lista puede cambiar mientras sube la foto.
                alCambiar={(nueva) =>
                  cambiar((x) => {
                    const item = x.clientes.find((k) => k.foto.ref === foto.ref);
                    if (item) item.foto = nueva;
                  })
                }
                alQuitar={() =>
                  cambiar((x) => {
                    x.clientes = x.clientes.filter((k) => k.foto.ref !== foto.ref);
                  })
                }
              />
            ))}
            {c.clientes.length < MAX.clientes ? (
              <SelectorFoto
                titulo={t.fotos.agregar}
                foto={null}
                fotosBase={libres}
                alCambiar={(foto) => cambiar((x) => void x.clientes.push({ foto }))}
              />
            ) : (
              <p className="adm-ayuda">{llenar(t.fotos.tope, { max: MAX.clientes })}</p>
            )}
          </>
        )}

        {parte === "contacto" && (
          <>
            <div className="adm-form adm-form--arriba">
              <Campo
                etiqueta={t.contacto.whatsapp}
                ayuda={t.contacto.whatsappAyuda}
                tipo="tel"
                valor={c.contacto.whatsapp}
                alCambiar={(v) => cambiar((x) => void (x.contacto.whatsapp = v))}
                alSalir={() => {
                  const limpio = normalizarWhatsapp(c.contacto.whatsapp);
                  if (limpio !== c.contacto.whatsapp)
                    cambiar((x) => void (x.contacto.whatsapp = limpio));
                }}
              />
              <Campo
                etiqueta={t.contacto.correo}
                tipo="email"
                valor={c.contacto.correo}
                alCambiar={(v) => cambiar((x) => void (x.contacto.correo = v))}
              />
            </div>
            <Campo
              etiqueta={t.contacto.horario}
              ayuda={t.contacto.horarioAyuda}
              max={MAX.frase}
              valor={c.contacto.horario}
              alCambiar={(v) => cambiar((x) => void (x.contacto.horario = v))}
            />
            <h3>{t.contacto.redes}</h3>
            <p className="adm-ayuda">{t.contacto.redesAyuda}</p>
            <div className="adm-form adm-form--arriba">
              {REDES.map((r) => (
                <Campo
                  key={r}
                  etiqueta={t.contacto.red[r]}
                  tipo="url"
                  max={MAX.frase}
                  valor={c.contacto.redes[r]}
                  alCambiar={(v) => cambiar((x) => void (x.contacto.redes[r] = v))}
                />
              ))}
            </div>
          </>
        )}

        {parte === "legales" && (
          <>
            <p className="adm-ayuda">{t.legales.ayuda}</p>
            {LEGALES.map((l) => (
              <Campo
                key={l}
                etiqueta={t.legales.nombres[l]}
                max={MAX.legal}
                renglones={8}
                valor={c.legales[l]}
                alCambiar={(v) => cambiar((x) => void (x.legales[l] = v))}
              />
            ))}
          </>
        )}

        {parte === "publicaciones" && <Publicaciones editor={editor} />}
      </section>
    </>
  );
}

function Publicaciones({ editor }: { editor: EditorWeb }) {
  const k = t.publicaciones;
  const lista = editor.estado?.publicaciones ?? [];
  if (!lista.length) return <p>{k.ninguna}</p>;
  return (
    <>
      <p className="adm-ayuda">{k.ayuda}</p>
      <ul className="adm-links">
        {lista.map((p, i) => {
          const fecha = fechaHora(p.creado);
          return (
            <li key={p.id} className="adm-acceso">
              <strong>{fecha}</strong>
              <span className="adm-ayuda">
                {p.por}
                {i === 0 && ` · ${k.actual}`}
              </span>
              <button
                type="button"
                className="adm-accion"
                aria-label={`${k.restaurar}: ${fecha}`}
                disabled={editor.ocupado !== ""}
                onClick={() => {
                  if (confirm(llenar(k.confirmar, { fecha }))) void editor.restaurar(p.id);
                }}
              >
                {k.restaurar}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

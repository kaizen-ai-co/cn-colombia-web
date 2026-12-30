import { useCallback, useEffect, useState } from "react";
import {
  ESTADOS_CRM,
  fechaCorta,
  pedir,
  textos,
  type Cliente,
  type Contacto,
  type PaginaClientes,
} from "./datos";

const t = textos.clientes;
const estados: Record<string, string> = t.estados;
const canales: Record<string, string> = t.canales;

function Ficha({ inicial, nivel }: { inicial: Cliente; nivel: string }) {
  const [c, setC] = useState(inicial);
  const [contacto, setContacto] = useState<Contacto | null>(null);
  const [nota, setNota] = useState("");
  const [siguiente, setSiguiente] = useState(inicial.siguiente);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const edita = nivel !== "lector";
  const administra = nivel === "administrador";
  const nombre = contacto?.nombre || c.nombre;

  const hacer = async (tarea: () => Promise<void>) => {
    setOcupado(true);
    setError("");
    await tarea().catch((e) => setError((e as Error).message));
    setOcupado(false);
  };
  const cambiar = (cambio: { estado: string } | { siguiente: string }) =>
    hacer(async () => {
      const r = await pedir<{ version: number }>("crm/clientes", "PATCH", {
        id: c.id,
        version: c.version,
        ...cambio,
      });
      setC({ ...c, ...cambio, version: r.version });
    });

  return (
    <li>
      <div className="adm-cliente">
        <div>
          <strong>{nombre}</strong>
          <span className="adm-ayuda">
            {canales[c.canal] ?? c.canal} · {fechaCorta(c.fecha)}
            {c.destino && ` · ${c.destino}`}
          </span>
        </div>
        {edita ? (
          <select
            aria-label={`${t.estado}: ${nombre}`}
            value={c.estado}
            disabled={ocupado}
            onChange={(e) => void cambiar({ estado: e.target.value })}
          >
            {!ESTADOS_CRM.includes(c.estado) && <option value={c.estado}>{c.estado}</option>}
            {ESTADOS_CRM.map((e) => (
              <option key={e} value={e}>
                {estados[e]}
              </option>
            ))}
          </select>
        ) : (
          <span>{estados[c.estado] ?? c.estado}</span>
        )}
      </div>
      <dl>
        <dt>{t.telefono}</dt>
        <dd>
          <span>{contacto?.telefono ?? c.telefono}</span>
          {administra && !contacto && (
            <button
              type="button"
              className="adm-accion"
              aria-label={`${t.ver}: ${nombre}`}
              disabled={ocupado}
              onClick={() =>
                void hacer(async () =>
                  setContacto(await pedir<Contacto>("crm/contacto", "POST", { id: c.id })),
                )
              }
            >
              {t.ver}
            </button>
          )}
        </dd>
        {contacto && !contacto.contactable && <dd className="error">{t.noContactar}</dd>}
        {!administra && c.siguiente && (
          <>
            <dt>{t.siguiente}</dt>
            <dd>{c.siguiente}</dd>
          </>
        )}
      </dl>
      {administra && (
        <form
          className="adm-linea-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (siguiente.trim()) void cambiar({ siguiente: siguiente.trim() });
          }}
        >
          <label>
            {t.siguiente}
            <input
              value={siguiente}
              maxLength={1000}
              onChange={(e) => setSiguiente(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="adm-accion"
            aria-label={`${t.guardar}: ${t.siguiente}, ${nombre}`}
            disabled={ocupado || !siguiente.trim() || siguiente.trim() === c.siguiente}
          >
            {t.guardar}
          </button>
        </form>
      )}
      {(c.notas.length > 0 || edita) && (
        <details>
          <summary>
            {t.notas} ({c.notas.length})
          </summary>
          <ul className="adm-notas">
            {c.notas.map((n) => (
              <li key={n.id}>
                <span className="adm-ayuda">{fechaCorta(n.fecha)}</span> {n.texto}
              </li>
            ))}
          </ul>
          {edita && (
            <form
              className="adm-linea-form"
              onSubmit={(e) => {
                e.preventDefault();
                const texto = nota.trim();
                if (!texto) return;
                void hacer(async () => {
                  const r = await pedir<{ version: number }>("crm/notas", "POST", {
                    id: c.id,
                    version: c.version,
                    texto,
                  });
                  const fecha = new Date().toLocaleDateString("en-CA", {
                    timeZone: "America/Bogota",
                  });
                  setC({
                    ...c,
                    version: r.version,
                    notas: [...c.notas, { id: `v${r.version}`, texto, fecha }],
                  });
                  setNota("");
                });
              }}
            >
              <label>
                {t.nota}
                <input value={nota} maxLength={1000} onChange={(e) => setNota(e.target.value)} />
              </label>
              <button
                type="submit"
                className="adm-accion"
                aria-label={`${t.agregar}: ${nombre}`}
                disabled={ocupado || !nota.trim()}
              >
                {t.agregar}
              </button>
            </form>
          )}
        </details>
      )}
      <p className="error" role="alert">
        {error}
      </p>
    </li>
  );
}

/** Clientes del CRM de Kaizen. Lo que se muestra según el nivel es comodidad: decide el servidor. */
export default function Clientes({ nivel }: { nivel: string }) {
  const [estado, setEstado] = useState("");
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState("");
  const [apagado, setApagado] = useState(false);
  const [vuelta, setVuelta] = useState(0);

  const traer = useCallback(
    (despues: string) =>
      pedir<PaginaClientes>(`crm/clientes?${new URLSearchParams({ estado, despues })}`),
    [estado],
  );
  useEffect(() => {
    let vigente = true;
    traer("0")
      .then((p) => {
        if (!vigente) return;
        setClientes(p.clientes);
        setHayMas(p.hayMas);
        setError("");
      })
      .catch((e: Error & { codigo?: string }) => {
        if (!vigente) return;
        setError(e.message);
        setApagado(e.codigo === "crm-apagado");
      });
    return () => {
      vigente = false;
    };
  }, [traer, vuelta]);

  const recargar = () => {
    setClientes(null);
    setError("");
    setVuelta((v) => v + 1);
  };

  // Sin CRM no hay nada que filtrar: solo se explica por qué la sección está vacía.
  if (apagado) {
    return (
      <section className="adm-caja">
        <p role="status">{error}</p>
      </section>
    );
  }

  return (
    <section className="adm-caja">
      <div className="adm-filtros">
        <label>
          {t.estado}
          <select
            value={estado}
            onChange={(e) => {
              setClientes(null);
              setEstado(e.target.value);
            }}
          >
            <option value="">{t.todos}</option>
            {ESTADOS_CRM.map((e) => (
              <option key={e} value={e}>
                {estados[e]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="adm-accion" onClick={recargar}>
          {t.actualizar}
        </button>
        <a className="adm-enlace" href={t.consola.url} target="_blank" rel="noreferrer">
          {t.consola.texto}
        </a>
      </div>
      <p className="error" role="alert">
        {error}
      </p>
      {!clientes && !error && <p role="status">{t.cargando}</p>}
      {clientes?.length === 0 && <p>{t.ninguno}</p>}
      <ul className="adm-links">
        {clientes?.map((c) => (
          <Ficha key={`${vuelta}-${c.id}`} inicial={c} nivel={nivel} />
        ))}
      </ul>
      {clientes && hayMas && (
        <button
          type="button"
          className="adm-accion"
          onClick={() =>
            void traer(clientes[clientes.length - 1].id)
              .then((p) => {
                setClientes([...clientes, ...p.clientes]);
                setHayMas(p.hayMas);
                setError("");
              })
              .catch((e) => setError((e as Error).message))
          }
        >
          {t.mas}
        </button>
      )}
    </section>
  );
}

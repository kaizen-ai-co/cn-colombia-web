import { useId } from "react";

interface Props {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  max?: number;
  ayuda?: string;
  ejemplo?: string;
  tipo?: "text" | "email" | "tel" | "url";
  numerico?: boolean;
  renglones?: number;
  alSalir?: () => void;
}

/** Campo de texto con etiqueta visible. Con `renglones` es un cuadro de varias líneas. */
export function Campo({
  etiqueta,
  valor,
  alCambiar,
  max,
  ayuda,
  ejemplo,
  tipo = "text",
  numerico,
  renglones,
  alSalir,
}: Props) {
  const id = useId();
  const comunes = {
    id,
    value: valor,
    maxLength: max,
    placeholder: ejemplo,
    "aria-describedby": ayuda ? `${id}-ayuda` : undefined,
    onChange: (e: { target: { value: string } }) => alCambiar(e.target.value),
    onBlur: alSalir,
  };
  return (
    <div className={renglones ? "adm-campo adm-campo--ancho" : "adm-campo"}>
      <label htmlFor={id}>{etiqueta}</label>
      {renglones ? (
        <textarea {...comunes} rows={renglones} />
      ) : (
        <input
          {...comunes}
          type={tipo}
          inputMode={numerico ? "numeric" : undefined}
          autoComplete="off"
        />
      )}
      {ayuda && (
        <span id={`${id}-ayuda`} className="adm-ayuda">
          {ayuda}
        </span>
      )}
    </div>
  );
}

export function Casilla({
  etiqueta,
  valor,
  alCambiar,
}: {
  etiqueta: string;
  valor: boolean;
  alCambiar: (valor: boolean) => void;
}) {
  return (
    <label className="adm-casilla">
      <input type="checkbox" checked={valor} onChange={(e) => alCambiar(e.target.checked)} />
      <span>{etiqueta}</span>
    </label>
  );
}

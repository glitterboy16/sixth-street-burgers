"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Texto } from "@/data/carta";

/** Ventana modal sobre <dialog> nativo: foco atrapado, Esc cierra y el fondo no se puede tocar. */
export function Modal({
  titulo,
  onClose,
  children,
  pie,
}: {
  titulo: string;
  onClose: () => void;
  children: ReactNode;
  pie?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    document.documentElement.classList.add("adm-sin-scroll");
    return () => {
      d?.close();
      document.documentElement.classList.remove("adm-sin-scroll");
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="adm-modal"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="adm-modal__head">
        <h2 id={id}>{titulo}</h2>
        <button type="button" className="adm-icono" onClick={onClose} aria-label="Cerrar">
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="adm-modal__body">{children}</div>
      {pie && <div className="adm-modal__pie">{pie}</div>}
    </dialog>
  );
}

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="adm-campo">
      <span className="adm-campo__etq">{etiqueta}</span>
      {children}
      {ayuda && <span className="adm-campo__ayuda">{ayuda}</span>}
    </label>
  );
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "ok"; children: ReactNode }) {
  if (!children) return null;
  return (
    <p className={`adm-aviso adm-aviso--${tipo}`} role={tipo === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

/** Botón de borrar que pide confirmación con un segundo toque. */
export function BotonBorrar({ onConfirm, texto = "Borrar", pregunta = "¿Seguro? Pulsa otra vez", disabled }: {
  onConfirm: () => void;
  texto?: string;
  pregunta?: string;
  disabled?: boolean;
}) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = setTimeout(() => setArmado(false), 4000);
    return () => clearTimeout(t);
  }, [armado]);
  return (
    <button
      type="button"
      className={`btn btn--sm adm-borrar${armado ? " is-armado" : ""}`}
      disabled={disabled}
      onClick={() => (armado ? onConfirm() : setArmado(true))}
    >
      {armado ? pregunta : texto}
    </button>
  );
}

const OTROS = [
  ["en", "Inglés"],
  ["de", "Alemán"],
  ["fr", "Francés"],
  ["it", "Italiano"],
] as const;

const limpio = (t: Texto | null): Texto | null => {
  if (!t || !t.es.trim()) return null;
  const out: Texto = { es: t.es.trim() };
  for (const [l] of OTROS) if (t[l]?.trim()) out[l] = t[l]!.trim();
  return out;
};

/**
 * Texto en los 5 idiomas: español arriba y las traducciones plegadas. Si se cambia el español y no se tocan las
 * traducciones, ofrece quitarlas (marcado por defecto) para que la web no enseñe un texto viejo en otro idioma.
 * onChange recibe el valor final ya limpio (null si el español queda vacío).
 */
export function TextoCampos({
  etiqueta,
  inicial,
  onChange,
  multilinea,
  opcional,
}: {
  etiqueta: string;
  inicial: Texto | null;
  onChange: (t: Texto | null) => void;
  multilinea?: boolean;
  opcional?: boolean;
}) {
  const [valor, setValor] = useState<Texto>(inicial ?? { es: "" });
  const [quitar, setQuitar] = useState(true);
  const habia = OTROS.filter(([l]) => inicial?.[l]?.trim());
  const esCambiado = (inicial?.es ?? "").trim() !== valor.es.trim();
  const tradIguales = OTROS.every(([l]) => (inicial?.[l] ?? "").trim() === (valor[l] ?? "").trim());
  const ofrecer = esCambiado && tradIguales && habia.length > 0 && valor.es.trim() !== "";

  const emitir = (v: Texto, q: boolean) => {
    const cambiado = (inicial?.es ?? "").trim() !== v.es.trim();
    const iguales = OTROS.every(([l]) => (inicial?.[l] ?? "").trim() === (v[l] ?? "").trim());
    onChange(limpio(cambiado && iguales && q ? { es: v.es } : v));
  };
  const set = (l: keyof Texto, s: string) => {
    const v = { ...valor, [l]: s };
    setValor(v);
    emitir(v, quitar);
  };

  const Input = multilinea ? "textarea" : "input";
  const n = OTROS.filter(([l]) => valor[l]?.trim()).length;
  return (
    <div className="adm-texto">
      <Campo etiqueta={`${etiqueta}${opcional ? " (opcional)" : ""}`}>
        <Input
          className="adm-input"
          value={valor.es}
          rows={multilinea ? 3 : undefined}
          required={!opcional}
          onChange={(e) => set("es", e.target.value)}
        />
      </Campo>
      {ofrecer && (
        <label className="adm-check adm-check--aviso">
          <input
            type="checkbox"
            checked={quitar}
            onChange={(e) => {
              setQuitar(e.target.checked);
              emitir(valor, e.target.checked);
            }}
          />
          <span>
            Quitar las traducciones antiguas. En inglés, alemán, francés e italiano se verá en español hasta que lo
            traduzcas.
          </span>
        </label>
      )}
      <details className="adm-trad">
        <summary>
          Traducciones <span className="adm-trad__n">{n}/4</span>
        </summary>
        {OTROS.map(([l, nombre]) => (
          <Campo key={l} etiqueta={nombre}>
            <Input
              className="adm-input"
              value={valor[l] ?? ""}
              rows={multilinea ? 3 : undefined}
              placeholder={valor.es ? `Vacío: se muestra en español` : ""}
              onChange={(e) => set(l, e.target.value)}
            />
          </Campo>
        ))}
      </details>
    </div>
  );
}

/** "12,9" o "12.90" → 12.9; null si no es un precio válido. */
export function leerPrecio(s: string): number | null {
  const n = Number(s.replace(",", ".").replace(/[^\d.]/g, ""));
  return s.trim() !== "" && Number.isFinite(n) && n >= 0 && n < 10000 ? Math.round(n * 100) / 100 : null;
}

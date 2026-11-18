"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { cliente, mensajeError, refrescarWeb } from "./cliente";
import { Aviso, Modal } from "./ui";

type Tramo = { dias: number[]; abre: string; cierra: string };

// lunes primero; el valor es el de la base de datos (0 = domingo)
const DIAS = [
  [1, "L", "Lunes"],
  [2, "M", "Martes"],
  [3, "X", "Miércoles"],
  [4, "J", "Jueves"],
  [5, "V", "Viernes"],
  [6, "S", "Sábado"],
  [0, "D", "Domingo"],
] as const;

export default function HorarioModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [tramos, setTramos] = useState<Tramo[] | null>(null);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cliente()
      .from("horarios")
      .select("dias,abre,cierra")
      .order("orden")
      .order("id")
      .then(({ data, error: err }) => {
        if (err) return setError(mensajeError(err));
        setTramos((data ?? []).map((t) => ({ ...t, abre: t.abre.slice(0, 5), cierra: t.cierra.slice(0, 5) })));
      });
  }, []);

  const cambiar = (i: number, t: Partial<Tramo>) => setTramos((ts) => ts!.map((x, j) => (j === i ? { ...x, ...t } : x)));
  const alternarDia = (i: number, d: number) => {
    const dias = tramos![i].dias;
    cambiar(i, { dias: dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d] });
  };
  const sinDia = DIAS.filter(([d]) => !tramos?.some((t) => t.dias.includes(d))).map(([, , n]) => n);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!tramos) return;
    if (tramos.some((t) => t.dias.length === 0)) return setError("Cada tramo necesita al menos un día marcado.");
    setGuardando(true);
    setError("");
    const { error: err } = await cliente().rpc("guardar_horario", {
      tramos: tramos.map((t) => ({ ...t, dias: [...t.dias].sort() })),
    });
    if (err) {
      setGuardando(false);
      return setError(mensajeError(err));
    }
    await refrescarWeb(router.refresh);
    onClose();
  };

  return (
    <Modal
      titulo="Horario"
      onClose={onClose}
      pie={
        <>
          <button type="button" className="btn btn--sm btn--outline" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="adm-horario" className="btn btn--sm btn--primary" disabled={!tramos || guardando}>
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </>
      }
    >
      {!tramos ? (
        error ? <Aviso>{error}</Aviso> : <p className="adm-cargando">Cargando…</p>
      ) : (
        <form id="adm-horario" className="adm-form" onSubmit={guardar}>
          <p className="adm-intro">
            Marca los días de cada tramo. Para turno partido, añade dos tramos con los mismos días. Si cierra pasada la
            medianoche, pon la hora tal cual (00:30).
          </p>
          {tramos.map((t, i) => (
            <fieldset key={i} className="adm-tramo">
              <legend className="adm-sr">Tramo {i + 1}</legend>
              <div className="adm-dias" role="group" aria-label="Días">
                {DIAS.map(([d, letra, nombre]) => (
                  <button
                    key={d}
                    type="button"
                    className="adm-dia"
                    aria-pressed={t.dias.includes(d)}
                    aria-label={nombre}
                    title={nombre}
                    onClick={() => alternarDia(i, d)}
                  >
                    {letra}
                  </button>
                ))}
              </div>
              <div className="adm-horas">
                <label>
                  <span className="adm-campo__etq">Abre</span>
                  <input className="adm-input" type="time" required value={t.abre} onChange={(e) => cambiar(i, { abre: e.target.value })} />
                </label>
                <label>
                  <span className="adm-campo__etq">Cierra</span>
                  <input className="adm-input" type="time" required value={t.cierra} onChange={(e) => cambiar(i, { cierra: e.target.value })} />
                </label>
                <button
                  type="button"
                  className="adm-icono"
                  aria-label={`Quitar tramo ${i + 1}`}
                  onClick={() => setTramos(tramos.filter((_, j) => j !== i))}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            className="btn btn--sm btn--outline"
            onClick={() => setTramos([...tramos, { dias: [], abre: "13:00", cierra: "23:30" }])}
          >
            <Plus size={16} aria-hidden="true" /> Añadir tramo
          </button>
          {sinDia.length > 0 && <p className="adm-nota">Cerrado: {sinDia.join(", ")}.</p>}
          <Aviso>{error}</Aviso>
        </form>
      )}
    </Modal>
  );
}

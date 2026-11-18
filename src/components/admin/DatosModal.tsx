"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cliente, mensajeError, refrescarWeb, type FilaAjustes } from "./cliente";
import { Aviso, Campo, Modal } from "./ui";

type Form = Omit<FilaAjustes, "latitud" | "longitud"> & { coords: string };

/** "28.9208, -13.6633" (o con punto y coma / espacios) → [lat, lng] */
function leerCoords(s: string): [number, number] | null {
  const m = s.match(/-?\d+(?:[.,]\d+)?/g);
  if (!m || m.length !== 2) return null;
  const [lat, lng] = m.map((x) => Number(x.replace(",", ".")));
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

const TEXTOS: [keyof Form, string, string?, string?][] = [
  ["nombre", "Nombre del local"],
  ["direccion", "Dirección", "Calle y número."],
  ["localidad", "Localidad"],
  ["isla", "Isla / provincia"],
  ["codigo_postal", "Código postal"],
  ["telefono", "Teléfono", "Tal como quieres que se vea: +34 928 000 000.", "tel"],
  ["instagram_usuario", "Usuario de Instagram", "Con @: @sixthstreetburgers."],
  ["instagram_url", "Enlace de Instagram", "https://instagram.com/…", "url"],
  ["maps_url", "Enlace de Google Maps", "El botón «Cómo llegar». En Google Maps: Compartir → Copiar enlace.", "url"],
];

export default function DatosModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    cliente()
      .from("ajustes")
      .select("nombre,direccion,localidad,isla,codigo_postal,telefono,instagram_usuario,instagram_url,maps_url,latitud,longitud")
      .single<FilaAjustes>()
      .then(({ data, error: err }) => {
        if (err || !data) return setError(mensajeError(err ?? "Sin datos"));
        const { latitud, longitud, ...resto } = data;
        setForm({ ...resto, coords: `${latitud}, ${longitud}` });
      });
  }, []);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const c = leerCoords(form.coords);
    if (!c) return setError("La ubicación tiene que ser dos números: latitud, longitud (ej.: 28.9208, -13.6633).");
    setGuardando(true);
    setError("");
    const { coords: _, ...resto } = form; // eslint-disable-line @typescript-eslint/no-unused-vars
    const fila = Object.fromEntries(Object.entries(resto).map(([k, v]) => [k, String(v).trim()]));
    const { error: err } = await cliente()
      .from("ajustes")
      .update({ ...fila, latitud: c[0], longitud: c[1] })
      .eq("id", true);
    if (err) {
      setGuardando(false);
      return setError(mensajeError(err));
    }
    await refrescarWeb(router.refresh);
    onClose();
  };

  return (
    <Modal
      titulo="Datos del local"
      onClose={onClose}
      pie={
        <>
          <button type="button" className="btn btn--sm btn--outline" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" form="adm-datos" className="btn btn--sm btn--primary" disabled={!form || guardando}>
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </>
      }
    >
      {!form ? (
        error ? <Aviso>{error}</Aviso> : <p className="adm-cargando">Cargando…</p>
      ) : (
        <form id="adm-datos" className="adm-form adm-form--2" onSubmit={guardar}>
          {TEXTOS.map(([k, etq, ayuda, type]) => (
            <Campo key={k} etiqueta={etq} ayuda={ayuda}>
              <input
                className="adm-input"
                type={type ?? "text"}
                required={k === "nombre" || k === "direccion" || k === "localidad" || k === "isla"}
                value={form[k]}
                onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              />
            </Campo>
          ))}
          <Campo
            etiqueta="Ubicación del pin en el mapa"
            ayuda="En Google Maps, clic derecho sobre el local y pulsa los números para copiarlos."
          >
            <input
              className="adm-input"
              required
              inputMode="decimal"
              value={form.coords}
              onChange={(e) => setForm({ ...form, coords: e.target.value })}
            />
          </Campo>
          <Aviso>{error}</Aviso>
        </form>
      )}
    </Modal>
  );
}

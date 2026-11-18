"use client";

import { useState, type FormEvent } from "react";
import type { Texto } from "@/data/carta";
import { cliente, ok, type FilaCategoria, type FilaGrupo, type FilaPlato, type Tono } from "./cliente";
import { Aviso, BotonBorrar, Campo, Modal, TextoCampos, leerPrecio } from "./ui";

type Hacer = (fn: () => Promise<void>) => Promise<string>;

const siguiente = (lista: { orden: number }[]) => lista.reduce((m, x) => Math.max(m, x.orden + 1), 0);

function Pie({ form, guardando, onClose, borrar }: { form: string; guardando: boolean; onClose: () => void; borrar?: React.ReactNode }) {
  return (
    <>
      {borrar && <span className="adm-modal__izq">{borrar}</span>}
      <button type="button" className="btn btn--sm btn--outline" onClick={onClose}>
        Cancelar
      </button>
      <button type="submit" form={form} className="btn btn--sm btn--primary" disabled={guardando}>
        {guardando ? "Guardando…" : "Guardar"}
      </button>
    </>
  );
}

/** Ejecuta fn con el estado de "guardando" y el error del modal. */
function useGuardar(hacer: Hacer) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const correr = async (fn: () => Promise<void>) => {
    setGuardando(true);
    setError("");
    const e = await hacer(fn);
    setGuardando(false);
    if (e) setError(e);
  };
  return { guardando, error, setError, correr };
}

// ── Plato ─────────────────────────────────────────────────────────────────────────────────────────────
export function PlatoModal({
  plato,
  grupoId,
  grupos,
  onClose,
  hacer,
}: {
  plato: FilaPlato | null;
  grupoId: number;
  grupos: { g: FilaGrupo; c: FilaCategoria }[];
  onClose: () => void;
  hacer: Hacer;
}) {
  const [nombre, setNombre] = useState<Texto | null>(plato?.nombre ?? null);
  const [desc, setDesc] = useState<Texto | null>(plato?.descripcion ?? null);
  const [precioTxt, setPrecioTxt] = useState(plato ? plato.precio.toFixed(2).replace(".", ",") : "");
  const [visible, setVisible] = useState(plato?.visible ?? true);
  const [grupo, setGrupo] = useState(grupoId);
  const { guardando, error, setError, correr } = useGuardar(hacer);

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (!nombre) return setError("Falta el nombre.");
    const precio = leerPrecio(precioTxt);
    if (precio === null) return setError("El precio tiene que ser un número, por ejemplo 12,90.");
    const destino = grupos.find((x) => x.g.id === grupo)!.g;
    const fila = { nombre, descripcion: desc, precio, visible, grupo_id: grupo };
    correr(async () => {
      const sb = cliente();
      if (!plato) await ok(sb.from("platos").insert({ ...fila, orden: siguiente(destino.platos) }));
      else {
        const orden = grupo === plato.grupo_id ? plato.orden : siguiente(destino.platos);
        await ok(sb.from("platos").update({ ...fila, orden }).eq("id", plato.id));
      }
    });
  };

  const borrar = plato && (
    <BotonBorrar
      disabled={guardando}
      texto="Borrar plato"
      onConfirm={() => correr(async () => void (await ok(cliente().from("platos").delete().eq("id", plato.id))))}
    />
  );

  return (
    <Modal
      titulo={plato ? "Editar plato" : "Nuevo plato"}
      onClose={onClose}
      pie={<Pie form="adm-plato" guardando={guardando} onClose={onClose} borrar={borrar} />}
    >
      <form id="adm-plato" className="adm-form" onSubmit={guardar}>
        <TextoCampos etiqueta="Nombre" inicial={plato?.nombre ?? null} onChange={setNombre} />
        <TextoCampos etiqueta="Descripción" inicial={plato?.descripcion ?? null} onChange={setDesc} multilinea opcional />
        <div className="adm-fila">
          <Campo etiqueta="Precio (€)">
            <input
              className="adm-input adm-input--precio"
              inputMode="decimal"
              required
              placeholder="12,90"
              value={precioTxt}
              onChange={(e) => setPrecioTxt(e.target.value)}
            />
          </Campo>
          <Campo etiqueta="Apartado">
            <select className="adm-input" value={grupo} onChange={(e) => setGrupo(Number(e.target.value))}>
              {grupos.map(({ g, c }) => (
                <option key={g.id} value={g.id}>
                  {c.titulo.es}
                  {g.titulo ? ` › ${g.titulo.es}` : ""}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        <label className="adm-check">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          <span>Se ve en la carta (desmárcalo si está agotado o fuera de temporada)</span>
        </label>
        {plato?.slug && (
          <p className="adm-nota">Sale también en la portada: su precio allí se actualiza solo.</p>
        )}
        <Aviso>{error}</Aviso>
      </form>
    </Modal>
  );
}

// ── Apartado ──────────────────────────────────────────────────────────────────────────────────────────
const TONOS: [Tono, string][] = [
  ["cheese", "Amarillo"],
  ["red", "Rojo"],
  ["teal", "Verde azulado"],
  ["plain", "Fondo de la web"],
];

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "apartado";

export function CategoriaModal({
  categoria,
  categorias,
  onClose,
  hacer,
}: {
  categoria: FilaCategoria | null;
  categorias: FilaCategoria[];
  onClose: () => void;
  hacer: Hacer;
}) {
  const [titulo, setTitulo] = useState<Texto | null>(categoria?.titulo ?? null);
  const [nota, setNota] = useState<Texto | null>(categoria?.nota ?? null);
  const [tono, setTono] = useState<Tono>(categoria?.tono ?? "plain");
  const [compacta, setCompacta] = useState(categoria?.compacta ?? false);
  const [visible, setVisible] = useState(categoria?.visible ?? true);
  const { guardando, error, setError, correr } = useGuardar(hacer);
  const nPlatos = categoria?.grupos.reduce((n, g) => n + g.platos.length, 0) ?? 0;

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (!titulo) return setError("Falta el título.");
    const fila = { titulo, nota, tono, compacta, visible };
    correr(async () => {
      const sb = cliente();
      if (categoria) {
        await ok(sb.from("categorias").update(fila).eq("id", categoria.id));
        return;
      }
      const base = slug(titulo.es);
      let id = base;
      for (let n = 2; categorias.some((c) => c.id === id); n++) id = `${base}-${n}`;
      await ok(sb.from("categorias").insert({ ...fila, id, orden: siguiente(categorias) }));
      await ok(sb.from("grupos").insert({ categoria_id: id, titulo: null, orden: 0 }));
    });
  };

  const borrar = categoria && (
    <BotonBorrar
      disabled={guardando}
      texto="Borrar apartado"
      pregunta={nPlatos ? `¿Borrar con sus ${nPlatos} platos?` : "¿Seguro? Pulsa otra vez"}
      onConfirm={() => correr(async () => void (await ok(cliente().from("categorias").delete().eq("id", categoria.id))))}
    />
  );

  return (
    <Modal
      titulo={categoria ? "Editar apartado" : "Nuevo apartado"}
      onClose={onClose}
      pie={<Pie form="adm-categoria" guardando={guardando} onClose={onClose} borrar={borrar} />}
    >
      <form id="adm-categoria" className="adm-form" onSubmit={guardar}>
        <TextoCampos etiqueta="Título" inicial={categoria?.titulo ?? null} onChange={setTitulo} />
        <TextoCampos etiqueta="Nota bajo el título" inicial={categoria?.nota ?? null} onChange={setNota} multilinea opcional />
        <fieldset className="adm-tonos">
          <legend className="adm-campo__etq">Color del apartado</legend>
          {TONOS.map(([t, nombre]) => (
            <label key={t} className={`adm-tono adm-tono--${t}`}>
              <input type="radio" name="tono" value={t} checked={tono === t} onChange={() => setTono(t)} />
              <span>{nombre}</span>
            </label>
          ))}
        </fieldset>
        <label className="adm-check">
          <input type="checkbox" checked={compacta} onChange={(e) => setCompacta(e.target.checked)} />
          <span>Lista compacta en columnas (para bebidas)</span>
        </label>
        <label className="adm-check">
          <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          <span>Se ve en la carta</span>
        </label>
        <Aviso>{error}</Aviso>
      </form>
    </Modal>
  );
}

// ── Subgrupo ──────────────────────────────────────────────────────────────────────────────────────────
export function GrupoModal({
  grupo,
  categoria,
  onClose,
  hacer,
}: {
  grupo: FilaGrupo | null;
  categoria: FilaCategoria;
  onClose: () => void;
  hacer: Hacer;
}) {
  const [titulo, setTitulo] = useState<Texto | null>(grupo?.titulo ?? null);
  const { guardando, error, setError, correr } = useGuardar(hacer);
  const ultimo = categoria.grupos.length === 1 && grupo !== null;

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    if (!grupo && !titulo && categoria.grupos.some((g) => !g.titulo))
      return setError("Ponle un título para distinguirlo del resto (Refrescos, Cervezas…).");
    correr(async () => {
      const sb = cliente();
      if (grupo) await ok(sb.from("grupos").update({ titulo }).eq("id", grupo.id));
      else await ok(sb.from("grupos").insert({ categoria_id: categoria.id, titulo, orden: siguiente(categoria.grupos) }));
    });
  };

  const borrar = grupo && !ultimo && (
    <BotonBorrar
      disabled={guardando}
      texto="Borrar subgrupo"
      pregunta={grupo.platos.length ? `¿Borrar con sus ${grupo.platos.length} platos?` : "¿Seguro? Pulsa otra vez"}
      onConfirm={() => correr(async () => void (await ok(cliente().from("grupos").delete().eq("id", grupo.id))))}
    />
  );

  return (
    <Modal
      titulo={grupo ? "Editar subgrupo" : `Nuevo subgrupo en ${categoria.titulo.es}`}
      onClose={onClose}
      pie={<Pie form="adm-grupo" guardando={guardando} onClose={onClose} borrar={borrar} />}
    >
      <form id="adm-grupo" className="adm-form" onSubmit={guardar}>
        <p className="adm-intro">Los subgrupos dividen un apartado en listas con su título: Refrescos, Cervezas, Cócteles…</p>
        <TextoCampos etiqueta="Título del subgrupo" inicial={grupo?.titulo ?? null} onChange={setTitulo} opcional />
        <Aviso>{error}</Aviso>
      </form>
    </Modal>
  );
}

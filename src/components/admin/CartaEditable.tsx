"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { L, precio } from "@/data/carta";
import type { Lang } from "@/i18n/config";
import {
  cliente,
  mensajeError,
  ok,
  porOrden,
  refrescarWeb,
  type FilaCategoria,
  type FilaGrupo,
  type FilaPlato,
} from "./cliente";
import { Aviso } from "./ui";
import { CategoriaModal, GrupoModal, PlatoModal } from "./CartaModales";
import "./admin.css";

type Abierto =
  | { tipo: "plato"; plato: FilaPlato | null; grupoId: number }
  | { tipo: "categoria"; categoria: FilaCategoria | null }
  | { tipo: "grupo"; grupo: FilaGrupo | null; categoriaId: string };

type ConOrden = { id: number | string; orden: number };
type Tabla = "categorias" | "grupos" | "platos";

/** Sube o baja un elemento: intercambia su orden con el vecino (y renumera la lista si estaban empatados). */
async function mover(tabla: Tabla, lista: ConOrden[], i: number, dir: -1 | 1) {
  const j = i + dir;
  if (j < 0 || j >= lista.length) return;
  const sb = cliente();
  const a = lista[i],
    b = lista[j];
  if (a.orden !== b.orden) {
    await ok(sb.from(tabla).update({ orden: b.orden }).eq("id", a.id));
    await ok(sb.from(tabla).update({ orden: a.orden }).eq("id", b.id));
    return;
  }
  const nueva = [...lista];
  [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
  for (let k = 0; k < nueva.length; k++) {
    if (nueva[k].orden !== k) await ok(sb.from(tabla).update({ orden: k }).eq("id", nueva[k].id));
  }
}

const ordenar = (cats: FilaCategoria[]) =>
  [...cats].sort(porOrden).map((c) => ({
    ...c,
    grupos: [...c.grupos].sort(porOrden).map((g) => ({ ...g, platos: [...g.platos].sort(porOrden) })),
  }));

/**
 * La carta en modo admin: la misma maqueta que /carta/ (clases menu-*) pero leída de Supabase con la sesión, así
 * salen también los platos ocultos, y con controles para editar, añadir, ocultar y ordenar.
 */
export default function CartaEditable({ lang, fallback }: { lang: Lang; fallback: ReactNode }) {
  const router = useRouter();
  const [cats, setCats] = useState<FilaCategoria[] | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [abierto, setAbierto] = useState<Abierto | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: err } = await cliente()
      .from("categorias")
      .select(
        "id,titulo,nota,tono,compacta,orden,visible,grupos(id,categoria_id,titulo,orden,platos(id,grupo_id,slug,nombre,descripcion,precio,orden,visible))",
      );
    if (err) return setError(mensajeError(err));
    setCats(ordenar(data as FilaCategoria[]));
  }, []);

  useEffect(() => {
    cargar(); // eslint-disable-line react-hooks/set-state-in-effect -- carga inicial desde Supabase
  }, [cargar]);

  /** Ejecuta un cambio, recarga la carta y refresca la web pública. Devuelve el error ("" si fue bien). */
  const hacer = useCallback(
    async (fn: () => Promise<void>) => {
      setOcupado(true);
      setError("");
      try {
        await fn();
        await cargar();
        await refrescarWeb(router.refresh);
        return "";
      } catch (e) {
        return mensajeError(e);
      } finally {
        setOcupado(false);
      }
    },
    [cargar, router],
  );
  /** Botones de la propia carta (subir, bajar, ocultar): el error se ve arriba. */
  const accion = (fn: () => Promise<void>) => hacer(fn).then((e) => e && setError(e));
  /** Guardar desde un modal: si va bien se cierra; si no, el modal enseña el error. */
  const desdeModal = async (fn: () => Promise<void>) => {
    const e = await hacer(fn);
    if (!e) setAbierto(null);
    return e;
  };

  if (!cats) {
    return (
      <>
        {error && (
          <div className="adm-carta-error">
            <Aviso>{error}</Aviso>
          </div>
        )}
        {fallback}
      </>
    );
  }

  const grupos = cats.flatMap((c) => c.grupos.map((g) => ({ g, c })));
  const cerrar = () => setAbierto(null);

  const fila = (p: FilaPlato, i: number, lista: FilaPlato[]) => {
    const nombre = L(p.nombre, lang);
    return (
      <li key={p.id} className={`menu-item adm-item${p.visible ? "" : " is-oculto"}`}>
        <button
          type="button"
          className="adm-item__editar"
          onClick={() => setAbierto({ tipo: "plato", plato: p, grupoId: p.grupo_id })}
          aria-label={`Editar ${nombre}`}
        >
          <span className="menu-item__row">
            <span className="menu-item__name">
              {nombre}
              {!p.visible && <span className="adm-chip">Oculto</span>}
              {p.slug && <span className="adm-chip adm-chip--portada">Portada</span>}
            </span>
            <span className="menu-item__dots" aria-hidden="true" />
            <span className="menu-item__price">{precio(p.precio, lang)}</span>
          </span>
          {p.descripcion && <span className="menu-item__desc">{L(p.descripcion, lang)}</span>}
        </button>
        <span className="adm-item__acciones">
          <button
            type="button"
            className="adm-icono"
            disabled={ocupado || i === 0}
            aria-label={`Subir ${nombre}`}
            onClick={() => accion(() => mover("platos", lista, i, -1))}
          >
            <ArrowUp size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="adm-icono"
            disabled={ocupado || i === lista.length - 1}
            aria-label={`Bajar ${nombre}`}
            onClick={() => accion(() => mover("platos", lista, i, 1))}
          >
            <ArrowDown size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="adm-icono"
            disabled={ocupado}
            aria-label={p.visible ? `Ocultar ${nombre}` : `Mostrar ${nombre}`}
            title={p.visible ? "Ocultar (agotado, de temporada…)" : "Volver a mostrar"}
            onClick={() => accion(async () => void (await ok(cliente().from("platos").update({ visible: !p.visible }).eq("id", p.id))))}
          >
            {p.visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        </span>
      </li>
    );
  };

  const lista = (g: FilaGrupo) => (
    <>
      <ul className="menu-list">{g.platos.map((p, i) => fila(p, i, g.platos))}</ul>
      <button
        type="button"
        className="adm-anadir"
        disabled={ocupado}
        onClick={() => setAbierto({ tipo: "plato", plato: null, grupoId: g.id })}
      >
        <Plus size={16} aria-hidden="true" /> Añadir plato
      </button>
    </>
  );

  return (
    <div className={`adm-carta${ocupado ? " is-ocupado" : ""}`} aria-busy={ocupado}>
      {error && (
        <div className="adm-carta-error">
          <Aviso>{error}</Aviso>
        </div>
      )}
      {cats.map((c, ci) => {
        const titulo = L(c.titulo, lang);
        const simple = c.grupos.length === 1 && !c.grupos[0].titulo;
        return (
          <section
            key={c.id}
            id={c.id}
            className={`sec menu-cat menu-cat--${c.tono}${c.compacta ? " menu-cat--compacta" : ""}${c.visible ? "" : " is-oculto"}`}
            aria-labelledby={`cat-${c.id}`}
          >
            <div className="menu-cat__grid">
              <header className="menu-cat__head">
                <h2 id={`cat-${c.id}`} className="display">
                  {titulo}
                </h2>
                {!c.visible && <span className="adm-chip">Apartado oculto</span>}
                {c.nota && <p className="menu-cat__note">{L(c.nota, lang)}</p>}
                <div className="adm-cat__acciones">
                  <button type="button" className="adm-boton" disabled={ocupado} onClick={() => setAbierto({ tipo: "categoria", categoria: c })}>
                    <Pencil size={15} aria-hidden="true" /> Editar apartado
                  </button>
                  <button
                    type="button"
                    className="adm-icono"
                    disabled={ocupado || ci === 0}
                    aria-label={`Subir ${titulo}`}
                    onClick={() => accion(() => mover("categorias", cats, ci, -1))}
                  >
                    <ArrowUp size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="adm-icono"
                    disabled={ocupado || ci === cats.length - 1}
                    aria-label={`Bajar ${titulo}`}
                    onClick={() => accion(() => mover("categorias", cats, ci, 1))}
                  >
                    <ArrowDown size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="adm-boton"
                    disabled={ocupado}
                    onClick={() => setAbierto({ tipo: "grupo", grupo: null, categoriaId: c.id })}
                  >
                    <Plus size={15} aria-hidden="true" /> Subgrupo
                  </button>
                </div>
              </header>
              {simple ? (
                <div>{lista(c.grupos[0])}</div>
              ) : (
                <div className="menu-groups">
                  {c.grupos.map((g, gi) => (
                    <div key={g.id} className="menu-group">
                      <h3 className="mono menu-group__title adm-grupo__titulo">
                        <span>{g.titulo ? L(g.titulo, lang) : "Sin título"}</span>
                        <span className="adm-grupo__acciones">
                          <button
                            type="button"
                            className="adm-icono"
                            disabled={ocupado}
                            aria-label={`Editar subgrupo ${g.titulo?.es ?? ""}`}
                            onClick={() => setAbierto({ tipo: "grupo", grupo: g, categoriaId: c.id })}
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="adm-icono"
                            disabled={ocupado || gi === 0}
                            aria-label="Subir subgrupo"
                            onClick={() => accion(() => mover("grupos", c.grupos, gi, -1))}
                          >
                            <ArrowUp size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="adm-icono"
                            disabled={ocupado || gi === c.grupos.length - 1}
                            aria-label="Bajar subgrupo"
                            onClick={() => accion(() => mover("grupos", c.grupos, gi, 1))}
                          >
                            <ArrowDown size={15} aria-hidden="true" />
                          </button>
                        </span>
                      </h3>
                      {lista(g)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      })}
      <section className="sec menu-cat menu-cat--plain adm-nuevo-apartado">
        <button type="button" className="btn btn--outline" disabled={ocupado} onClick={() => setAbierto({ tipo: "categoria", categoria: null })}>
          <Plus size={18} aria-hidden="true" /> Añadir apartado a la carta
        </button>
      </section>

      {abierto?.tipo === "plato" && (
        <PlatoModal
          plato={abierto.plato}
          grupoId={abierto.grupoId}
          grupos={grupos}
          onClose={cerrar}
          hacer={desdeModal}

        />
      )}
      {abierto?.tipo === "categoria" && (
        <CategoriaModal
          categoria={abierto.categoria}
          categorias={cats}
          onClose={cerrar}
          hacer={desdeModal}

        />
      )}
      {abierto?.tipo === "grupo" && (
        <GrupoModal
          grupo={abierto.grupo}
          categoria={cats.find((c) => c.id === abierto.categoriaId)!}
          onClose={cerrar}
          hacer={desdeModal}

        />
      )}
    </div>
  );
}

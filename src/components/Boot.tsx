"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { isReady, markReady, onBoot, onBootProgress } from "@/lib/boot";

// Cortina de carga: tapa la página con la insignia oficial encendiéndose hasta que lo que se ve arriba está listo
// de verdad (fuentes cargadas e hidratación hecha; en la portada, además, el primer tramo de la animación de la
// hamburguesa descargado y decodificado, ver Hero.tsx). Entonces se levanta y la portada entra con su escalera.
// La insignia (children: BootBadge, pintada en el servidor) se destapa con los colores del letrero de la nav al ritmo de la barra, que muestra con su
// porcentaje el progreso real de lo que se espera. Dura al menos MIN ms para que no sea un parpadeo y nunca
// más de MAX desde que empezó la navegación: con una red muy lenta la página se enseña igual (y la animación espera
// sus fotogramas sin saltar). Sin JavaScript no existe (html sin .js); el script del <head> tiene su propio tope.
const MIN = 550;
const MAX = 6000;

export default function Boot({ waitFrame = false, children }: { waitFrame?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pct = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const html = document.documentElement;
    let released = false;
    let timer = 0;
    let hide = 0;
    // --boot-p va en la cortina entera: lo leen la insignia y la barra
    const show = (v: number) => {
      ref.current?.style.setProperty("--boot-p", String(v));
      if (pct.current) pct.current.textContent = `${Math.round(v * 100)}%`;
    };
    const release = () => {
      if (released) return;
      released = true;
      show(1);
      html.classList.remove("is-booting");
      html.classList.add("is-ready");
      // a los 0,5 s la cortina ya es invisible: fuera del todo, para que no quede pintándose detrás de la página
      hide = window.setTimeout(() => ref.current?.style.setProperty("display", "none"), 600);
    };
    const check = () => {
      if (released || timer) return;
      // sin hero, lo único que se espera son las fuentes (la página ya está hidratada)
      if (!waitFrame) show(isReady("fonts") ? 1 : 0.6);
      if (!isReady("fonts") || (waitFrame && !isReady("frame"))) return;
      timer = window.setTimeout(release, Math.max(0, MIN - performance.now()));
    };
    const off = onBoot(check);
    // en la portada, la barra es el progreso del primer tramo de fotogramas (lo informa Hero.tsx)
    const offP = waitFrame ? onBootProgress((v) => show(Math.max(0.04, v))) : () => {};
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    (fonts ? fonts.ready : Promise.resolve()).then(() => markReady("fonts"), () => markReady("fonts"));
    const max = window.setTimeout(release, Math.max(0, MAX - performance.now()));
    check();
    return () => {
      off();
      offP();
      clearTimeout(max);
      clearTimeout(timer);
      clearTimeout(hide);
    };
  }, [waitFrame]);

  return (
    <div ref={ref} className="boot" aria-hidden="true">
      {/* la insignia oficial: sin cargar debajo y cargada encima, destapándose con el progreso */}
      <div className="boot__logo">{children}</div>
      <div className="boot__meter">
        <div className="boot__bar">
          <span />
        </div>
        <span ref={pct} className="boot__pct">
          0%
        </span>
      </div>
    </div>
  );
}

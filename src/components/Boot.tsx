"use client";

import { useEffect, useRef } from "react";
import { isReady, markReady, onBoot, onBootProgress } from "@/lib/boot";

// Cortina de carga: tapa la página con el letrero de neón encendiéndose hasta que lo que se ve arriba está listo
// de verdad (fuentes cargadas e hidratación hecha; en la portada, además, el primer tramo de la animación de la
// hamburguesa descargado y decodificado, ver Hero.tsx). Entonces se levanta y la portada entra con su escalera.
// La barra muestra el progreso real de lo que se espera. Dura al menos MIN ms para que no sea un parpadeo y nunca
// más de MAX desde que empezó la navegación: con una red muy lenta la página se enseña igual (y la animación espera
// sus fotogramas sin saltar). Sin JavaScript no existe (html sin .js); el script del <head> tiene su propio tope.
const MIN = 550;
const MAX = 6000;

export default function Boot({ waitFrame = false }: { waitFrame?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const html = document.documentElement;
    let released = false;
    let timer = 0;
    let hide = 0;
    const show = (v: number) => bar.current?.style.setProperty("--boot-p", String(v));
    const release = () => {
      if (released) return;
      released = true;
      html.classList.remove("is-booting");
      html.classList.add("is-ready");
      // a los 0,5 s la cortina ya es invisible: fuera del todo, o su letrero seguiría animándose detrás de la página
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
      {/* el mismo letrero de la nav: tubos apagados y su luz encendiéndose a trompicones */}
      <div className="boot__plate plate is-igniting">
        <span className="plate__a" data-t="SIXTH STREET">
          SIXTH STREET
        </span>
        <span className="plate__b" data-t="BURGER CLUB">
          BURGER CLUB
        </span>
      </div>
      <div className="boot__bar">
        <span ref={bar} />
      </div>
    </div>
  );
}

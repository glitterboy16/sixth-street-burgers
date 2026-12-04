"use client";

import { useEffect } from "react";
import { isReady, onBoot } from "@/lib/boot";

/**
 * Dispara cada [data-reveal] una sola vez cuando su borde superior pasa del 92 % del viewport.
 * Se observa el elemento padre (sin transformar): el propio elemento empieza desplazado fuera de su
 * contenedor recortado y nunca "intersecaría". Con prefers-reduced-motion se muestran todos de golpe.
 */
export default function Reveals() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])"));
    const show = (el: Element) => el.setAttribute("data-shown", "1");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach(show);
      return;
    }

    const groups = new Map<Element, HTMLElement[]>();
    for (const el of els) {
      const target = el.parentElement ?? el;
      const list = groups.get(target);
      if (list) list.push(el);
      else groups.set(target, [el]);
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting || e.boundingClientRect.top < 0) {
            groups.get(e.target)?.forEach(show);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0 },
    );

    // Lo que ya está por encima del 92 % al montar (recarga a mitad de página) se muestra sin esperar.
    const vh = window.innerHeight;
    groups.forEach((list, target) => {
      if (target.getBoundingClientRect().top < vh * 0.92) list.forEach(show);
      else io.observe(target);
    });
    return () => io.disconnect();
  }, []);

  // Animaciones infinitas (rótulos de neón, marquesinas, pared del pie, pin del mapa): en pausa mientras su sección
  // está a más de media pantalla (data-off + globals.css). Siguen donde estaban al volver, así que no se nota.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) e.target.toggleAttribute("data-off", !e.isIntersecting);
      },
      { rootMargin: "50% 0px" },
    );
    document.querySelectorAll("main > section, footer").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  // Safari solo empieza a cargar las fotos loading="lazy" una pantalla antes de que lleguen, y en iPhone aparecían
  // tarde. Cuando se levanta la cortina (para no competir con el primer fotograma), cada foto empieza a cargarse
  // dos pantallas y media antes. Las que están ocultas (display: none) nunca intersecan y no se piden.
  // En la portada, además, espera a que el hero tenga todos sus fotogramas (markReady("frames")) o a que el usuario
  // llegue al final del hero: en la primera visita las fotos de abajo no le quitan ancho de banda a la animación.
  // Mientras tanto, la carga lazy del navegador sigue funcionando igual.
  useEffect(() => {
    const html = document.documentElement;
    let io: IntersectionObserver | undefined;
    let near: IntersectionObserver | undefined;
    let offFrames = () => {};
    const start = () => {
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            (e.target as HTMLImageElement).loading = "eager";
            io!.unobserve(e.target);
          }
        },
        { rootMargin: "250% 0px" },
      );
      document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => io!.observe(img));
    };
    const go = () => {
      const hero = document.querySelector(".hero");
      if (!hero || isReady("frames")) return start();
      let fired = false;
      const once = () => {
        if (fired) return;
        fired = true;
        offFrames();
        near?.disconnect();
        start();
      };
      offFrames = onBoot(() => {
        if (isReady("frames")) once();
      });
      near = new IntersectionObserver(([e]) => e.isIntersecting && once(), { rootMargin: "50% 0px" });
      near.observe(hero.nextElementSibling ?? hero);
    };
    const cleanup = () => {
      io?.disconnect();
      near?.disconnect();
      offFrames();
    };
    if (html.classList.contains("is-ready")) {
      go();
      return cleanup;
    }
    const mo = new MutationObserver(() => {
      if (!html.classList.contains("is-ready")) return;
      mo.disconnect();
      go();
    });
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    return () => {
      mo.disconnect();
      cleanup();
    };
  }, []);

  return null;
}

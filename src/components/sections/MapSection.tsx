"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { Local } from "@/data/datos";
import { useDatos } from "@/components/DatosContext";
import { onThemeChange, prefersReducedMotion } from "@/lib/motion";
import { useLang } from "@/i18n/LangContext";
import Corner from "@/components/kit/Corner";
import TodayHours from "@/components/kit/TodayHours";

// Mapa de Mapbox justo antes del pie: parte del estilo dark-v11 / light-v11 y, en cuanto carga, repinta cada
// capa (fondo, suelo, agua, edificios, calles, rótulos) con la paleta de la web del tema activo. Carga en dos
// fases para no cortar el scroll en móvil: a ~1800 px se descarga mapbox-gl (~520 KB br) en un hueco libre del
// hilo principal; a 600 px se crea el mapa, y la intro espera a que se vea al menos un 35 %. El pin y el botón
// abren Apple Maps en iPhone/iPad/Mac y Google Maps en el resto. Sin token (MAPBOX_TOKEN) o si el estilo no
// carga, queda la tarjeta con la dirección sobre un panel liso: la sección nunca se ve rota.

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";
const google = ({ geo: { lat, lng } }: Local) => `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`;
const apple = ({ geo: { lat, lng }, name }: Local) =>
  `https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(name)}&z=16`;
const isApple = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
const mapsHref = (local: Local) => (isApple() ? apple(local) : google(local));
/** 28.9208, -13.6633 → "28.92°N · 13.66°O" */
const coords = ({ geo: { lat, lng } }: Local) =>
  `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? "N" : "S"} · ${Math.abs(lng).toFixed(2)}°${lng >= 0 ? "E" : "O"}`;
const noop = () => () => {};

type Theme = "dark" | "light";
const theme = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const STYLE: Record<Theme, string> = {
  dark: "mapbox://styles/mapbox/dark-v11",
  light: "mapbox://styles/mapbox/light-v11",
};

// Paleta del mapa por tema: los tokens de globals.css llevados a suelo, agua, calles y rótulos.
const PAL = {
  dark: {
    bg: "#0b0a09",
    land: "#0f0d0b",
    use: "#141210",
    park: "#101814",
    water: "#0d2327",
    building: "#171411",
    buildingLine: "#231d18",
    roadCase: "#0b0a09",
    roadMinor: "#1f1a16",
    road: "#2a2420",
    roadMajor: "#3b322a",
    motorway: "#4f3e2b",
    rail: "#1a1613",
    text: "#a8a097",
    roadText: "#8b8378",
    place: "#faf6ef",
    halo: "#0b0a09",
  },
  light: {
    bg: "#f6f1e7",
    land: "#f2ecdf",
    use: "#ece5d6",
    park: "#e3e8d2",
    water: "#c6dcdb",
    building: "#e8e0cf",
    buildingLine: "#d6ccb9",
    roadCase: "#d8cfbe",
    roadMinor: "#fbf8f1",
    road: "#fffdf8",
    roadMajor: "#ffffff",
    motorway: "#ffd56a",
    rail: "#d8cfbe",
    text: "#605850",
    roadText: "#7a7166",
    place: "#0b0b0d",
    halo: "#f6f1e7",
  },
};

const HIDE =
  /^(admin|hillshade|contour|transit|poi-label|airport|natural-|water-.*label|waterway-label|golf|path-pedestrian-label|ferry|aeroway|road-.*shield|road-exit)/;

function paint(map: MapboxMap, t: Theme) {
  const p = PAL[t];
  const layers = map.getStyle()?.layers ?? [];
  // las capas se recorren por tipo, así que la propiedad no es un literal conocido para los tipos de mapbox
  const m = map as unknown as { setPaintProperty(id: string, name: string, value: unknown): void };
  const set = (id: string, prop: string, v: unknown) => {
    try {
      m.setPaintProperty(id, prop, v);
    } catch {}
  };
  const hide = (id: string) => {
    try {
      map.setLayoutProperty(id, "visibility", "none");
    } catch {}
  };
  for (const l of layers) {
    const id = l.id;
    if (l.type === "background") {
      set(id, "background-color", p.bg);
      continue;
    }
    if (HIDE.test(id)) {
      hide(id);
      continue;
    }
    if (l.type === "fill") {
      const c = /water/.test(id)
        ? p.water
        : /park|pitch|scrub|wood|grass|cemetery|national|green/.test(id)
          ? p.park
          : /building/.test(id)
            ? p.building
            : /landuse|land-structure/.test(id)
              ? p.use
              : p.land;
      set(id, "fill-color", c);
      set(id, "fill-opacity", 1);
      set(id, "fill-outline-color", /building/.test(id) ? p.buildingLine : c);
      continue;
    }
    if (l.type === "fill-extrusion") {
      set(id, "fill-extrusion-color", p.building);
      continue;
    }
    if (l.type === "line") {
      const c = /water/.test(id)
        ? p.water
        : /building/.test(id)
          ? p.buildingLine
          : /-case|outline/.test(id)
            ? p.roadCase
            : /motorway|trunk/.test(id)
              ? p.motorway
              : /primary|secondary|tertiary|major/.test(id)
                ? p.roadMajor
                : /rail/.test(id)
                  ? p.rail
                  : /street|minor|service|link|path|pedestrian|steps|track|construction|polygon/.test(id)
                    ? p.roadMinor
                    : p.road;
      set(id, "line-color", c);
      continue;
    }
    if (l.type === "symbol") {
      const place = /settlement|place|state|country|continent/.test(id);
      set(id, "text-color", place ? p.place : /road/.test(id) ? p.roadText : p.text);
      set(id, "text-halo-color", p.halo);
      set(id, "text-halo-width", 1.2);
      set(id, "icon-opacity", 0);
      continue;
    }
    if (l.type === "circle") hide(id);
  }
}

const PIN_SVG =
  '<svg viewBox="0 0 48 60" width="48" height="60" aria-hidden="true" focusable="false">' +
  '<path d="M24 2C11.8 2 2 11.6 2 23.5 2 39 24 58 24 58s22-19 22-34.5C46 11.6 36.2 2 24 2z" fill="#ff2e3b" stroke="#0b0a09" stroke-width="2"/>' +
  '<circle cx="24" cy="23" r="8" fill="#fff1bf"/></svg>';
const PIN_HTML = '<span class="mapsec__pin-body"><span class="mapsec__pulse"></span>' + PIN_SVG + "</span>";

// mapbox-gl se pide una sola vez por página: la fase de descarga y la de creación comparten esta promesa. Si la
// descarga falla se olvida, para que el siguiente intento la repita.
const importMapbox = () => import("mapbox-gl");
let mapboxLib: ReturnType<typeof importMapbox> | null = null;
const loadMapbox = () =>
  (mapboxLib ??= importMapbox().catch((err: unknown) => {
    mapboxLib = null;
    throw err;
  }));

/** requestIdleCallback con respaldo a setTimeout (Safari no lo tiene). Devuelve la función para cancelarlo. */
const whenIdle = (cb: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(cb, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(cb, 300);
  return () => clearTimeout(id);
};

export default function MapSection() {
  const { lang, t } = useLang();
  const { local } = useDatos();
  const { lng, lat } = local.geo;
  const box = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  // en servidor y antes de hidratar, Google Maps; en el cliente, Apple Maps si es iPhone/iPad/Mac
  const href = useSyncExternalStore(
    noop,
    () => mapsHref(local),
    () => google(local),
  );
  const [state, setState] = useState<"idle" | "ready" | "static">(TOKEN ? "idle" : "static");

  useEffect(() => {
    const url = mapsHref(local);
    const sec = box.current,
      el = host.current;
    if (!sec || !el || !TOKEN) return;
    let map: MapboxMap | null = null;
    let off = () => {};
    let cancelIdle = () => {};
    let disposed = false;
    const rm = prefersReducedMotion();

    // la intro solo arranca con el mapa cargado y al menos un 35 % a la vista: si carga por debajo del pliegue,
    // espera a que el usuario llegue en vez de gastarse fuera de pantalla
    let loaded = false,
      visible = false;
    const view = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        // 0.34 y no 0.35: margen para el redondeo del ratio que da el navegador al cruzar el umbral
        visible = !!e && e.intersectionRatio >= 0.34;
        intro();
      },
      { threshold: 0.35 },
    );
    function intro() {
      if (!map || !loaded || !visible) return;
      view.disconnect();
      // entra desde lejos y se posa sobre el local (solo si el usuario no pide menos movimiento)
      if (!rm) map.easeTo({ zoom: 15.3, duration: 2400, easing: (t) => 1 - Math.pow(1 - t, 3) });
    }

    // fase 1 (~1800 px antes): solo la descarga de mapbox-gl, cuando el hilo principal tenga un hueco libre
    const warm = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        warm.disconnect();
        cancelIdle = whenIdle(() => void loadMapbox().catch(() => {}));
      },
      { rootMargin: "1800px 0px" },
    );

    // fase 2 (600 px antes): crea el mapa con la librería ya descargada (o la pide ya si se llegó de golpe)
    const io = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        warm.disconnect();
        cancelIdle();
        const mod = await loadMapbox().catch(() => null);
        if (disposed || !mod) return;
        const mapboxgl = mod.default;
        mapboxgl.accessToken = TOKEN;
        map = new mapboxgl.Map({
          container: el,
          style: STYLE[theme()],
          center: [lng, lat],
          zoom: rm ? 15.3 : 13.4,
          pitch: 42,
          bearing: -14,
          scrollZoom: false,
          dragRotate: false,
          touchPitch: false,
          cooperativeGestures: true,
          attributionControl: false,
          logoPosition: "bottom-left", // decisión de Angel (2026-11-05): la marca y la atribución quedan debajo de la tarjeta
          language: lang,
          locale: { ...t.map.locale },
          // sin métricas de rendimiento hacia Mapbox ni Resource Timing en los workers. mapbox-gl 3 no tiene opción
          // pixelRatio (es de MapLibre): el lienzo sigue a window.devicePixelRatio
          performanceMetricsCollection: false,
          collectResourceTiming: false,
        });
        map.addControl(new mapboxgl.AttributionControl({ compact: true }), "bottom-left");
        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
        map.on("style.load", () => {
          if (map) paint(map, theme());
        });
        map.once("load", () => {
          setState("ready");
          loaded = true;
          intro();
        });
        map.on("error", (e) => {
          const status = (e.error as { status?: number } | undefined)?.status;
          if (status === 401 || status === 403) setState("static");
        });

        const pin = document.createElement("a");
        pin.className = "mapsec__pin";
        pin.href = url;
        pin.target = "_blank";
        pin.rel = "noopener";
        pin.setAttribute("aria-label", t.map.pinAria);
        pin.innerHTML = PIN_HTML;
        new mapboxgl.Marker({ element: pin, anchor: "bottom" }).setLngLat([lng, lat]).addTo(map);

        off = onThemeChange(() => map?.setStyle(STYLE[theme()]));
        // solo en desarrollo: el mapa a mano en la consola para inspeccionar capas
        if (process.env.NODE_ENV !== "production") (window as unknown as { __ssbMap?: MapboxMap }).__ssbMap = map;
      },
      { rootMargin: "600px 0px" },
    );
    warm.observe(sec);
    io.observe(sec);
    view.observe(el);
    return () => {
      disposed = true;
      cancelIdle();
      warm.disconnect();
      io.disconnect();
      view.disconnect();
      off();
      map?.remove();
      map = null;
      if (process.env.NODE_ENV !== "production") delete (window as unknown as { __ssbMap?: MapboxMap }).__ssbMap;
    };
  }, [lang, t, local, lng, lat]);

  return (
    <section id="donde" ref={box} className={`sec sec--themed mapsec is-${state}`} aria-labelledby="donde-title">
      <Corner pos="tr">{coords(local)}</Corner>
      <div ref={host} className="mapsec__map" role="region" aria-label={t.map.aria} />
      {state === "static" && (
        <a
          href={href}
          target="_blank"
          rel="noopener"
          className="mapsec__pin mapsec__pin--static"
          aria-label={t.map.pinAria}
          dangerouslySetInnerHTML={{ __html: PIN_HTML }}
        />
      )}
      <div className="mapsec__card" data-reveal="1">
        <p className="mono mapsec__kicker">{t.map.kicker}</p>
        <h2 id="donde-title" className="display mapsec__title">
          {t.map.lines[0]}
          <br />
          {t.map.lines[1]}
        </h2>
        <address className="mono mapsec__addr">{local.address.join(" · ")}</address>
        <p className="mono mapsec__hours">
          <TodayHours />
        </p>
        <a href={href} target="_blank" rel="noopener" className="btn btn--primary">
          {t.map.button} <span className="arr" aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
  );
}

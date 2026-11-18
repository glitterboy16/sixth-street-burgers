import type { CSSProperties } from "react";
import { NEON_ART, type NeonArtId } from "@/data/neon-art";

type Surface = "dark" | "light" | "teal" | "red";

/**
 * Ilustración de línea con dos vidas, como el rombo WELCOME: de día es trazo de sello (una tinta con el borde algo
 * roto) que se dibuja al aparecer; de noche los mismos trazos son neón (tubo apagado debajo y luz encima, que es lo
 * único que chisporrotea al encenderse y, si `flicker`, falla de vez en cuando).
 *
 * `surface` es el fondo de noche donde va: "dark" (secciones con tema), "teal" o "red" (fondos fijos de color, el
 * neón se lee encima) o "light" (papel o queso fijos: los tubos conservan su color y el tubo apagado, más ancho y
 * oscuro, les hace de contorno para que se lean sobre claro). `steady`: de noche se queda encendido fijo, sin
 * chisporrotear ni fallar. Es decoración: aria-hidden y sin eventos.
 */
export default function NeonArt({
  id,
  surface = "dark",
  flicker = false,
  steady = false,
  delay,
  className = "",
}: {
  id: NeonArtId;
  surface?: Surface;
  flicker?: boolean;
  steady?: boolean;
  delay?: string;
  className?: string;
}) {
  const a = NEON_ART[id];
  const f = `na-${id}`;
  const cls = ["na", `na--${surface}`, flicker && !steady && "na--flicker", steady && "na--steady", className].filter(Boolean).join(" ");
  const style = { "--na-ratio": `${a.w} / ${a.h}`, ...(delay ? { "--na-d": delay } : {}) } as CSSProperties;
  return (
    <span className={cls} data-reveal="1" aria-hidden="true" style={style}>
      <svg viewBox={`0 0 ${a.w} ${a.h}`} focusable="false" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <filter id={`${f}-r`} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="7" result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale={a.sw * 0.55} xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={`${f}-g`} x="-35%" y="-35%" width="170%" height="170%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation={a.sw * 2} result="b1" />
            <feGaussianBlur in="SourceGraphic" stdDeviation={a.sw * 0.6} result="b2" />
            <feMerge>
              <feMergeNode in="b1" />
              <feMergeNode in="b1" />
              <feMergeNode in="b2" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g className="na__ink" strokeWidth={a.sw * 1.2} filter={`url(#${f}-r)`} dangerouslySetInnerHTML={{ __html: a.ink }} />
        <g className="na__night">
          <g className="na__tube" strokeWidth={a.sw * 1.3} dangerouslySetInnerHTML={{ __html: a.plain }} />
          <g className="na__light">
            <g className="na__lit" strokeWidth={a.sw} filter={`url(#${f}-g)`} dangerouslySetInnerHTML={{ __html: a.lit }} />
            <g className="na__core" strokeWidth={a.sw * 0.35} dangerouslySetInnerHTML={{ __html: a.core }} />
          </g>
        </g>
      </svg>
    </span>
  );
}

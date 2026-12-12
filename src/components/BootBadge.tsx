import { BADGE } from "@/lib/badge";

// La insignia oficial para la cortina de carga, dos veces en el mismo sitio: apagada (silueta y letras como tubos
// sin luz) y, encima, la de verdad en cobre, que la cortina va destapando de izquierda a derecha con el progreso
// (.boot__on en globals.css). Componente de servidor: los trazados viajan en el HTML, no en el JavaScript; la
// segunda capa reutiliza los de la primera con <use>.
const VB = `0 0 ${BADGE.w} ${BADGE.h}`;

export default function BootBadge() {
  return (
    <>
      <svg className="boot__off" viewBox={VB} focusable="false">
        <defs>
          <linearGradient id="ssb-c" gradientUnits="userSpaceOnUse" x1={BADGE.grad[0]} x2={BADGE.grad[1]} y1="0" y2="0">
            <stop offset="0" stopColor={BADGE.de} />
            <stop offset="1" stopColor={BADGE.a} />
          </linearGradient>
          {BADGE.det.map((q, i) => (
            <linearGradient key={i} id={`ssb-c${i}`} gradientUnits="userSpaceOnUse" x1={q.x1} x2={q.x2} y1="0" y2="0">
              <stop offset="0" stopColor={BADGE.de} />
              <stop offset="1" stopColor={BADGE.a} />
            </linearGradient>
          ))}
          <path id="ssb-s" d={BADGE.sil} />
          <g id="ssb-t">
            {BADGE.ink.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          {BADGE.det.map((q, i) => (
            <path key={i} id={`ssb-d${i}`} d={q.d} />
          ))}
        </defs>
        <use href="#ssb-s" className="boot__off-s" />
        <use href="#ssb-t" className="boot__off-t" />
        {BADGE.det.map((_, i) => (
          <use key={i} href={`#ssb-d${i}`} className="boot__off-s" />
        ))}
      </svg>
      <svg className="boot__on" viewBox={VB} focusable="false">
        <use href="#ssb-s" fill="url(#ssb-c)" />
        <use href="#ssb-t" fill="#fff" />
        {BADGE.det.map((_, i) => (
          <use key={i} href={`#ssb-d${i}`} fill={`url(#ssb-c${i})`} />
        ))}
      </svg>
    </>
  );
}

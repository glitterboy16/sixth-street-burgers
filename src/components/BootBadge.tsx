import { BADGE } from "@/lib/badge";

// La insignia oficial para la cortina de carga, con la paleta del letrero de la nav (colores en .boot, globals.css):
// de noche, placa negra y letras de neón; de día, placa amarilla y letras rojas. Va dos veces en el mismo sitio: sin
// cargar (tubos apagados, o sin pintar de día) y, encima, la cargada, que la cortina destapa de izquierda a derecha
// con el progreso (.boot__on). Las letras cargadas van en su propio SVG para que el resplandor sea solo suyo, no de
// la placa. Componente de servidor: los trazados viajan en el HTML, no en el JavaScript, y se dibujan una vez
// (<defs>); las demás capas los reutilizan con <use>.
const VB = `0 0 ${BADGE.w} ${BADGE.h}`;
// margen de la máscara alrededor del dibujo, para no recortar letras que rozan el borde
const M = 100;
const AREA = { x: -M, y: -M, width: BADGE.w + 2 * M, height: BADGE.h + 2 * M };

export default function BootBadge() {
  return (
    <>
      <svg className="boot__off" viewBox={VB} focusable="false">
        <defs>
          <path id="ssb-s" d={BADGE.sil} />
          {/* BADGE.det son los huecos donde la placa asoma entre las letras («Street» bajo la cola de «Sixth»): se
              recortan de las letras con una máscara, en vez de pintarlos encima, para que el resplandor no se tape */}
          <mask id="ssb-m" maskUnits="userSpaceOnUse" {...AREA}>
            <rect {...AREA} fill="#fff" />
            {BADGE.det.map((q, i) => (
              <path key={i} d={q.d} fill="#000" />
            ))}
          </mask>
          <g id="ssb-t" mask="url(#ssb-m)">
            {BADGE.ink.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        </defs>
        <use href="#ssb-s" className="boot__ghost" />
        <use href="#ssb-t" className="boot__tube" />
      </svg>
      <div className="boot__on">
        <svg viewBox={VB} focusable="false">
          <use href="#ssb-s" className="boot__plate" />
        </svg>
        <svg className="boot__lit" viewBox={VB} focusable="false">
          <use href="#ssb-t" />
        </svg>
      </div>
    </>
  );
}

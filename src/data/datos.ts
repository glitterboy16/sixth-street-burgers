// Tipos del contenido editable (Supabase o, si no está configurado, src/data/{site,carta}.ts) y utilidades que
// no dependen de dónde venga.
import type { Lang } from "@/i18n/config";
import type { Categoria } from "./carta";
import type { ProductId } from "./site";

/** Tramo de horario. days: 0 = domingo … 6 = sábado. */
export type Tramo = { days: number[]; open: string; close: string };

export type Local = {
  name: string;
  /** [calle, localidad, isla] */
  address: string[];
  postalCode: string;
  phone: string;
  instagram: { handle: string; url: string };
  mapsUrl: string;
  geo: { lng: number; lat: number };
};

/** Lo que necesitan los componentes de cliente (la carta no viaja al navegador). */
export type DatosCliente = { local: Local; horario: Tramo[]; precios: Partial<Record<ProductId, number>> };
export type Datos = DatosCliente & { carta: Categoria[] };

const DIAS: Record<Lang, string[]> = {
  es: ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  de: ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"],
  fr: ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"],
  it: ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"],
};

/** [1,2,3,4] → "Lun–Jue", [0] → "Dom", [1,3,4] → "Lun, Mié–Jue". La semana empieza en lunes. */
export function etiquetaDias(days: number[], lang: Lang) {
  const lunesPrimero = [...new Set(days)].map((d) => (d + 6) % 7).sort((a, b) => a - b);
  const rachas: [number, number][] = [];
  for (const d of lunesPrimero) {
    const r = rachas.at(-1);
    if (r && d === r[1] + 1) r[1] = d;
    else rachas.push([d, d]);
  }
  const nombre = (i: number) => DIAS[lang][(i + 1) % 7];
  return rachas.map(([a, b]) => (a === b ? nombre(a) : `${nombre(a)}–${nombre(b)}`)).join(", ");
}

/** Líneas de horario: "Lun–Jue 13:00–23:30". Los tramos con los mismos días van en una línea (turno partido). */
export function lineasHorario(horario: Tramo[], lang: Lang) {
  const porDias = new Map<string, Tramo[]>();
  for (const t of horario) {
    const k = [...t.days].sort().join(",");
    porDias.set(k, [...(porDias.get(k) ?? []), t]);
  }
  return [...porDias.values()].map(
    (ts) => `${etiquetaDias(ts[0].days, lang)} ${ts.map((t) => `${t.open}–${t.close}`).join(" · ")}`,
  );
}

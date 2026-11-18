"use client";

import { useSyncExternalStore } from "react";
import { useDatos } from "@/components/DatosContext";
import { useLang } from "@/i18n/LangContext";

const noop = () => () => {};

/** Día de la semana en Canarias (0 = domingo). */
function hoy() {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Atlantic/Canary", weekday: "short" }).format(
    new Date(),
  );
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
}

/** Horario de hoy según el día en Canarias. En servidor y antes de hidratar muestra el primer tramo. */
export default function TodayHours() {
  const { t } = useLang();
  const { horario } = useDatos();
  const day = useSyncExternalStore(noop, hoy, () => -1);
  const tramos = day < 0 ? horario.slice(0, 1) : horario.filter((s) => s.days.includes(day));
  if (tramos.length === 0) return <>{t.common.closedToday}</>;
  return (
    <>
      {t.common.openToday} {tramos.map((s) => `${s.open}–${s.close}`).join(" · ")}
    </>
  );
}

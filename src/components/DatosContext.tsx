"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { DatosCliente } from "@/data/datos";

const DatosContext = createContext<DatosCliente | null>(null);

/** Datos del local, horario y precios de portada para los componentes de cliente (los mete Shell). */
export function DatosProvider({ value, children }: { value: DatosCliente; children: ReactNode }) {
  return <DatosContext.Provider value={value}>{children}</DatosContext.Provider>;
}

export function useDatos(): DatosCliente {
  const v = useContext(DatosContext);
  if (!v) throw new Error("useDatos fuera de DatosProvider");
  return v;
}

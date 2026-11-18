"use client";

import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ADMIN_DISPONIBLE, SESION_KEY } from "./config";

// Lo único del modo admin que carga siempre: el estado y la puerta. Supabase y los editores (AdminApp) se
// descargan solo al pulsar «Iniciar sesión», si ya hay una sesión guardada o al volver del correo de contraseña.
const AdminApp = lazy(() => import("./AdminApp"));

export type EstadoAdmin = "fuera" | "login" | "clave" | "admin";
type Ctx = { estado: EstadoAdmin; setEstado: (e: EstadoAdmin) => void; abrirLogin: () => void };
const AdminContext = createContext<Ctx>({ estado: "fuera", setEstado: () => {}, abrirLogin: () => {} });

export const useAdmin = () => useContext(AdminContext);

export function AdminRoot({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoAdmin>("fuera");
  const [cargar, setCargar] = useState(false);

  useEffect(() => {
    if (!ADMIN_DISPONIBLE) return;
    let guardada = false;
    try {
      guardada = localStorage.getItem(SESION_KEY) !== null;
    } catch {}
    // enlace del correo «restablecer contraseña»: Supabase vuelve con #...type=recovery
    const recuperar = /type=recovery/.test(location.hash);
    if (guardada || recuperar) setCargar(true); // eslint-disable-line react-hooks/set-state-in-effect -- solo lee localStorage al montar
  }, []);

  const abrirLogin = useCallback(() => {
    setCargar(true);
    setEstado("login");
  }, []);

  const value = useMemo(() => ({ estado, setEstado, abrirLogin }), [estado, abrirLogin]);
  return (
    <AdminContext.Provider value={value}>
      {children}
      {cargar && (
        <Suspense fallback={null}>
          <AdminApp />
        </Suspense>
      )}
    </AdminContext.Provider>
  );
}

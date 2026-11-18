"use client";

import { useAdmin } from "./AdminRoot";
import { ADMIN_DISPONIBLE } from "./config";

/** Enlace discreto del pie para entrar en el modo admin. Con la sesión abierta no se muestra (sale la barra). */
export default function AdminAcceso({ label }: { label: string }) {
  const { estado, abrirLogin } = useAdmin();
  if (!ADMIN_DISPONIBLE || estado === "admin") return null;
  return (
    <button type="button" className="footer__login" onClick={abrirLogin}>
      {label}
    </button>
  );
}

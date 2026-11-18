"use client";

import { lazy, Suspense, type ReactNode } from "react";
import type { Lang } from "@/i18n/config";
import { useAdmin } from "./AdminRoot";

const CartaEditable = lazy(() => import("./CartaEditable"));

/** La carta de /carta/: la del servidor para todos y, en modo admin, la misma carta con controles de edición. */
export default function CartaZona({ lang, children }: { lang: Lang; children: ReactNode }) {
  const { estado } = useAdmin();
  if (estado !== "admin") return <>{children}</>;
  return (
    <Suspense fallback={children}>
      <CartaEditable lang={lang} fallback={children} />
    </Suspense>
  );
}

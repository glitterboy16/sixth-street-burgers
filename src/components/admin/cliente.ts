import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Texto } from "@/data/carta";
import { SESION_KEY, SUPA_KEY, SUPA_URL } from "./config";

export type Tono = "cheese" | "plain" | "teal" | "red";
export type FilaPlato = {
  id: number;
  grupo_id: number;
  slug: string | null;
  nombre: Texto;
  descripcion: Texto | null;
  precio: number;
  orden: number;
  visible: boolean;
};
export type FilaGrupo = { id: number; categoria_id: string; titulo: Texto | null; orden: number; platos: FilaPlato[] };
export type FilaCategoria = {
  id: string;
  titulo: Texto;
  nota: Texto | null;
  tono: Tono;
  compacta: boolean;
  orden: number;
  visible: boolean;
  grupos: FilaGrupo[];
};
export type FilaAjustes = {
  nombre: string;
  direccion: string;
  localidad: string;
  isla: string;
  codigo_postal: string;
  telefono: string;
  instagram_usuario: string;
  instagram_url: string;
  maps_url: string;
  latitud: number;
  longitud: number;
};

let sb: SupabaseClient | null = null;
export function cliente() {
  sb ??= createClient(SUPA_URL, SUPA_KEY, {
    auth: { storageKey: SESION_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return sb;
}

/** Tras guardar: la web vuelve a leer Supabase (caché de Next) y la página se repinta con lo nuevo. */
export async function refrescarWeb(refresh: () => void) {
  const { data } = await cliente().auth.getSession();
  const token = data.session?.access_token;
  if (token) {
    await fetch("/api/revalidar/", { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }
  refresh();
}

/** Mensaje legible de un error de Supabase. */
export function mensajeError(e: unknown) {
  const m = (e as { message?: string } | null)?.message ?? String(e);
  if (/row-level security|permission denied|sin permiso|42501/i.test(m)) return "Tu cuenta no tiene permiso para editar.";
  if (/JWT|session/i.test(m)) return "La sesión ha caducado. Vuelve a iniciar sesión.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Sin conexión. Revisa internet y vuelve a intentarlo.";
  return m;
}

/** Espera una respuesta de Supabase y lanza su error, para tratarlos todos en un solo sitio. */
export async function ok<T = unknown>(p: PromiseLike<{ error: unknown; data?: T | null }>): Promise<T> {
  const r = await p;
  if (r.error) throw r.error;
  return r.data as T;
}

/** Ordena por orden y, a igualdad, por id (mismo criterio que la web). */
export const porOrden = <T extends { orden: number; id: number | string }>(a: T, b: T) =>
  a.orden - b.orden || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

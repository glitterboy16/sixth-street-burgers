export const SUPA_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPA_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
/** Clave de la sesión en localStorage: si existe, al cargar la página se entra directamente en modo admin. */
export const SESION_KEY = "ssb-admin";
/** El modo admin solo existe con Supabase configurado y fuera de la exportación estática. */
export const ADMIN_DISPONIBLE = Boolean(SUPA_URL && SUPA_KEY) && !process.env.NEXT_PUBLIC_BASE_PATH;

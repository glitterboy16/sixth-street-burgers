// Contenido editable de la web desde Supabase (función public.datos_web, una sola llamada).
// Caché de Next con la etiqueta "datos": Supabase avisa en cada cambio (POST /api/revalidar/) y, por si el aviso
// fallara, se refresca sola cada hora. Sin NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, o si Supabase no responde,
// sirve el contenido del código (datos-local.ts).
// En la exportación a GitHub Pages este módulo se sustituye por datos-local.ts (next.config.ts).
import { cacheLife, cacheTag } from "next/cache";
import type { Categoria, Plato, Texto } from "@/data/carta";
import type { Datos } from "@/data/datos";
import type { ProductId } from "@/data/site";
import { DATOS_LOCAL } from "./datos-local";

type Rpc = {
  ajustes: {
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
  } | null;
  horarios: { dias: number[]; abre: string; cierra: string }[];
  carta: (Omit<Categoria, "grupos"> & { grupos: { titulo?: Texto; platos: (Plato & { slug?: string })[] }[] })[];
};

function normalizar(r: Rpc): Datos {
  const a = r.ajustes;
  if (!a) throw new Error("la tabla ajustes está vacía");
  const carta = r.carta
    .map((c) => ({ ...c, grupos: c.grupos.filter((g) => g.platos.length > 0) }))
    .filter((c) => c.grupos.length > 0);
  const precios: Datos["precios"] = {};
  for (const c of carta)
    for (const g of c.grupos) for (const p of g.platos) if (p.slug) precios[p.slug as ProductId] = p.precio;
  return {
    local: {
      name: a.nombre,
      address: [a.direccion, a.localidad, a.isla],
      postalCode: a.codigo_postal,
      phone: a.telefono,
      instagram: { handle: a.instagram_usuario, url: a.instagram_url },
      mapsUrl: a.maps_url,
      geo: { lat: a.latitud, lng: a.longitud },
    },
    horario: r.horarios.map((h) => ({ days: h.dias, open: h.abre, close: h.cierra })),
    carta,
    precios: { ...DATOS_LOCAL.precios, ...precios },
  };
}

export async function getDatos(): Promise<Datos> {
  "use cache";
  cacheTag("datos");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    cacheLife("max");
    return DATOS_LOCAL;
  }
  try {
    const res = await fetch(`${url}/rest/v1/rpc/datos_web`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: "{}",
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
    const datos = normalizar(await res.json());
    cacheLife("hours");
    return datos;
  } catch (e) {
    console.error("[datos] Supabase no responde; sirvo el contenido del código.", e);
    cacheLife("minutes");
    return DATOS_LOCAL;
  }
}

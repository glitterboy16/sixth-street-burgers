// Contenido de respaldo, el que está en el código: se usa sin Supabase configurado (desarrollo, exportación a
// GitHub Pages) o si Supabase no responde.
import { carta } from "@/data/carta";
import { products, schedule, site } from "@/data/site";
import type { Datos } from "@/data/datos";

export const DATOS_LOCAL: Datos = {
  local: {
    name: site.name,
    address: site.address,
    postalCode: site.postalCode,
    phone: site.phone,
    instagram: site.instagram,
    mapsUrl: site.mapsUrl,
    geo: site.geo,
  },
  horario: schedule,
  carta,
  precios: Object.fromEntries(products.map((p) => [p.id, p.price])),
};

export async function getDatos(): Promise<Datos> {
  return DATOS_LOCAL;
}

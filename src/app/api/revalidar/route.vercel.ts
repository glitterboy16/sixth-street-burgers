// Refresca el contenido de la web (etiqueta "datos"). La llaman:
//  · Supabase tras cada cambio en la base de datos (trigger private.avisar_web, cabecera x-revalidar con el secreto)
//  · el modo admin de la web tras guardar (Authorization: Bearer <sesión>, solo si el usuario es admin)
// Extensión .vercel.ts: solo existe fuera de la exportación estática (pageExtensions en next.config.ts).
import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

function secretoValido(req: Request) {
  const esperado = Buffer.from(process.env.REVALIDAR_SECRET ?? "");
  const llega = Buffer.from(req.headers.get("x-revalidar") ?? "");
  return esperado.length > 0 && llega.length === esperado.length && timingSafeEqual(llega, esperado);
}

async function esAdmin(req: Request) {
  const token = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return false;
  const res = await fetch(`${url}/rest/v1/rpc/soy_admin`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
  });
  return res.ok && (await res.json()) === true;
}

export async function POST(req: Request) {
  if (!secretoValido(req) && !(await esAdmin(req))) return Response.json({ ok: false }, { status: 401 });
  revalidateTag("datos", { expire: 0 });
  return Response.json({ ok: true });
}

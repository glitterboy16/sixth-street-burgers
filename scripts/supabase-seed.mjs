// Escribe supabase/seed.sql con el contenido que hoy está en el código (src/data/site.ts y src/data/carta.ts).
// Uso: node scripts/supabase-seed.mjs   (Node ≥ 23.6: importa los .ts directamente)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const { site, schedule, products } = await load("src/data/site.ts");
const { carta } = await load("src/data/carta.ts");

const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);
const j = (o) => (o == null ? "null" : `${q(JSON.stringify(o))}::jsonb`);
const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const PORTADA = new Set(products.map((p) => p.id));

const out = [
  "-- Contenido inicial: generado por scripts/supabase-seed.mjs a partir de src/data/{site,carta}.ts",
  "begin;",
  "truncate public.platos, public.grupos, public.categorias, public.horarios, public.ajustes restart identity cascade;",
  "",
  `insert into public.ajustes (nombre, direccion, localidad, isla, codigo_postal, telefono, instagram_usuario, instagram_url, maps_url, latitud, longitud) values (${[
    site.name,
    site.address[0],
    site.address[1],
    site.address[2],
    site.postalCode,
    site.phone,
    site.instagram.handle,
    site.instagram.url,
    site.mapsUrl,
  ]
    .map(q)
    .join(", ")}, ${site.geo.lat}, ${site.geo.lng});`,
  "",
  "insert into public.horarios (dias, abre, cierra, orden) values",
  schedule.map((s, i) => `  ('{${s.days.join(",")}}', ${q(s.open)}, ${q(s.close)}, ${i})`).join(",\n") + ";",
  "",
];

const usados = new Set();
carta.forEach((c, ci) => {
  out.push(
    `insert into public.categorias (id, titulo, nota, tono, compacta, orden) values (${q(c.id)}, ${j(c.titulo)}, ${j(c.nota)}, ${q(c.tone)}, ${Boolean(c.compacta)}, ${ci});`,
  );
  c.grupos.forEach((g, gi) => {
    out.push(`with g as (insert into public.grupos (categoria_id, titulo, orden) values (${q(c.id)}, ${j(g.titulo)}, ${gi}) returning id)`);
    out.push("insert into public.platos (grupo_id, slug, nombre, descripcion, precio, orden) values");
    const filas = g.platos.map((p, pi) => {
      let slug = slugify(p.nombre.es);
      slug = PORTADA.has(slug) && !usados.has(slug) ? slug : null;
      if (slug) usados.add(slug);
      return `  ((select id from g), ${q(slug)}, ${j(p.nombre)}, ${j(p.desc)}, ${p.precio}, ${pi})`;
    });
    out.push(filas.join(",\n") + ";");
  });
  out.push("");
});

const faltan = [...PORTADA].filter((s) => !usados.has(s));
if (faltan.length) throw new Error(`Hamburguesas de portada sin plato en la carta: ${faltan.join(", ")}`);

out.push("commit;", "");
const dest = path.join(root, "supabase/seed.sql");
fs.writeFileSync(dest, out.join("\n"));
const n = carta.reduce((a, c) => a + c.grupos.reduce((b, g) => b + g.platos.length, 0), 0);
console.log(`${dest}: ${carta.length} apartados, ${n} platos, ${schedule.length} tramos de horario`);

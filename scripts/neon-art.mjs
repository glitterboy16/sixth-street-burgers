// Convierte los dibujos de art/neon/*.svg en src/data/neon-art.ts para <NeonArt>.
// Cada SVG es solo trazo, con grupos <g data-tube="cream|red|amber|teal|pink|cheese"> para el color del tubo.
// Uso: node scripts/neon-art.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "art", "neon");
const out = {};

for (const file of readdirSync(dir).filter((f) => f.endsWith(".svg")).sort()) {
  const src = readFileSync(join(dir, file), "utf8");
  const vb = src.match(/viewBox="([^"]+)"/)[1];
  const [, , w, h] = vb.split(/[\s,]+/).map(Number);
  const sw = Number((src.match(/<svg[^>]*stroke-width="([\d.]+)"/) || [])[1] || 5);
  let inner = src
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<title>[\s\S]*?<\/title>|<desc>[\s\S]*?<\/desc>/g, "")
    .replace(/\s(id|class|style)="[^"]*"/g, "")
    .replace(/\s*\n\s*/g, "")
    .trim();
  const classed = inner.replace(/data-tube="(\w+)"/g, 'class="t-$1"');
  const plain = inner.replace(/\sdata-tube="\w+"/g, "");
  out[basename(file, ".svg")] = {
    w,
    h,
    sw,
    // trazo de día: cada elemento con pathLength=1 para dibujarse con stroke-dashoffset
    ink: classed.replace(/<(path|line|polyline|polygon|circle|ellipse|rect)\b/g, '<$1 pathLength="1"'),
    plain,
    lit: classed,
    core: plain.replace(/\sstroke-width="[\d.]+"/g, ""),
  };
}

const ids = Object.keys(out);
const ts = `// Generado por scripts/neon-art.mjs a partir de art/neon/*.svg. No editar a mano.
export type NeonArtId = ${ids.map((i) => JSON.stringify(i)).join(" | ")};
export type NeonArtData = { w: number; h: number; sw: number; ink: string; plain: string; lit: string; core: string };
export const NEON_ART: Record<NeonArtId, NeonArtData> = ${JSON.stringify(out, null, 1)};
`;
writeFileSync(join(root, "src", "data", "neon-art.ts"), ts);
console.log(`neon-art.ts: ${ids.length} dibujos, ${Math.round(ts.length / 1024)} KB`);

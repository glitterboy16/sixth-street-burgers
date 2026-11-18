// Pre-warm the Vercel image optimizer for every <img> variant a phone/desktop will request, in the format each
// browser family negotiates (Safari: WebP-first Accept; Chrome/Android: AVIF-first). Run right after each deploy:
//   node scripts/warm-images.mjs https://sixth-street-burgers.vercel.app [--dry]
const SITE = (process.argv[2] || "https://sixth-street-burgers.vercel.app").replace(/\/$/, "");
const DRY = process.argv.includes("--dry");
const PAGES = ["/", "/en/", "/de/", "/fr/", "/it/", "/carta/", "/en/carta/", "/de/carta/", "/fr/carta/", "/it/carta/"];
const MAX_W = 2048; // widths above this are only requested by 5K desktop screens
const ACCEPT = {
  safari: "image/webp,image/avif,image/jxl,image/heic,image/heic-sequence,video/*;q=0.8,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5",
  chrome: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
};

const urls = new Set();
for (const p of PAGES) {
  const html = await (await fetch(SITE + p)).text();
  for (const m of html.matchAll(/\/_next\/image\/?\?url=[^"\s,]+/g)) {
    const u = m[0].replace(/&amp;/g, "&");
    const w = +(u.match(/[?&]w=(\d+)/) || [])[1];
    if (w >= 640 && w <= MAX_W) urls.add(u);
  }
}
const jobs = [...urls].flatMap((u) => Object.entries(ACCEPT).map(([k, a]) => ({ u, k, a })));
console.log(`${urls.size} variants x ${Object.keys(ACCEPT).length} formats = ${jobs.length} requests`);
if (DRY) process.exit(0);

let miss = 0, i = 0;
const worker = async () => {
  while (i < jobs.length) {
    const { u, k, a } = jobs[i++];
    const t = Date.now();
    const r = await fetch(SITE + u, { headers: { Accept: a } });
    await r.arrayBuffer();
    const c = r.headers.get("x-vercel-cache");
    if (c !== "HIT") miss++;
    console.log(`${String(r.status)} ${c?.padEnd(5)} ${k.padEnd(6)} ${String(Date.now() - t).padStart(5)}ms ${decodeURIComponent(u).slice(0, 90)}`);
  }
};
await Promise.all(Array.from({ length: 4 }, worker));
console.log(`done: ${miss} were not cached yet (now warm)`);

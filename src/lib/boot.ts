// Señales de arranque de la página. La cortina (components/Boot.tsx) espera a que estén las que le tocan
// (fuentes y, en la portada, el primer tramo de la animación del hero) antes de levantarse; así nada entra a medias
// ni cambia de forma a la vista. "frames" llega después: todos los fotogramas del hero descargados.
type Key = "fonts" | "frame" | "frames";

const done = new Set<Key>();
const subs = new Set<() => void>();

export function markReady(k: Key) {
  if (done.has(k)) return;
  done.add(k);
  subs.forEach((f) => f());
}

export const isReady = (k: Key) => done.has(k);

export function onBoot(cb: () => void) {
  subs.add(cb);
  return () => {
    subs.delete(cb);
  };
}

// Progreso real de lo que espera la cortina (0 → 1), para su barra. Solo avanza, nunca retrocede.
let progress = 0;
const psubs = new Set<(p: number) => void>();

export function setBootProgress(p: number) {
  const v = Math.min(1, Math.max(progress, p));
  if (v === progress) return;
  progress = v;
  psubs.forEach((f) => f(v));
}

export function onBootProgress(cb: (p: number) => void) {
  psubs.add(cb);
  cb(progress);
  return () => {
    psubs.delete(cb);
  };
}

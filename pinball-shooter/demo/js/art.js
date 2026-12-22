import { SHEETS } from './sheets.js';

export const PX = 2;
const COMMON = ['fixed', 'common', 'wall'];
const SET = ['stage', 'drum', 'lit', 'set'];

async function image(name) {
  const res = await fetch(`art/${name}.webp`);
  if (!res.ok) throw new Error(`art ${name} ${res.status}`);
  return createImageBitmap(await res.blob());
}

export function createArt() {
  const art = { common: null, sets: {}, pending: {}, version: 0, errors: 0 };
  const retry = (load, wait = 600) => load().catch(() => {
    art.errors += 1;
    return new Promise((r) => setTimeout(r, wait)).then(() => retry(load, Math.min(8000, wait * 2)));
  });
  const common = retry(async () => {
    const [fixed, sheet, wall] = await Promise.all(COMMON.map(image));
    art.common = { fixed, sheet, wall };
    art.version += 1;
  });
  art.loadSet = (n) => {
    art.pending[n] ??= retry(async () => {
      const [stage, drum, lit, sheet] = await Promise.all(SET.map((k) => image(k + n)));
      art.sets[n] = { n, stage, drum, lit, sheet };
      art.version += 1;
    });
    return art.pending[n];
  };
  art.first = Promise.all([common, art.loadSet(1)]).then(() => { setTimeout(() => art.loadSet(2), 1500); });
  return art;
}

export function sprite(g, img, frames, name, x, y, scale = 1) {
  const [sx, sy, w, h, ox, oy] = frames[name];
  g.drawImage(img, sx, sy, w, h, x + ox * scale, y + oy * scale, (w / PX) * scale, (h / PX) * scale);
}

export const frameOf = (k, n) => Math.max(0, Math.min(n - 1, Math.round(k * (n - 1))));
export { SHEETS };

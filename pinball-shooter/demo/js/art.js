import { SHEETS } from './sheets.js';

export const PX = 2;
const COMMON = ['fixed', 'common', 'wall'];
const SET = { 1: ['stage', 'drum', 'lit', 'set'], 2: ['stage', 'fixed', 'lit', 'set'] };

async function image(name, art) {
  const res = await fetch(`art/${name}.webp`);
  if (!res.ok) throw new Error(`art ${name} ${res.status}`);
  const bmp = await createImageBitmap(await res.blob());
  art.done += 1;
  return bmp;
}

export function createArt() {
  const art = { common: null, sets: {}, pending: {}, done: 0, total: COMMON.length + SET[1].length, errors: 0 };
  const retry = (load, wait = 600) => load().catch(() => {
    art.errors += 1;
    return new Promise((r) => setTimeout(r, wait)).then(() => retry(load, Math.min(8000, wait * 2)));
  });
  const common = retry(async () => {
    const [fixed, sheet, wall] = await Promise.all(COMMON.map((k) => image(k, art)));
    art.common = { fixed, sheet, wall };
  });
  art.loadSet = (n) => {
    art.pending[n] ??= retry(async () => {
      const got = await Promise.all(SET[n].map((k) => image(k + n, art)));
      const pics = Object.fromEntries(SET[n].map((k, i) => [k, got[i]]));
      art.sets[n] = { n, stage: pics.stage, fixed: pics.fixed, drum: pics.drum, lit: pics.lit, sheet: pics.set };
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

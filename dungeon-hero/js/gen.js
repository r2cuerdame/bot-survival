import { parseLevel, ELEMS } from './core.js';
import { solveBFS } from './solver.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(r, arr) {
  return arr[Math.floor(r() * arr.length)];
}

export function draftLevel(seed, opts = {}) {
  const r = rng(seed);
  const w = opts.w || 6 + Math.floor(r() * 3);
  const h = opts.h || 5 + Math.floor(r() * 3);
  const grid = [];
  for (let y = 0; y < h; y++) {
    const row = [];
    for (let x = 0; x < w; x++) {
      const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      row.push(border || r() < (opts.wallRate || 0.18) ? '##' : '..');
    }
    grid.push(row);
  }
  const free = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (grid[y][x] === '..') free.push([x, y]);
  for (let i = free.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [free[i], free[j]] = [free[j], free[i]];
  }
  const nMon = opts.mons || 1 + Math.floor(r() * 2);
  const nRune = opts.runes || nMon + 1 + Math.floor(r() * 2);
  const nPrism = r() < (opts.prismRate ?? 0.5) ? 1 : 0;
  const nSkel = opts.skels ?? (r() < (opts.skelRate ?? 0) ? 1 : 0);
  const nCrate = opts.crates ?? (nSkel ? 1 + Math.floor(r() * 2) : r() < (opts.crateRate ?? 0) ? 1 : 0);
  if (free.length < 2 + nMon + nRune + nPrism + nSkel + nCrate) return null;
  const take = () => free.pop();
  const put = ([x, y], t) => { grid[y][x] = t; };
  put(take(), '@.');
  put(take(), '>.');
  for (let i = 0; i < nPrism; i++) put(take(), '%.');
  for (let i = 0; i < nRune; i++) put(take(), `${pick(r, ELEMS).toLowerCase()}${r() < 0.8 ? 1 : 2}`);
  for (let i = 0; i < nMon; i++) put(take(), `${pick(r, ELEMS)}${1 + Math.floor(r() * 3)}`);
  for (let i = 0; i < nSkel; i++) put(take(), `K${1 + Math.floor(r() * 2)}`);
  for (let i = 0; i < nCrate; i++) put(take(), '[]');
  return { id: `g${seed}`, name: `Gen ${seed}`, map: grid.map((row) => row.join(' ')) };
}

export function acceptLevel(def, opts = {}) {
  const lv = parseLevel(def);
  const res = solveBFS(lv, { maxStates: opts.maxStates || 60000, sigCap: 4 });
  if (!res.solvable || res.truncated) return null;
  if (res.min < (opts.minPar || 8) || res.min > (opts.maxPar || 30)) return null;
  if (!res.eventUnique) return null;
  const sig = res.sigs[0];
  if (opts.needCrush && !/crush/.test(sig)) return null;
  if (opts.needSig && !opts.needSig.test(sig)) return null;
  const kinds = (sig.match(/merge|convert|crush/g) || []).length;
  const defeats = (sig.match(/defeat/g) || []).length;
  if (kinds === 0 && defeats < 2) return null;
  return { ...def, par: res.min, solution: res.path, sig };
}

export function generate(seedStart, count, opts = {}) {
  const out = [];
  let tried = 0;
  for (let s = seedStart; out.length < count && tried < (opts.maxTries || 4000); s++, tried++) {
    const d = draftLevel(s, opts);
    if (!d) continue;
    const ok = acceptLevel(d, opts);
    if (ok) out.push(ok);
  }
  return { levels: out, tried };
}

import { COLS, stepItem, lineThrough, clump, rng } from './core.js';

export const LEVELS = {
  novice: { think: 3.4, step: 0.34, slip: 0.35, reach: 3, guard: 0 },
  slow: { think: 3.6, step: 0.36, slip: 0.35, reach: 4, guard: 0.1 },
  calm: { think: 2.6, step: 0.32, slip: 0.3, reach: 4, guard: 0.3 },
  even: { think: 1.7, step: 0.26, slip: 0.18, reach: 5, guard: 0.7 },
  keen: { think: 1.0, step: 0.18, slip: 0.06, reach: 6, guard: 1 }
};

function routes(dc, dr) {
  const h = Array(Math.abs(dc)).fill([Math.sign(dc), 0]);
  const v = Array(Math.abs(dr)).fill([0, Math.sign(dr)]);
  if (!h.length || !v.length) return [[...h, ...v]];
  return [[...h, ...v], [...v, ...h]];
}

export function plan(match, side, level, rand) {
  const base = match.sides[side];
  const cap = match.cap();
  const threat = match.balls
    .filter((b) => (side === 0 ? match.velocity(b) > 0 : match.velocity(b) < 0) && !b.sealed)
    .sort((a, b) => b.items.length - a.items.length)[0];
  let best = null;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < base[c].length; r++) {
    const it = base[c][r];
    if (it.locked) continue;
    if (lineThrough(base, c, r)) {
      const n = clump(base, c, r).length;
      const score = 40 + n * 6 + rand();
      if (!best || score > best.score) best = { score, id: it.id, path: [], hit: true };
      continue;
    }
    for (let dc = -level.reach; dc <= level.reach; dc++) for (let dr = -level.reach; dr <= level.reach; dr++) {
      const len = Math.abs(dc) + Math.abs(dr);
      if (!len || len > level.reach || c + dc < 0 || c + dc >= COLS || r + dr < 0 || r + dr >= cap) continue;
      for (const path of routes(dc, dr)) {
        const cols = base.map((col) => col.slice());
        let at = { c, r };
        let used = 0;
        let score = -1;
        for (const [sc, sr] of path) {
          const next = stepItem(cols, cap, at.c, at.r, sc, sr);
          if (!next) break;
          at = next;
          used++;
          const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
            const o = cols[at.c + a] && cols[at.c + a][at.r + b];
            return o && o.grp && o.k === it.k;
          });
          if (near) { score = 46 - used * 3; break; }
          if (lineThrough(cols, at.c, at.r)) {
            score = 30 + clump(cols, at.c, at.r).length * 6 - used * 3;
            if (threat && Math.abs(at.c - threat.x) < 2.6) score += 12 * level.guard;
            break;
          }
        }
        if (score < 0 && used === path.length) score = (clump(cols, at.c, at.r).length - clump(base, c, r).length) * 4 - used;
        if (score > 0) {
          score += rand() * 4;
          if (!best || score > best.score) best = { score, id: it.id, path: path.slice(0, used), hit: score > 20 };
        }
      }
    }
  }
  return best;
}

export class Rival {
  constructor(match, side, level = LEVELS.even, seed = 1) {
    this.match = match;
    this.side = side;
    this.level = level;
    this.rand = rng(seed * 7919 + side);
    this.wait = 1 + this.rand();
    this.job = null;
  }

  step(dt) {
    if (this.match.over) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    if (this.job) {
      const next = this.job.path.shift();
      if (next && this.match.move(this.side, this.job.id, next[0], next[1])) {
        this.wait = this.level.step;
        return;
      }
      this.job = null;
      this.wait = this.level.think * (0.7 + this.rand() * 0.6);
      return;
    }
    const job = plan(this.match, this.side, this.level, this.rand);
    if (!job || this.rand() < this.level.slip) {
      this.wait = this.level.think * (0.6 + this.rand() * 0.5);
      return;
    }
    if (!job.path.length) {
      this.match.tap(this.side, job.id);
      this.wait = this.level.think * (0.7 + this.rand() * 0.6);
      return;
    }
    this.job = { id: job.id, path: [...job.path] };
    this.wait = this.level.step;
  }
}

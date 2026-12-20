import { Rng, mixSeed, fnv1aString, dailySeed, dsin, dcos } from './rng.js';
import { segCross, pointSegDist, countCrossings, crossingsOfEdges, incidentEdges } from './geometry.js';

export const CANVAS = { w: 1080, h: 1920 };
export const PLAY_RECT = { x: 84, y: 320, w: 912, h: 1280 };
export const D_MIN = 96;
export const TAUT_FACTOR = 1.35;
export const PAR_FACTOR = 0.9;
export const PAR_SLACK = 0.25;
export const CLEARANCE_FACTOR = 0.3;
export const TANGLE_BAND = 0.15;
export const TANGLE_STEPS = 600;

export function gimmickCaps(L) {
  const n = L * (L - 1) / 2;
  return { pins: Math.floor(n / 6), taut: Math.floor(n / 4) };
}

export const STAGES = [
  { seed: 1101, L: 4, opts: { cross: 3, pins: 0, taut: 0 } },
  { seed: 1202, L: 4, opts: { cross: 5, pins: 0, taut: 0 } },
  { seed: 1303, L: 5, opts: { cross: 6, pins: 0, taut: 0 } },
  { seed: 1404, L: 5, opts: { cross: 9, pins: 0, taut: 0 } },
  { seed: 1505, L: 5, opts: { cross: 12, pins: 0, taut: 0 } },
  { seed: 1606, L: 6, opts: { cross: 13, pins: 0, taut: 0 } },
  { seed: 1707, L: 6, opts: { cross: 16, pins: 0, taut: 0 } },
  { seed: 1808, L: 6, opts: { cross: 14, pins: 1, taut: 0 } },
  { seed: 1909, L: 6, opts: { cross: 18, pins: 1, taut: 0 } },
  { seed: 2010, L: 6, opts: { cross: 20, pins: 2, taut: 0 } },
  { seed: 2111, L: 6, opts: { cross: 16, pins: 0, taut: 1 } },
  { seed: 2212, L: 6, opts: { cross: 22, pins: 1, taut: 2 } },
  { seed: 2313, L: 7, opts: { cross: 24, pins: 0, taut: 0 } },
  { seed: 2414, L: 7, opts: { cross: 26, pins: 1, taut: 0 } },
  { seed: 2515, L: 7, opts: { cross: 28, pins: 0, taut: 2 } },
  { seed: 2616, L: 7, opts: { cross: 30, pins: 2, taut: 1 } },
  { seed: 2717, L: 7, opts: { cross: 32, pins: 1, taut: 3 } },
  { seed: 2818, L: 7, opts: { cross: 36, pins: 2, taut: 2 } },
  { seed: 2919, L: 7, opts: { cross: 40, pins: 3, taut: 3 } },
  { seed: 3020, L: 7, opts: { cross: 44, pins: 2, taut: 4 } },
  { seed: 3121, L: 8, opts: { cross: 40, pins: 0, taut: 0 } },
  { seed: 3222, L: 8, opts: { cross: 42, pins: 1, taut: 1 } },
  { seed: 3323, L: 8, opts: { cross: 44, pins: 2, taut: 2 } },
  { seed: 3424, L: 8, opts: { cross: 46, pins: 2, taut: 3 } },
  { seed: 3525, L: 8, opts: { cross: 50, pins: 3, taut: 3 } },
  { seed: 3626, L: 8, opts: { cross: 54, pins: 3, taut: 4 } },
  { seed: 3727, L: 8, opts: { cross: 58, pins: 3, taut: 5 } },
  { seed: 3828, L: 8, opts: { cross: 62, pins: 4, taut: 5 } },
  { seed: 3929, L: 8, opts: { cross: 66, pins: 4, taut: 6 } },
  { seed: 4030, L: 8, opts: { cross: 72, pins: 4, taut: 7 } },
];

export const FREE_CROSS = { 4: 5, 5: 10, 6: 18, 7: 30, 8: 44 };

export function stageParams(stage) {
  return STAGES[Math.max(0, Math.min(STAGES.length - 1, stage - 1))];
}

const DAILY_WEEK = [
  { L: 8, opts: { cross: 52, pins: 3, taut: 5 } },
  { L: 6, opts: { cross: 16, pins: 1, taut: 1 } },
  { L: 6, opts: { cross: 20, pins: 1, taut: 2 } },
  { L: 7, opts: { cross: 26, pins: 1, taut: 2 } },
  { L: 7, opts: { cross: 32, pins: 2, taut: 3 } },
  { L: 7, opts: { cross: 38, pins: 2, taut: 3 } },
  { L: 8, opts: { cross: 44, pins: 2, taut: 4 } },
];
export const DAILY_CURVE_FROM = 20261221;

export function dailyParams(year, month, day) {
  const seed = dailySeed(year, month, day);
  if (year * 10000 + month * 100 + day < DAILY_CURVE_FROM) return { seed, L: 7, opts: { pins: 2, taut: 3 } };
  const w = DAILY_WEEK[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return { seed, L: w.L, opts: { ...w.opts } };
}

function arrangement(rng, L) {
  const th0 = rng.nextFloat() * Math.PI;
  const nx = [], ny = [], cc = [];
  for (let i = 0; i < L; i++) {
    const th = th0 + Math.PI * (i + rng.range(-0.18, 0.18)) / L;
    nx.push(-dsin(th));
    ny.push(dcos(th));
    cc.push(rng.range(-0.5, 0.5));
  }
  const vid = new Int32Array(L * L).fill(-1);
  const xs = [], ys = [];
  for (let i = 0; i < L; i++) {
    for (let j = i + 1; j < L; j++) {
      const det = nx[i] * ny[j] - ny[i] * nx[j];
      vid[i * L + j] = vid[j * L + i] = xs.length;
      xs.push((cc[i] * ny[j] - ny[i] * cc[j]) / det);
      ys.push((nx[i] * cc[j] - cc[i] * nx[j]) / det);
    }
  }
  const edges = [];
  for (let i = 0; i < L; i++) {
    const pts = [];
    for (let j = 0; j < L; j++) {
      if (j === i) continue;
      const v = vid[i * L + j];
      pts.push({ v, t: xs[v] * ny[i] - ys[v] * nx[i] });
    }
    pts.sort((a, b) => a.t - b.t);
    for (let k = 0; k + 1 < pts.length; k++) edges.push([pts[k].v, pts[k + 1].v]);
  }
  return { xs, ys, edges };
}

function bounds(xs, ys) {
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    minx = Math.min(minx, xs[i]); maxx = Math.max(maxx, xs[i]);
    miny = Math.min(miny, ys[i]); maxy = Math.max(maxy, ys[i]);
  }
  return { minx, maxx, miny, maxy };
}

function normalizeInto(xs, ys, inner) {
  const b = bounds(xs, ys);
  const sx = inner.w / Math.max(b.maxx - b.minx, 1e-12);
  const sy = inner.h / Math.max(b.maxy - b.miny, 1e-12);
  for (let i = 0; i < xs.length; i++) {
    xs[i] = inner.x + (xs[i] - b.minx) * sx;
    ys[i] = inner.y + (ys[i] - b.miny) * sy;
  }
}

function minDist(xs, ys) {
  let best = Infinity;
  for (let i = 0; i < xs.length; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      const dx = xs[i] - xs[j], dy = ys[i] - ys[j];
      best = Math.min(best, dx * dx + dy * dy);
    }
  }
  return Math.sqrt(best);
}

function minClearance(xs, ys, edges) {
  let best = Infinity;
  for (let v = 0; v < xs.length; v++) {
    for (const e of edges) {
      if (e[0] === v || e[1] === v) continue;
      best = Math.min(best, pointSegDist(xs[v], ys[v], xs[e[0]], ys[e[0]], xs[e[1]], ys[e[1]]));
    }
  }
  return best;
}

function moveOk(xs, ys, edges, inc, v, px, py, hardClr) {
  for (const ei of inc[v]) {
    const e = edges[ei];
    const w = e[0] === v ? e[1] : e[0];
    const wx = xs[w], wy = ys[w];
    for (let fi = 0; fi < edges.length; fi++) {
      const f = edges[fi];
      if (f[0] === v || f[1] === v || f[0] === w || f[1] === w) continue;
      if (segCross(px, py, wx, wy, xs[f[0]], ys[f[0]], xs[f[1]], ys[f[1]])) return false;
    }
    for (let u = 0; u < xs.length; u++) {
      if (u === v || u === w) continue;
      if (pointSegDist(xs[u], ys[u], px, py, wx, wy) < hardClr) return false;
    }
  }
  for (const f of edges) {
    if (f[0] === v || f[1] === v) continue;
    if (pointSegDist(px, py, xs[f[0]], ys[f[0]], xs[f[1]], ys[f[1]]) < hardClr) return false;
  }
  return true;
}

function relax(xs, ys, edges, inc, inner, dMin, clrNeed, iterations) {
  const n = xs.length;
  const repR = dMin * 1.45;
  const clrR = clrNeed * 1.5;
  const hardClr = 2;
  const x0 = inner.x, x1 = inner.x + inner.w, y0 = inner.y, y1 = inner.y + inner.h;
  const done = () => minDist(xs, ys) >= dMin + 1.5 && minClearance(xs, ys, edges) >= clrNeed + 1.5;
  for (let it = 0; it < iterations; it++) {
    const stepMax = dMin * 0.45 * (1 - 0.75 * it / iterations);
    for (let v = 0; v < n; v++) {
      let fx = 0, fy = 0;
      for (let u = 0; u < n; u++) {
        if (u === v) continue;
        const dx = xs[v] - xs[u], dy = ys[v] - ys[u];
        const d2 = dx * dx + dy * dy;
        if (d2 >= repR * repR) continue;
        const d = Math.max(Math.sqrt(d2), 1e-6);
        const push = (repR - d) / repR;
        fx += dx / d * push;
        fy += dy / d * push;
      }
      for (const f of edges) {
        if (f[0] === v || f[1] === v) continue;
        const ax = xs[f[0]], ay = ys[f[0]], bx = xs[f[1]], by = ys[f[1]];
        const vx = bx - ax, vy = by - ay;
        const len2 = vx * vx + vy * vy;
        let t = len2 > 0 ? ((xs[v] - ax) * vx + (ys[v] - ay) * vy) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = xs[v] - (ax + vx * t), dy = ys[v] - (ay + vy * t);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d >= clrR || d < 1e-9) continue;
        const push = (clrR - d) / clrR * 0.8;
        fx += dx / d * push;
        fy += dy / d * push;
      }
      let mx = fx * stepMax, my = fy * stepMax;
      const ml = Math.sqrt(mx * mx + my * my);
      if (ml < 0.05) continue;
      if (ml > stepMax) {
        mx = mx / ml * stepMax;
        my = my / ml * stepMax;
      }
      for (let tries = 0; tries < 3; tries++) {
        const px = Math.min(x1, Math.max(x0, xs[v] + mx));
        const py = Math.min(y1, Math.max(y0, ys[v] + my));
        if (moveOk(xs, ys, edges, inc, v, px, py, hardClr)) {
          xs[v] = px;
          ys[v] = py;
          break;
        }
        mx *= 0.5;
        my *= 0.5;
      }
    }
    if ((it & 3) === 3 && done()) return true;
  }
  return done();
}

function ellipseSlots(cx, cy, a, b, count, phase) {
  const samples = 720;
  const px = [], py = [], acc = [0];
  for (let i = 0; i <= samples; i++) {
    const t = phase + 6.283185307179586 * i / samples;
    px.push(cx + a * dcos(t));
    py.push(cy + b * dsin(t));
    if (i > 0) {
      const dx = px[i] - px[i - 1], dy = py[i] - py[i - 1];
      acc.push(acc[i - 1] + Math.sqrt(dx * dx + dy * dy));
    }
  }
  const total = acc[samples];
  const out = [];
  let seg = 0;
  for (let s = 0; s < count; s++) {
    const target = total * s / count;
    while (seg < samples - 1 && acc[seg + 1] < target) seg++;
    const span = acc[seg + 1] - acc[seg];
    const f = span > 0 ? (target - acc[seg]) / span : 0;
    out.push({ x: px[seg] + (px[seg + 1] - px[seg]) * f, y: py[seg] + (py[seg + 1] - py[seg]) * f });
  }
  return out;
}

function len(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function serialize(g) {
  const p = (arr) => arr.map((q) => `${q.x},${q.y}`).join(';');
  return [
    g.L, g.nodes,
    g.edges.map((e) => `${e[0]}-${e[1]}`).join(';'),
    p(g.solution), p(g.start),
    g.pins.join(','),
    g.maxLen.map((m) => m.toFixed(3)).join(','),
    g.par,
  ].join('|');
}

function buildSolution(rng, lines, inner, dMin, clrNeed) {
  let best = null;
  let attempts = 0;
  for (; attempts < 40; attempts++) {
    const arr = arrangement(rng, lines);
    const b = bounds(arr.xs, arr.ys);
    const ext = Math.max(b.maxx - b.minx, b.maxy - b.miny);
    if (!(ext > 0) || minDist(arr.xs, arr.ys) < ext * 0.004) continue;
    const xs = new Float64Array(arr.xs), ys = new Float64Array(arr.ys);
    normalizeInto(xs, ys, inner);
    const inc = Array.from({ length: xs.length }, () => []);
    arr.edges.forEach((e, i) => { inc[e[0]].push(i); inc[e[1]].push(i); });
    const ok = relax(xs, ys, arr.edges, inc, inner, dMin, clrNeed, 160);
    const score = Math.min(minDist(xs, ys) / dMin, minClearance(xs, ys, arr.edges) / clrNeed);
    if (!best || score > best.score) best = { xs, ys, edges: arr.edges, score };
    if (ok) break;
  }
  const solution = [];
  for (let i = 0; i < best.xs.length; i++) solution.push({ x: Math.round(best.xs[i]), y: Math.round(best.ys[i]) });
  return { solution, edges: best.edges, attempts: attempts + 1 };
}

function choosePins(rng, solution, edges, count, dMin) {
  const n = solution.length;
  const pins = [];
  if (count <= 0) return pins;
  const adj = Array.from({ length: n }, () => new Set());
  for (const e of edges) { adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); }
  for (const v of rng.shuffle(Array.from({ length: n }, (_, i) => i))) {
    if (pins.length >= count) break;
    if (pins.some((p) => adj[p].has(v) || len(solution[p], solution[v]) < dMin * 3)) continue;
    pins.push(v);
  }
  return pins.sort((a, b) => a - b);
}

function startSlots(rng, rect, inner, solution, pins, freeCount, dMin) {
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const phase = rng.nextFloat() * 6.283185307179586;
  let slots = ellipseSlots(cx, cy, inner.w / 2, inner.h / 2, freeCount + pins.length * 3, phase);
  slots = slots.filter((s) => pins.every((p) => len(s, solution[p]) >= dMin * 1.05));
  if (slots.length > freeCount) {
    const pick = [];
    for (let i = 0; i < freeCount; i++) pick.push(slots[Math.floor(i * slots.length / freeCount)]);
    slots = pick;
  }
  slots = slots.map((s) => ({ x: Math.round(s.x), y: Math.round(s.y) }));
  if (slots.length === freeCount && minDist(slots.map((q) => q.x), slots.map((q) => q.y)) >= dMin) return slots;
  return arcSlots(cx, cy, inner.w / 2, inner.h / 2, freeCount, phase, solution, pins, dMin);
}

function arcSlots(cx, cy, a, b, count, phase, solution, pins, dMin) {
  const samples = 2880;
  const px = [], py = [], acc = [0];
  for (let i = 0; i <= samples; i++) {
    const t = phase + 6.283185307179586 * i / samples;
    px.push(cx + a * dcos(t));
    py.push(cy + b * dsin(t));
  }
  const okAt = (i) => pins.every((p) => len({ x: px[i], y: py[i] }, solution[p]) >= dMin * 1.05);
  for (let i = 1; i <= samples; i++) {
    const step = okAt(i - 1) && okAt(i) ? Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]) : 0;
    acc.push(acc[i - 1] + step);
  }
  const total = acc[samples];
  const out = [];
  let seg = 0;
  for (let s = 0; s < count; s++) {
    const target = total * (s + 0.5) / count;
    while (seg < samples - 1 && acc[seg + 1] < target) seg++;
    const span = acc[seg + 1] - acc[seg];
    const f = span > 0 ? (target - acc[seg]) / span : 0;
    out.push({ x: Math.round(px[seg] + (px[seg + 1] - px[seg]) * f), y: Math.round(py[seg] + (py[seg + 1] - py[seg]) * f) });
  }
  return out;
}

function calmOrder(rect, solution, free, slots) {
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const ang = (q) => Math.atan2((q.y - cy) / rect.h, (q.x - cx) / rect.w);
  const byAng = free.slice().sort((a, b) => ang(solution[a]) - ang(solution[b]) || a - b);
  const m = byAng.length;
  let bestOff = 0, bestCost = Infinity;
  for (let off = 0; off < m; off++) {
    let cost = 0;
    for (let i = 0; i < m; i++) cost += len(slots[(i + off) % m], solution[byAng[i]]);
    if (cost < bestCost) { bestCost = cost; bestOff = off; }
  }
  const perm = new Array(m);
  for (let i = 0; i < m; i++) perm[(i + bestOff) % m] = byAng[i];
  return perm;
}

function tangleToTarget(rng, rect, solution, edges, free, slots, crossTarget, tautCount, pickTaut) {
  const hi = crossTarget + Math.max(1, Math.floor(crossTarget * TANGLE_BAND));
  const place = (perm) => {
    const cand = solution.map((q) => ({ x: q.x, y: q.y }));
    perm.forEach((v, i) => { cand[v] = slots[i]; });
    return cand;
  };
  const evalPerm = (perm) => {
    const cand = place(perm);
    const c = countCrossings(cand, edges);
    const tt = pickTaut(cand);
    const dev = c < crossTarget ? (crossTarget - c) * 2 : c > hi ? c - hi : 0;
    return { perm, cand, c, tt, key: Math.min(tt.placed, tautCount) * 1e6 - dev };
  };
  let cur = evalPerm(calmOrder(rect, solution, free, slots));
  let best = cur;
  const m = free.length;
  for (let t = 0; t < TANGLE_STEPS && m > 1; t++) {
    if (best.key === tautCount * 1e6) break;
    const perm = cur.perm.slice();
    const i = rng.int(m);
    let j = rng.int(m - 1);
    if (j >= i) j++;
    const tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp;
    const nx = evalPerm(perm);
    if (nx.key >= cur.key) cur = nx;
    if (cur.key > best.key) best = cur;
  }
  return { start: best.cand, startCrossings: best.c, maxLen: best.tt.ml };
}

// Solution-guided greedy: repeatedly drop the off-target free kite whose move to
// its solution spot removes the most crossings, until the board is planar.
// Returns the move count (<= number of off-target free kites).
export function greedySolveMoves(start, solution, edges, isPin) {
  const n = start.length;
  const pos = start.map((q) => ({ x: q.x, y: q.y }));
  const inc = incidentEdges(n, edges);
  let left = [];
  for (let i = 0; i < n; i++) if (!isPin[i] && (pos[i].x !== solution[i].x || pos[i].y !== solution[i].y)) left.push(i);
  let total = countCrossings(pos, edges);
  let moves = 0;
  while (total > 0 && left.length) {
    let bestD = Infinity, bestV = -1;
    for (const v of left) {
      const before = crossingsOfEdges(pos, edges, inc[v]);
      const o = pos[v];
      pos[v] = solution[v];
      const d = crossingsOfEdges(pos, edges, inc[v]) - before;
      pos[v] = o;
      if (d < bestD) { bestD = d; bestV = v; }
    }
    pos[bestV] = solution[bestV];
    left = left.filter((x) => x !== bestV);
    total += bestD;
    moves++;
  }
  return moves;
}

export function generate(seed, L, opts = {}) {
  const rect = opts.playRect || PLAY_RECT;
  const dMin = opts.dMin || D_MIN;
  const clrNeed = opts.clearance || dMin * CLEARANCE_FACTOR;
  const lines = Math.max(3, Math.min(9, L | 0));
  const caps = gimmickCaps(lines);
  const pinCount = Math.min(opts.pins || 0, caps.pins);
  const tautCount = Math.min(opts.taut || 0, caps.taut);
  const rng = new Rng(mixSeed(seed, `L${lines}`));
  const m = dMin * 0.5;
  const inner = { x: rect.x + m, y: rect.y + m, w: rect.w - 2 * m, h: rect.h - 2 * m };

  const { solution, edges, attempts } = buildSolution(rng, lines, inner, dMin, clrNeed);
  const n = solution.length;
  const pins = choosePins(rng, solution, edges, pinCount, dMin);
  const isPin = new Uint8Array(n);
  for (const p of pins) isPin[p] = 1;
  const free = [];
  for (let i = 0; i < n; i++) if (!isPin[i]) free.push(i);
  const slots = startSlots(rng, rect, inner, solution, pins, free.length, dMin);

  const target = Math.max(3, Math.ceil(edges.length * 0.6));
  const tautOrder = rng.shuffle(Array.from({ length: edges.length }, (_, i) => i));
  const tautBase = edges.map(([a, b]) => Math.round(Math.max(len(solution[a], solution[b]) * TAUT_FACTOR, dMin * 3) * 1000) / 1000);
  const pickTaut = (cand) => {
    const ml = new Array(edges.length).fill(0);
    let placed = 0;
    if (tautCount <= 0) return { ml, placed };
    const used = new Uint8Array(n);
    for (const ei of tautOrder) {
      if (placed >= tautCount) break;
      const [a, b] = edges[ei];
      if ((isPin[a] && isPin[b]) || used[a] || used[b]) continue;
      if (len(cand[a], cand[b]) <= tautBase[ei]) continue;
      ml[ei] = tautBase[ei];
      used[a] = used[b] = 1;
      placed++;
    }
    return { ml, placed };
  };

  let start = null, startCrossings = -1, maxLen = null;
  const crossTarget = opts.cross > 0 ? Math.max(3, opts.cross | 0) : 0;
  if (crossTarget > 0) {
    ({ start, startCrossings, maxLen } = tangleToTarget(rng, rect, solution, edges, free, slots, crossTarget, tautCount, pickTaut));
  } else {
    let bestKey = -1;
    for (let t = 0; t < 80; t++) {
      const perm = rng.shuffle(free.slice());
      const cand = solution.map((q) => ({ x: q.x, y: q.y }));
      perm.forEach((v, i) => { cand[v] = slots[i % slots.length]; });
      const c = countCrossings(cand, edges);
      const tt = pickTaut(cand);
      const key = Math.min(tt.placed, tautCount) * 100000 + Math.min(c, target) * 10 + (c >= target ? 1 : 0);
      if (key > bestKey) { bestKey = key; start = cand; startCrossings = c; maxLen = tt.ml; }
      if (c >= target && tt.placed >= tautCount) break;
    }
  }

  let k = 0;
  for (let i = 0; i < n; i++) if (!isPin[i] && len(start[i], solution[i]) >= dMin) k++;
  let par = Math.max(1, Math.ceil(k * PAR_FACTOR));
  if (crossTarget > 0) {
    const gm = greedySolveMoves(start, solution, edges, isPin);
    const tautSlack = maxLen.some((v) => v > 0) ? 1 : 0;
    par = Math.max(1, Math.min(par, gm + Math.ceil(gm * PAR_SLACK) + 1 + tautSlack));
  }

  const g = {
    seed: seed >>> 0, L: lines, nodes: n, edges, solution, start, pins,
    maxLen, taut: maxLen.map((v, i) => (v > 0 ? i : -1)).filter((i) => i >= 0),
    par, dMin, playRect: rect, startCrossings, attempts,
  };
  g.hash = fnv1aString(serialize(g));
  return g;
}

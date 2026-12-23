import { lens, place, upright, arm, VIEWS } from '../js/lens.js';
import { near } from '../../one-lap-grow/js/view.js';

const Q = 32;
const G = 2;
const need = { high: 10, open: 0.6 };
const thornAt = (p, x, y, stand) => {
  const c = Math.cos(-p.lean);
  const s = Math.sin(-p.lean);
  const dx = x - p.x;
  const dy = y - p.y;
  const lx = dx * c - dy * s;
  const up = -(dx * s + dy * c) / Math.max(0.02, stand) / p.size;
  if (up < -0.06 || up > 1) return false;
  return Math.abs(lx / p.size) <= 0.46 * Math.pow(1 - Math.max(0, up), 1.15) + 0.03;
};
const nearLine = (P, x, y, w) => P.slice(1).some(([bx, by], i) => {
  const [ax, ay] = P[i];
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < w / 2;
});

function look(W, H, tilt, side, phase) {
  const L = lens(W, H, tilt);
  const row = [];
  for (let k = 0; k < 16; k++) {
    const p = place(L, Q + k + phase, Q);
    p.stand = upright(p.ahead, L.top);
    row.push(p);
  }
  const A = L.top ? null : arm(L, side);
  const bar = H - 14 - 56;
  const covered = (p, x, y) => {
    if (x < 0 || x > W || y < 0 || y > bar) return true;
    if (Math.abs(x - L.x) < 21 * L.u && y > L.y - 48 * L.u && y < L.y) return true;
    if (A && nearLine(A.points, x, y, (A.thick + 5) * L.u)) return true;
    return row.some((o) => o !== p && !L.top && o.y > p.y && o.stand > 0.05 && thornAt(o, x, y, o.stand));
  };
  return row.map((p) => {
    let all = 0;
    let open = 0;
    for (let x = p.x - p.size * 1.2; x < p.x + p.size * 1.2; x += 1 / G) for (let y = p.y - p.size * 1.2; y < p.y + p.size * 1.2; y += 1 / G) {
      if (!thornAt(p, x, y, p.stand)) continue;
      all++;
      if (!covered(p, x, y)) open++;
    }
    const o = row[row.indexOf(p) + 1];
    return { high: p.size * p.stand, open: all ? open / all : 0, gap: o ? Math.hypot(o.x - p.x, o.y - p.y) : 99 };
  });
}

const reach = (list) => {
  let n = 0;
  while (n < list.length && list[n].high >= need.high && list[n].open >= need.open) n++;
  return n;
};

console.log(`every slot filled, worst of phases; readable = ${need.high}px tall and ${need.open * 100}% uncovered`);
for (const [W, H] of [[390, 844], [320, 568]]) for (const [name, tilt] of Object.entries(VIEWS)) for (const side of tilt === null ? ['-'] : ['left', 'right']) {
  const runs = [0.75, 1].map((ph) => look(W, H, tilt, side, ph));
  const list = runs[0].map((_, i) => ({ high: Math.min(...runs.map((r) => r[i].high)), open: Math.min(...runs.map((r) => r[i].open)), gap: Math.min(...runs.map((r) => r[i].gap)) }));
  const n = reach(list);
  console.log(`${W} ${name} ${side.padEnd(5)} readable ${String(n).padStart(2)} slots = ${(n * 0.2778).toFixed(1)}s | far(8) ${list[7].high.toFixed(1)}px | tightest gap ${Math.min(...list.slice(0, 9).map((x) => x.gap)).toFixed(0)}px | open% ${list.slice(0, 12).map((x) => Math.round(x.open * 100)).join(' ')}`);
}
for (const [W, H] of [[390, 844], [320, 568]]) for (const N of [8, 16, 32]) {
  const v = near(W, H, N);
  let n = 0;
  for (let k = 1; k <= N; k++) {
    const a = (k / N) * Math.PI * 2;
    const x = v.cx + Math.sin(a) * (v.R + 13 * v.u);
    const y = v.cy - Math.cos(a) * (v.R + 13 * v.u);
    if (x > W - 4 || x < 4 || y > H - 4) break;
    n = k;
  }
  console.log(`${W} grow top view ${N / 8} bar ring: ${n} of ${N} slots on screen = ${(n * 0.2778).toFixed(1)}s`);
}

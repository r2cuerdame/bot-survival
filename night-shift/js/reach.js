import { W } from './layout.js';

export const MARGIN = { x: 7, top: 9, bottom: 14, body: 10 };
const HEAD = { x: 0.39, y: -0.2, h: 0.32 }, BACK = { x: 0.6, top: 0, bottom: 1.96 }, ARMS = { x: 0.82, top: 0.27, bottom: 1.62 }, WHEELS = { x: 0.82, top: 1.62, bottom: 3.02 };
const PARTS = [BACK, ARMS, WHEELS];

export const over = (r, p, by = 0) => p.x >= r.x - by && p.x <= r.x + r.w + by && p.y >= r.y - by && p.y <= r.y + r.h + by;
export const onBody = (b, p, by = 0) => ((p.x - b.x) / (HEAD.x * b.u + by)) ** 2 + ((p.y - b.y - HEAD.y * b.u) / (HEAD.h * b.u + by)) ** 2 <= 1 || PARTS.some((k) => Math.abs(p.x - b.x) <= k.x * b.u + by && p.y >= b.y + k.top * b.u - by && p.y <= b.y + k.bottom * b.u + by);
export const seatAcross = (L, b) => ({ x: W - b.x - ARMS.x * b.u, y: L.base + MARGIN.bottom + 2, w: ARMS.x * 2 * b.u, h: Math.min(L.H, b.y + WHEELS.bottom * b.u) - L.base - MARGIN.bottom - 2 });

function monitorAt(L, b, p) {
  const near = onBody(b, p, MARGIN.body);
  let best = -1, far = Infinity;
  L.mon.forEach((r, i) => {
    const x = Math.max(r.x - p.x, p.x - r.x - r.w, 0), y = Math.max(r.y - p.y, p.y - r.y - r.h, 0), low = p.y > r.y + r.h;
    if (near ? x || y : x > MARGIN.x || y > (low ? MARGIN.bottom : MARGIN.top)) return;
    if (x + y < far) { far = x + y; best = i; }
  });
  return best;
}

export function hitAt(p, L, b, ringing) {
  if (ringing && over(L.phone, p)) return 'ring';
  if (onBody(b, p)) return 'body';
  const i = monitorAt(L, b, p);
  if (i >= 0) return `mon${i}`;
  const spots = { mug: L.mug, donut: L.donut, keys: b.x > W / 2 ? L.keys : L.keysLeft, bell: L.bell, phone: ringing ? null : L.phone, map: L.map };
  for (const k in spots) if (spots[k] && over(spots[k], p)) return k;
  return over(seatAcross(L, b), p) ? 'seat' : '';
}

export const outline = (b, head = true) => {
  const at = (x, y) => `${(b.x + x * b.u).toFixed(1)} ${(b.y + y * b.u).toFixed(1)}`, r = (x) => (x * b.u).toFixed(1);
  const top = head ? `M${at(-0.2, 0)}C${at(-0.42, -0.16)} ${at(-0.38, -0.47)} ${at(0, -0.47)}C${at(0.38, -0.47)} ${at(0.42, -0.16)} ${at(0.2, 0)}L${at(0.44, 0)}` : `M${at(-0.44, 0.16)}L${at(0.44, 0.16)}`;
  const y = head ? 0.12 : 0.28;
  return `${top}A${r(0.12)} ${r(0.12)} 0 0 1 ${at(0.56, y)}L${at(0.56, 0.3)}C${at(0.72, 0.34)} ${at(0.77, 0.5)} ${at(0.77, 0.7)}L${at(0.8, 1.5)}L${at(0.6, 1.56)}L${at(0.6, 1.94)}L${at(-0.6, 1.94)}L${at(-0.6, 1.56)}L${at(-0.8, 1.5)}L${at(-0.77, 0.7)}C${at(-0.77, 0.5)} ${at(-0.72, 0.34)} ${at(-0.56, 0.3)}L${at(-0.56, y)}A${r(0.12)} ${r(0.12)} 0 0 1 ${at(-0.44, y - 0.12)}Z`;
};

import * as THREE from 'three';
import { mat, box, soft, rod, ball, pill, put, group, rand } from './stuff.js';
import { carton, pile, rack, strips, sheet, coats, locker, drum, column, loops } from './clutter.js';
const { PI, cos, sin } = Math;
const cloth = (c) => mat(c, { roughness: 1 });
function heap(p, x, z, w, h, c = '#55524c') {
  const g = group(p, x, 0, z);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = w * 0.34 * Math.sqrt(i / 9); ball(g, w * 0.27, cloth(c), cos(a) * r, h * (0.62 - i * 0.055), sin(a) * r * 0.8, 1.1, h / w * 0.95, 0.9).rotation.y = a; }
  return g;
}
function plush(p, x, z, w, h) {
  const g = group(p, x, 0, z), C = ['#b3aa9a', '#8d7a68', '#c2b99f', '#77747c'];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = w * 0.42 * Math.sqrt(i / 9), q = group(g, cos(a) * r, h * (0.78 - i * 0.075), sin(a) * r * 0.8); q.rotation.set((rand() - 0.5) * 1.4, a, (rand() - 0.5) * 1.6);
    const m = cloth(C[i % 4]), k = 0.17; ball(q, k, m); ball(q, k * 0.8, m, 0, k * 1.3, 0);
    [-1, 1].forEach((s) => (i % 3 ? ball(q, k * 0.32, m, s * k * 0.6, k * 2, 0, 1, 1, 0.5) : pill(q, k * 0.22, k * 1.1, m, s * k * 0.35, k * 2.5, 0, 0, 0, -s * 0.2)));
  }
  return g;
}
function chairs(p, x, z, n, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry; const seat = mat('#4d4238', { roughness: 0.8 }), iron = mat('#3a3f43', { metalness: 0.5, roughness: 0.5 });
  for (let i = 0; i < n; i++) { const y = i * 0.17, q = group(g, (rand() - 0.5) * 0.04, y, i * 0.02); q.rotation.y = (rand() - 0.5) * 0.12; box(q, 0.42, 0.04, 0.42, seat, 0, 0.45, 0); box(q, 0.42, 0.24, 0.03, seat, 0, 0.82, -0.2); [[-0.19, -0.19, 0.95], [0.19, -0.19, 0.95], [-0.19, 0.19, 0.45], [0.19, 0.19, 0.45]].forEach(([a, b, h]) => rod(q, 0.014, 0.014, h, iron, a, h / 2, b)); }
  return g;
}
function sofa(p, x, z, w, ry = 0, c = '#4a3f38') {
  const g = group(p, x, 0, z); g.rotation.y = ry; const m = cloth(c);
  soft(g, w, 0.42, 0.72, 0.08, m, 0, 0.23, -0.05); soft(g, w, 0.95, 0.24, 0.09, m, 0, 0.5, 0.34); [-1, 1].forEach((s) => soft(g, 0.2, 0.62, 0.76, 0.08, m, s * w / 2, 0.32, -0.02));
  soft(g, w * 0.62, 0.07, 0.5, 0.03, cloth('#5e5a4e'), w * 0.1, 0.98, 0.34, 0.1, 0.05, 0.04); return g;
}
function hamper(p, x, z, w, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry; soft(g, w, 0.55, w * 0.62, 0.05, cloth('#4f4a3d'), 0, 0.42, 0);
  for (let i = 0; i < 6; i++) ball(g, w * 0.2, cloth(['#a9a292', '#6b6872', '#8a7d70'][i % 3]), (i / 5 - 0.5) * w * 0.72, 0.72 + (i % 2) * 0.07, (i % 3 - 1) * 0.08, 1.1, 0.8, 1);
  [-1, 1].forEach((a) => [-1, 1].forEach((b) => ball(g, 0.05, mat('#17171a'), a * w * 0.4, 0.05, b * w * 0.22))); return g;
}
function board(p, x, z, w, h, ry = 0, tilt = 0.1, c = '#5e584c') { const g = group(p, x, 0, z); g.rotation.set(0, ry, 0); const q = group(g); q.rotation.x = -tilt; soft(q, w, h, 0.17, 0.06, cloth(c), 0, h / 2, 0); for (let i = 1; i < 4; i++) box(q, w * 0.96, 0.012, 0.175, cloth('#3f3b33'), 0, h * i / 4, 0); return g; }
function ladder(p, x, z, h, ry = 0) { const g = group(p, x, 0, z); g.rotation.set(-0.12, ry, 0.03); const m = mat('#6b6350', { roughness: 0.7 }); [-0.2, 0.2].forEach((a) => box(g, 0.05, h, 0.04, m, a, h / 2, 0)); for (let y = 0.25; y < h - 0.1; y += 0.28) box(g, 0.4, 0.035, 0.05, m, 0, y, 0); return g; }
const LINEN = ['#a9a292', '#8f8a7c', '#b6ae9d', '#6f6b66', '#7f756a', '#9a958a'];
// clothes on a rail: separate narrow pieces, some as wide as shoulders, some with a hood that reads like a head
function rail(p, x, z, w, top, ry = 0, n = 6, dark = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry; const iron = mat('#3a3f43', { metalness: 0.5, roughness: 0.5 });
  rod(g, 0.018, 0.018, w + 0.1, iron, 0, top, 0, 0, 0, PI / 2); [-1, 1].forEach((s) => { rod(g, 0.018, 0.018, top, iron, s * w / 2, top / 2, 0); box(g, 0.05, 0.04, 0.5, iron, s * w / 2, 0.04, 0); });
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5, len = 0.55 + rand() * 0.6, k = 0.2 + rand() * 0.14, q = group(g, u * w + (rand() - 0.5) * 0.05, top - 0.04, 0), m = cloth(dark ? ['#4a4742', '#3d4146', '#57504a'][i % 3] : LINEN[(i * 5 + (rand() * 3 | 0)) % 6]); q.rotation.y = (rand() - 0.5) * 0.9;
    soft(q, k, len, 0.09, 0.04, m, 0, -0.1 - len / 2, 0); [-1, 1].forEach((s) => pill(q, 0.045, len * 0.45, m, s * (k / 2 + 0.02), -0.18 - len * 0.27, 0, 0, 0, s * 0.12));
    if (i % 3 === 1) ball(q, 0.12, m, 0, -0.02, 0.03, 1, 1.1, 0.8);
  }
  return g;
}
// flat rubbish, never taller than 0.16, so feet may cross it
function litter(p, x0, z0, x1, z1, n) {
  const g = group(p);
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0), a = rand() * 6, t = rand();
    if (t < 0.45) box(g, 0.14 + rand() * 0.14, 0.006, 0.2, cloth(['#b8b2a2', '#8e8878', '#5e5b55'][i % 3]), x, 0.006 + i * 0.0004, z, 0, a).castShadow = false;
    else if (t < 0.65) rod(g, 0.035, 0.035, 0.12, mat(['#6e2f2c', '#7d8790', '#4a5b4a'][i % 3], { metalness: 0.4, roughness: 0.5 }), x, 0.036, z, PI / 2, 0, a);
    else if (t < 0.85) ball(g, 0.11, cloth(LINEN[i % 6]), x, 0.05, z, 1.5, 0.5, 1).rotation.y = a;
    else box(g, 0.2, 0.12, 0.15, cloth('#6a5238'), x, 0.06, z, 0, a);
  }
  return g;
}
// papers, a clock-sized plate, a shelf of jars: x,y,z = left end on the wall, ry = wall facing
function wall(p, x, y, z, w, ry = 0, n = 7) {
  const g = group(p, x, y, z); g.rotation.y = ry;
  for (let i = 0; i < n; i++) box(g, 0.16 + rand() * 0.12, 0.22 + rand() * 0.12, 0.008, cloth(['#8f8a78', '#a39d8b', '#6d6a5e', '#7a5a4c'][i % 4]), rand() * w, (rand() - 0.5) * 0.7, 0.01 + i * 0.002, 0, 0, (rand() - 0.5) * 0.3).castShadow = false;
  box(g, w * 0.7, 0.03, 0.2, cloth('#4a3f33'), w * 0.4, -0.5, 0.1); for (let i = 0; i < 6; i++) rod(g, 0.045, 0.045, 0.12 + rand() * 0.12, mat(LINEN[i % 6], { roughness: 0.4 }), w * 0.12 + i * w * 0.11, -0.4, 0.1);
  return g;
}
// pillows or sacks left on top of something, y = height of the surface
function bundle(p, x, y, z, w, c = '#b3ad9f', ry = 0) { const g = group(p, x, y, z); g.rotation.y = ry; ball(g, w * 0.3, cloth(c), -w * 0.18, w * 0.2, 0, 1.2, 0.75, 1); ball(g, w * 0.28, cloth(c), w * 0.22, w * 0.18, 0.02, 1.1, 0.75, 1); pill(g, w * 0.11, w * 0.42, cloth(c), 0, w * 0.5, 0, 0.2, 0, 0.5); return g; }
export const KIND = { bundle, rail, litter, wall, carton, pile, rack, strips, sheet, coats, locker, drum, column, loops, heap, plush, chairs, sofa, hamper, board, ladder };

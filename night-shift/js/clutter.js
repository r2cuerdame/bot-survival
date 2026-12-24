import * as THREE from 'three';
import { mat, box, soft, rod, ball, pill, ring, put, group, picture, speckle, grime, rand, aside } from './stuff.js';
import { PLAN } from './plan.js';
import { swings } from './ambient.js';
import { SWAP, swapped } from './swap.js';
import { poked } from './senses.js';
import { BOXES } from './boxes.js';

const { PI, sin, cos, max } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CARD = ['#7d6244', '#8a6d4a', '#6a5238', '#5f4c38'];

let vinylMap, clothMaps = {};
const vinyl = () => (vinylMap ||= new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.86, roughness: 0.35, side: THREE.DoubleSide, color: '#aebfb8', map: picture(64, 256, (g, w, h) => { g.fillStyle = '#b9c4bb'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(8, 0, 6, h); g.fillStyle = 'rgba(20,24,20,.35)'; g.fillRect(w - 9, 0, 9, h); grime(g, w, h, 12, 0.8); }) }));
const cloth = (c) => (clothMaps[c] ||= new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, map: picture(128, 192, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.14})`; g.fillRect(rand() * w, 0, 4 + rand() * 12, h); } speckle(g, w, h, 900, 0.16); grime(g, w, h, 12, 0.6); }) }));

function carton(p, x, y, z, w, h, d, ry = 0) {
  const g = group(p, x, y, z); g.rotation.y = ry;
  box(g, w, h, d, mat(CARD[(rand() * 4) | 0], { roughness: 1 }), 0, h / 2, 0);
  box(g, w * 0.14, h * 1.005, d * 1.01, mat('#a08a62', { roughness: 0.8 }), 0, h / 2, 0);
  return g;
}
function pile(p, x, z, w, h, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry;
  let y = 0, k = 0;
  while (y < h - 0.12) { const t = Math.min(h - y, 0.34 + rand() * 0.2), q = w * (1 - k * 0.05); carton(g, (rand() - 0.5) * 0.12, y, (rand() - 0.5) * 0.08, q, t, w * 0.72, (rand() - 0.5) * 0.24); y += t; k++; }
  return g;
}
function rack(p, x, z, w, h, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry;
  const iron = mat('#3c464b', { roughness: 0.55, metalness: 0.5 });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, 0.05, h, 0.05, iron, a * w / 2, h / 2, b * 0.2));
  const n = Math.round(h / 0.5);
  for (let i = 0; i <= n; i++) {
    const y = 0.08 + i * (h - 0.1) / n; box(g, w, 0.035, 0.44, iron, 0, y, 0);
    if (i === n) continue;
    for (let u = -w / 2 + 0.14; u < w / 2 - 0.08;) { const t = 0.16 + rand() * 0.2, s = 0.2 + rand() * 0.2; const kind = rand(); if (kind < 0.62) carton(g, u + t / 2 - 0.05, y + 0.02, 0, t, s, 0.32, (rand() - 0.5) * 0.2); else if (kind < 0.86) rod(g, t * 0.42, t * 0.42, s, mat(['#6e2f2c', '#3f5148', '#7a6f55'][(rand() * 3) | 0], { roughness: 0.6 }), u + t / 2 - 0.05, y + 0.02 + s / 2, 0); u += t + 0.03; }
  }
  return g;
}
function strips(p, x, z, w, top, bottom, ry = 0) {
  const bends = !!p.userData.swings;
  const g = group(p, x, 0, z); g.rotation.y = ry;
  rod(g, 0.025, 0.025, w + 0.2, mat('#4c4f55', { metalness: 0.5, roughness: 0.5 }), 0, top, 0, 0, 0, PI / 2);
  const n = Math.round(w / 0.17);
  for (let i = 0; i < n; i++) { const len = top - bottom - rand() * 0.22; const m = put(g, new THREE.PlaneGeometry(0.19, len, 1, bends ? 10 : 1), vinyl(), -w / 2 + 0.085 + i * w / n, top - len / 2, (i % 2) * 0.03, 0, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.02); m.castShadow = false; m.name = 'loose'; if (bends) m.userData.strip = i; }
  return g;
}
function sheet(p, x, z, w, top, bottom, ry = 0, c = '#8f8b7c') {
  const h = top - bottom, geo = new THREE.PlaneGeometry(w, h, 14, 6), q = geo.attributes.position;
  for (let i = 0; i < q.count; i++) { const k = 0.5 - q.getY(i) / h; q.setZ(i, sin(q.getX(i) * 11 + x * 5) * 0.045 * (0.4 + k)); q.setY(i, q.getY(i) + sin(q.getX(i) * 5 + x) * 0.05 * k); }
  geo.computeVertexNormals();
  return put(p, geo, cloth(c), x, bottom + h / 2, z, 0, ry);
}
function coats(p, x, z, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry;
  const wood = mat('#4a3426', { roughness: 0.8 });
  rod(g, 0.03, 0.04, 1.9, wood, 0, 0.95, 0); rod(g, 0.22, 0.26, 0.05, wood, 0, 0.03, 0);
  pill(g, 0.2, 0.62, mat('#4c4a48', { roughness: 1 }), 0, 1.0, 0.05).scale.z = 0.6;
  ball(g, 0.17, mat('#5c5148', { roughness: 1 }), 0, 1.62, 0.02, 1, 0.8, 1);
  [-1, 1].forEach((s) => pill(g, 0.045, 0.2, mat('#5c5148', { roughness: 1 }), s * 0.1, 1.84, 0, 0, 0, -s * 0.25));
  return g;
}
function locker(p, x, z, w, h, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry;
  box(g, w, h, 0.45, mat('#46565a', { roughness: 0.6, metalness: 0.35 }), 0, h / 2, 0);
  const n = max(1, Math.round(w / 0.36));
  for (let i = 0; i < n; i++) { const x0 = -w / 2 + (i + 0.5) * w / n; box(g, w / n - 0.03, h - 0.1, 0.02, mat('#556a6e', { roughness: 0.55, metalness: 0.35 }), x0, h / 2, 0.23, 0, i === 1 ? 0.12 : 0); for (let k = 0; k < 4; k++) box(g, w / n * 0.5, 0.015, 0.03, mat('#1b2122'), x0, h - 0.22 - k * 0.05, 0.235); }
  carton(g, -0.02, h, 0, w * 0.7, 0.26, 0.34, 0.1);
  return g;
}
function drum(p, x, z, h = 0.9, c = '#4a5b4a') { const g = group(p, x, 0, z), m = mat(c, { roughness: 0.55, metalness: 0.4 }); rod(g, 0.29, 0.29, h, m, 0, h / 2, 0); [0.3, 0.65].forEach((k) => ring(g, 0.292, 0.018, m, 0, h * k, 0, PI / 2)); return g; }
function column(p, x, z, h, r = 0.13) { const m = mat('#5a5650', { roughness: 0.8 }); rod(p, r, r, h, m, x, h / 2, z); [0.35, 1.3, 2.2].forEach((y) => y < h && ring(p, r, 0.03, mat('#3d3a37', { roughness: 0.6, metalness: 0.4 }), x, y, z, PI / 2)); rod(p, 0.045, 0.045, h, mat('#6b4a38', { roughness: 0.6 }), x + r + 0.07, h / 2, z + 0.04); }
function loops(p, a, b, n, sag) { for (let i = 0; i < n; i++) { const o = i * 0.09; put(p, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(a[0], a[1], a[2] + o), V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag - o * 1.6, (a[2] + b[2]) / 2 + o), V(b[0], b[1], b[2] + o)), 14, 0.018, 5), mat(i % 2 ? '#14110f' : '#2b211c', { roughness: 0.7 })); } }

function tin(p, size, at, turn) { box(p, ...size, mat('#6f787d', { roughness: 0.55, metalness: 0.5 }), ...at, ...turn); }
function lint(p, n) { const m = mat('#5c564c', { roughness: 1 }); for (let i = 0; i < n; i++) ball(p, 0.08 + rand() * 0.08, m, -0.75 + rand() * 1.5, 0.05, -3.2 + rand() * 3.6, 1.5, 0.5, 1.2); }
function duct(p, x, z, h, r) { rod(p, r, r, h, mat('#6f787d', { roughness: 0.55, metalness: 0.5 }), x, h / 2, z); }
function toy(p, x, z, r, c) { ball(p, r, mat(c), x, r, z); }
function line(p, y, z) { rod(p, 0.012, 0.012, 6.2, mat('#2a2522'), 0, y, z, 0, 0, PI / 2); }
function counter(p, x, z, ry) {
  const steel = mat('#7b8489', { metalness: 0.65, roughness: 0.4 }), g = group(p, x, 0, z); g.rotation.y = ry;
  box(g, 1.5, 0.05, 0.6, steel, 0, 0.92, 0); box(g, 1.42, 0.7, 0.03, mat('#3f4a4c', { roughness: 0.7 }), 0, 0.5, 0.2); [[-0.7, -0.25], [0.7, -0.25], [-0.7, 0.25], [0.7, 0.25]].forEach(([a, b]) => rod(g, 0.025, 0.025, 0.92, steel, a, 0.46, b));
  rod(g, 0.2, 0.18, 0.34, steel, -0.45, 1.12, 0); rod(g, 0.26, 0.24, 0.46, mat('#59606a', { metalness: 0.6, roughness: 0.45 }), 0.1, 1.18, -0.02); carton(g, 0.52, 0.94, 0, 0.34, 0.4, 0.3, 0.2);
}
function sacks(p, x, z, n) { const steel = mat('#7b8489', { metalness: 0.65, roughness: 0.4 }); for (let i = 0; i < n; i++) { rod(p, 0.012, 0.012, 0.5, steel, x + i * 0.5, 2.72, z); ball(p, 0.16, mat(i % 2 ? '#6a4634' : '#77604a', { roughness: 1 }), x + i * 0.5, 2.38, z, 0.8, 1.35, 0.8); } }
function basket(p, x, z, ry = 0) { const g = group(p, x, 0, z); g.rotation.y = ry; soft(g, 0.85, 0.5, 0.5, 0.05, mat('#6f6552', { roughness: 1 }), 0, 0.42, 0); for (let i = 0; i < 6; i++) ball(g, 0.17, mat(['#77736a', '#4a4650', '#6d5a55'][i % 3], { roughness: 1 }), -0.32 + i * 0.13, 0.7 + (i % 2) * 0.06, (i % 3) * 0.08 - 0.08); }

const felt = (c) => mat(c, { roughness: 1 });
function heap(p, x, z, w, h, c = '#55524c') {
  const g = group(p, x, 0, z);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = w * 0.34 * Math.sqrt(i / 9); ball(g, w * 0.27, felt(c), cos(a) * r, h * (0.62 - i * 0.055), sin(a) * r * 0.8, 1.1, h / w * 0.95, 0.9).rotation.y = a; }
  return g;
}
function plush(p, x, z, w, h) {
  const g = group(p, x, 0, z), C = ['#b3aa9a', '#8d7a68', '#c2b99f', '#77747c'];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = w * 0.42 * Math.sqrt(i / 9), q = group(g, cos(a) * r, h * (0.78 - i * 0.075), sin(a) * r * 0.8); q.rotation.set((rand() - 0.5) * 1.4, a, (rand() - 0.5) * 1.6);
    const m = felt(C[i % 4]), k = 0.17; ball(q, k, m); ball(q, k * 0.8, m, 0, k * 1.3, 0);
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
  const g = group(p, x, 0, z); g.rotation.y = ry; const m = felt(c);
  soft(g, w, 0.42, 0.72, 0.08, m, 0, 0.23, -0.05); soft(g, w, 0.95, 0.24, 0.09, m, 0, 0.5, 0.34); [-1, 1].forEach((s) => soft(g, 0.2, 0.62, 0.76, 0.08, m, s * w / 2, 0.32, -0.02));
  soft(g, w * 0.62, 0.07, 0.5, 0.03, felt('#5e5a4e'), w * 0.1, 0.98, 0.34, 0.1, 0.05, 0.04); return g;
}
function hamper(p, x, z, w, ry = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry; soft(g, w, 0.55, w * 0.62, 0.05, felt('#4f4a3d'), 0, 0.42, 0);
  for (let i = 0; i < 6; i++) ball(g, w * 0.2, felt(['#a9a292', '#6b6872', '#8a7d70'][i % 3]), (i / 5 - 0.5) * w * 0.72, 0.72 + (i % 2) * 0.07, (i % 3 - 1) * 0.08, 1.1, 0.8, 1);
  [-1, 1].forEach((a) => [-1, 1].forEach((b) => ball(g, 0.05, mat('#17171a'), a * w * 0.4, 0.05, b * w * 0.22))); return g;
}
function board(p, x, z, w, h, ry = 0, tilt = 0.1, c = '#5e584c') { const g = group(p, x, 0, z); g.rotation.set(0, ry, 0); const q = group(g); q.rotation.x = -tilt; soft(q, w, h, 0.17, 0.06, felt(c), 0, h / 2, 0); for (let i = 1; i < 4; i++) box(q, w * 0.96, 0.012, 0.175, felt('#3f3b33'), 0, h * i / 4, 0); return g; }
function ladder(p, x, z, h, ry = 0) { const g = group(p, x, 0, z); g.rotation.set(-0.12, ry, 0.03); const m = mat('#6b6350', { roughness: 0.7 }); [-0.2, 0.2].forEach((a) => box(g, 0.05, h, 0.04, m, a, h / 2, 0)); for (let y = 0.25; y < h - 0.1; y += 0.28) box(g, 0.4, 0.035, 0.05, m, 0, y, 0); return g; }
const LINEN = ['#a9a292', '#8f8a7c', '#b6ae9d', '#6f6b66', '#7f756a', '#9a958a'];
function rail(p, x, z, w, top, ry = 0, n = 6, dark = 0) {
  const g = group(p, x, 0, z); g.rotation.y = ry; const iron = mat('#3a3f43', { metalness: 0.5, roughness: 0.5 });
  rod(g, 0.018, 0.018, w + 0.1, iron, 0, top, 0, 0, 0, PI / 2); [-1, 1].forEach((s) => { rod(g, 0.018, 0.018, top, iron, s * w / 2, top / 2, 0); box(g, 0.05, 0.04, 0.5, iron, s * w / 2, 0.04, 0); });
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5, len = 0.55 + rand() * 0.6, k = 0.2 + rand() * 0.14, q = group(g, u * w + (rand() - 0.5) * 0.05, top - 0.04, 0), m = felt(dark ? ['#4a4742', '#3d4146', '#57504a'][i % 3] : LINEN[(i * 5 + (rand() * 3 | 0)) % 6]); q.rotation.y = (rand() - 0.5) * 0.9;
    soft(q, k, len, 0.09, 0.04, m, 0, -0.1 - len / 2, 0); [-1, 1].forEach((s) => pill(q, 0.045, len * 0.45, m, s * (k / 2 + 0.02), -0.18 - len * 0.27, 0, 0, 0, s * 0.12));
    if (i % 3 === 1) ball(q, 0.12, m, 0, -0.02, 0.03, 1, 1.1, 0.8);
  }
  return g;
}
function litter(p, x0, z0, x1, z1, n, skip = []) {
  const g = group(p);
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0), a = rand() * 6, t = rand();
    if (t < 0.45) box(g, 0.14 + rand() * 0.14, 0.006, 0.2, felt(['#b8b2a2', '#8e8878', '#5e5b55'][i % 3]), x, 0.006 + i * 0.0004, z, 0, a).castShadow = false;
    else if (t < 0.65) rod(g, 0.035, 0.035, 0.12, mat(['#6e2f2c', '#7d8790', '#4a5b4a'][i % 3], { metalness: 0.4, roughness: 0.5 }), x, 0.036, z, PI / 2, 0, a);
    else if (t < 0.85) { if (!skip.includes(i)) ball(g, 0.11, felt(LINEN[i % 6]), x, 0.05, z, 1.5, 0.5, 1).rotation.y = a; }
    else box(g, 0.2, 0.12, 0.15, felt('#6a5238'), x, 0.06, z, 0, a);
  }
  return g;
}
function wall(p, x, y, z, w, ry = 0, n = 7) {
  const g = group(p, x, y, z); g.rotation.y = ry;
  for (let i = 0; i < n; i++) box(g, 0.16 + rand() * 0.12, 0.22 + rand() * 0.12, 0.008, felt(['#8f8a78', '#a39d8b', '#6d6a5e', '#7a5a4c'][i % 4]), rand() * w, (rand() - 0.5) * 0.7, 0.01 + i * 0.002, 0, 0, (rand() - 0.5) * 0.3).castShadow = false;
  box(g, w * 0.7, 0.03, 0.2, felt('#4a3f33'), w * 0.4, -0.5, 0.1); for (let i = 0; i < 6; i++) rod(g, 0.045, 0.045, 0.12 + rand() * 0.12, mat(LINEN[i % 6], { roughness: 0.4 }), w * 0.12 + i * w * 0.11, -0.4, 0.1);
  return g;
}
function bundle(p, x, y, z, w, c = '#b3ad9f', ry = 0) { const g = group(p, x, y, z); g.rotation.y = ry; ball(g, w * 0.3, felt(c), -w * 0.18, w * 0.2, 0, 1.2, 0.75, 1); ball(g, w * 0.28, felt(c), w * 0.22, w * 0.18, 0.02, 1.1, 0.75, 1); pill(g, w * 0.11, w * 0.42, felt(c), 0, w * 0.5, 0, 0.2, 0, 0.5); return g; }

function snack(p, x, y, z, ry = 0) {
  const g = group(p, x, y, z); g.rotation.y = ry; const lid = mat('#a58a63', { roughness: 0.9 }), red = mat('#7d2f28', { roughness: 0.8 });
  box(g, 0.46, 0.05, 0.42, lid, -0.1, 0.025, 0, 0, 0.08); box(g, 0.45, 0.05, 0.41, lid, -0.1, 0.078, 0.01, 0, -0.12); box(g, 0.2, 0.004, 0.2, red, -0.1, 0.106, 0.01, 0, -0.12).castShadow = false;
  rod(g, 0.085, 0.062, 0.2, mat('#c9c2b0', { roughness: 0.8 }), 0.25, 0.1, 0.06); rod(g, 0.088, 0.088, 0.02, red, 0.25, 0.2, 0.06); rod(g, 0.008, 0.008, 0.16, mat('#d9d3c4'), 0.27, 0.27, 0.06, 0, 0, -0.2);
  return g;
}

const KIND = { snack,  carton, pile, rack, strips, sheet, coats, locker, drum, column, loops, tin, lint, duct, toy, line, counter, sacks, basket, heap, plush, chairs, sofa, hamper, board, ladder, rail, litter, wall, bundle };

function fuse(root) {
  root.updateMatrixWorld(true);
  const kinds = new Map(), back = root.matrixWorld.clone().invert(), at = new THREE.Matrix4();
  root.traverse((o) => { if (!o.isMesh) return; const key = `${o.material.uuid}/${o.castShadow}/${o.receiveShadow}/${o.name}`; if (!kinds.has(key)) kinds.set(key, []); kinds.get(key).push(o); });
  const out = new THREE.Group(); out.name = root.name; out.userData.strips = [];
  for (const list of kinds.values()) {
    const parts = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(at.multiplyMatrices(back, o.matrixWorld)); });
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
      const all = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * size);
      let i = 0;
      const at = new THREE.BufferAttribute(all, size);
      parts.forEach((g, k) => {
        const a = g.attributes[name].array, strip = list[k].userData.strip;
        all.set(a, i);
        if (name === 'position' && strip !== undefined) out.userData.strips.push({ at, from: i / 3, count: a.length / 3, rest: a, strip });
        i += a.length;
      });
      geo.setAttribute(name, at);
    }
    parts.forEach((g) => g.dispose());
    const m = new THREE.Mesh(geo, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.name = list[0].name;
    out.add(m);
  }
  return out;
}

function unpack(row) {
  row.updateMatrixWorld(true);
  return row.children[0].children[0].children.map((o) => {
    const mesh = fuse(o), size = new THREE.Box3().setFromObject(mesh.children[0]).getSize(V(0, 0, 0)), at = V(0, size.y / 2, 0).applyMatrix4(o.matrixWorld);
    return { mesh, size, at, turn: o.getWorldQuaternion(new THREE.Quaternion()) };
  });
}

export function clutter(scene, id, merge = true) {
  const rows = PLAN[id]?.props;
  if (!rows) return null;
  const g = new THREE.Group(), own = {}; g.name = 'clutter';
  for (const [row, , , kind, ...at] of rows) { const q = group(swapped(id, row) || poked(id, row) ? (own[row] = new THREE.Group()) : g); q.userData.swings = swings(id, row); KIND[kind](q, ...at); }
  const loose = BOXES.on && id === BOXES.id && own[BOXES.row] ? unpack(own[BOXES.row]) : null;
  const one = merge ? fuse(g) : g;
  scene.add(one);
  const base = Object.entries(own).map(([row, q]) => { const m = fuse(q); one.add(m); return [row, m]; });
  one.userData.rows = Object.fromEntries(base); one.userData.loose = loose;
  const sets = Object.entries(SWAP[id] || {}).map(([night, v]) => { const m = aside(() => { const q = new THREE.Group(); v.in.forEach(([kind, ...at]) => KIND[kind](group(q), ...at)); return fuse(q); }); m.visible = false; one.add(m); return [+night, m, v]; });
  one.userData.wear = (night) => { let on = null; for (const [n, m, v] of sets) { m.visible = n === night; if (m.visible) on = v; } for (const [row, m] of base) m.visible = !on?.out.includes(row); return on; };
  return one;
}

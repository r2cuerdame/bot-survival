import * as THREE from 'three';
import { mat, box, soft, rod, ball, pill, ring, put, group, picture, speckle, grime, rand } from './stuff.js';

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
  const g = group(p, x, 0, z); g.rotation.y = ry;
  rod(g, 0.025, 0.025, w + 0.2, mat('#4c4f55', { metalness: 0.5, roughness: 0.5 }), 0, top, 0, 0, 0, PI / 2);
  const n = Math.round(w / 0.17);
  for (let i = 0; i < n; i++) { const len = top - bottom - rand() * 0.22; const m = put(g, new THREE.PlaneGeometry(0.19, len), vinyl(), -w / 2 + 0.085 + i * w / n, top - len / 2, (i % 2) * 0.03, 0, (rand() - 0.5) * 0.35, (rand() - 0.5) * 0.02); m.castShadow = false; m.name = 'loose'; }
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

const LAYOUT = {
  room(p) {
    coats(p, -1.1, -2.35, 0.2); pile(p, -1.75, 1.35, 0.6, 0.95, 0.4); rack(p, 2.75, -1.75, 0.8, 1.7, -PI / 2);
    loops(p, [-3.1, 3.0, -1.2], [2.6, 3.0, -0.4], 3, 0.55); carton(p, 1.3, 0, 1.35, 0.5, 0.36, 0.4, 0.5); ball(p, 0.13, mat('#6a5a7a'), 0.2, 0.13, 1.5);
  },
  hall(p) {
    strips(p, 0.45, -2.05, 1.5, 2.6, 0.25); locker(p, -0.98, 0.35, 0.6, 1.36, PI / 2 - 0.2); pile(p, 1.12, -0.35, 0.5, 1.25, 0.2);
    pile(p, -1.1, -2.7, 0.48, 1.35, 0.1); coats(p, 1.12, -3.3, -0.5); loops(p, [-1.4, 2.75, 0.4], [1.4, 2.8, -0.6], 4, 0.6); column(p, 0.15, -4.4, 2.9, 0.11);
    pile(p, -0.52, 1.12, 0.58, 1.62, 0.25);
  },
  vent(p) {
    const tin = mat('#6f787d', { roughness: 0.55, metalness: 0.5 }), lint = mat('#5c564c', { roughness: 1 });
    box(p, 0.66, 0.86, 0.05, tin, -0.54, 0.43, -1.85, 0, 0.08, 0.02); box(p, 0.76, 0.9, 0.05, tin, 0.48, 0.44, -0.5, 0, -0.1, -0.03);
    box(p, 0.7, 0.5, 0.04, tin, 0.5, 1.12, -1.5, 0.5, 0, 0.2);
    loops(p, [-0.8, 1.28, -0.9], [0.8, 1.28, -0.2], 4, 0.28); loops(p, [-0.8, 1.28, -2.6], [0.8, 1.25, -2.3], 3, 0.42);
    for (let i = 0; i < 9; i++) ball(p, 0.08 + rand() * 0.08, lint, -0.75 + rand() * 1.5, 0.05, -3.2 + rand() * 3.6, 1.5, 0.5, 1.2);
    rod(p, 0.09, 0.09, 1.3, tin, -0.62, 0.65, 0.35); carton(p, -0.42, 0.03, 0.75, 0.34, 0.3, 0.26, 0.4);
  },
  door(p) {
    rack(p, -1.93, 0.72, 0.95, 1.95, 0.32); pile(p, -0.78, 0.72, 0.62, 1.5, 0.3); drum(p, -0.12, 0.86, 0.92); drum(p, 0.42, 1.2, 0.8, '#6e3b30');
    sheet(p, 0.0, 0.62, 0.55, 2.62, 1.12, -0.75, '#5d6256'); column(p, 0.05, -1.7, 3.1); coats(p, 2.75, -1.1, -0.7); pile(p, -0.75, -1.85, 0.6, 1.6, 0); locker(p, 0.55, -1.92, 0.42, 1.9);
    loops(p, [-3.1, 2.9, -0.6], [3.0, 2.7, -1.2], 4, 0.55); carton(p, 2.6, 0, 0.3, 0.6, 0.45, 0.5, 0.3);
  },
  kitchen(p) {
    rack(p, -1.86, 0.55, 0.95, 1.9, 0.36); const steel = mat('#7b8489', { metalness: 0.65, roughness: 0.4 });
    const g = group(p, -0.25, 0, 0.72); g.rotation.y = 0.12; box(g, 1.5, 0.05, 0.6, steel, 0, 0.92, 0); box(g, 1.42, 0.7, 0.03, mat('#3f4a4c', { roughness: 0.7 }), 0, 0.5, 0.2); [[-0.7, -0.25], [0.7, -0.25], [-0.7, 0.25], [0.7, 0.25]].forEach(([x, z]) => rod(g, 0.025, 0.025, 0.92, steel, x, 0.46, z));
    rod(g, 0.2, 0.18, 0.34, steel, -0.45, 1.12, 0); rod(g, 0.26, 0.24, 0.46, mat('#59606a', { metalness: 0.6, roughness: 0.45 }), 0.1, 1.18, -0.02); carton(g, 0.52, 0.94, 0, 0.34, 0.4, 0.3, 0.2);
    sheet(p, 0.3, 0.62, 0.52, 2.6, 0.95, -0.85, '#6f6750'); column(p, 0.85, -1.55, 3.1, 0.1); pile(p, 2.65, -1.7, 0.6, 1.5, 0); drum(p, 2.55, 0.5, 0.8, '#5a5f52');
    loops(p, [-3.1, 2.8, 0.3], [2.4, 2.9, -0.5], 3, 0.5); [-1.5, -1.0, -0.5].forEach((x, i) => { rod(p, 0.012, 0.012, 0.5, steel, x + 0.1, 2.72, 0.4); ball(p, 0.16, mat(i % 2 ? '#6a4634' : '#77604a', { roughness: 1 }), x + 0.1, 2.38, 0.4, 0.8, 1.35, 0.8); });
  },
  laundry(p) {
    rod(p, 0.012, 0.012, 6.2, mat('#2a2522'), 0, 2.35, 0.42, 0, 0, PI / 2);
    sheet(p, 1.3, 0.42, 0.78, 2.34, 0.62, 0.3, '#7f8884'); sheet(p, 2.25, 0.42, 0.36, 2.34, 0.9, 0.3, '#7d6a63'); sheet(p, -0.55, 0.42, 0.62, 2.34, 0.85, 0.35, '#8d8a76');
    rod(p, 0.012, 0.012, 6.2, mat('#2a2522'), 0, 2.45, -1.18, 0, 0, PI / 2); sheet(p, 0.9, -1.2, 0.6, 2.44, 1.3, 0, '#6d7680'); sheet(p, -0.5, -1.2, 0.5, 2.44, 1.35, 0, '#85756b');
    pile(p, 2.85, -1.3, 0.5, 0.9, 0.2); const cart = group(p, 0.95, 0, 0.98); soft(cart, 0.85, 0.5, 0.5, 0.05, mat('#6f6552', { roughness: 1 }), 0, 0.42, 0); for (let i = 0; i < 6; i++) ball(cart, 0.17, mat(['#77736a', '#4a4650', '#6d5a55'][i % 3], { roughness: 1 }), -0.32 + i * 0.13, 0.7 + (i % 2) * 0.06, (i % 3) * 0.08 - 0.08);
    coats(p, -3.0, -0.6, 0.9); drum(p, -1.35, 1.0, 0.7, '#55656a'); loops(p, [-3, 2.9, 0.9], [3, 2.8, 0.2], 3, 0.3);
  }
};

export function clutter(scene, id) {
  if (!LAYOUT[id]) return null;
  const g = group(scene); g.name = 'clutter';
  LAYOUT[id](g);
  return g;
}

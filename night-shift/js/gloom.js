import * as THREE from 'three';
import { mat, ball, rod, group } from './stuff.js';

export const GLOOM = {
  on: true,
  nod: 0.2,
  lump: { size: 1.18, color: '#77746f', until: 0.5, waddle: 0.07, snug: 0.5 },
  jolt: { power: 1, hold: 0.5, fade: 0.33 },
  coat: 0.14,
  eye: 0.05,
  tuck: { ears: -1.5, neck: 0.6, tail: 0.35, tips: 0.5, speed: 9 },
  hall: { key: 0, hemi: 0.15, sky: '#4a6a86', fill: { at: [0.35, 2.6, -0.95], power: 3.0, tint: '#6f93b8' }, bounce: { at: [0.1, 1.8, -2.1], power: 5, tint: '#fff1cf' }, sign: { power: 0.95, at: [0.9, 2.1, 0.3] }, tubes: 0.02, window: 0.4, beam: { power: 1.0, angle: 0.5 } },
  laundry: { key: 0.03, hemi: 0.4, sky: '#4a6a86', fill: { at: [-1.0, 2.6, -1.2], power: 2.2, tint: '#6f93b8' }, sign: { power: 1.4 }, tubes: 0.02, window: 0.4, beam: { power: 1.0, angle: 0.5 } }
};
export const gloomAt = (id, k) => (GLOOM.on && k > 0 && GLOOM[id]) || null;

export const jolted = (u) => (u < 0 ? 0 : GLOOM.jolt.power * Math.max(0, Math.min(1, 1 - (u - GLOOM.jolt.hold) / GLOOM.jolt.fade)));
const WINK = [[0, 0], [0.06, 0.75], [0.16, 0.75], [0.26, 0], [0.44, 0], [0.5, 0.85], [0.6, 0.85], [0.68, 0.15], [0.78, 0.15], [0.84, 1]];
export function wink(t) {
  if (t <= 0) return 0;
  const i = WINK.findIndex(([at]) => at > t);
  if (i < 0) return 1;
  const [a, x] = WINK[i - 1], [b, y] = WINK[i];
  return x + (y - x) * (t - a) / (b - a);
}

let coats, seen = 0;
const held = [];
export function sink(roots, k) {
  if (k <= 0 || !GLOOM.on) return;
  if (seen !== roots.length) { const all = new Set(); roots.forEach((r) => r.traverse((o) => { if (o.material?.color) all.add(o.material); })); coats = [...all]; seen = roots.length; }
  const m = 1 - k * (1 - GLOOM.coat);
  coats.forEach((c, i) => { const h = (held[i] ||= { color: c.color.clone() }); h.color.copy(c.color); h.shine = c.emissiveIntensity; c.color.multiplyScalar(m); c.emissiveIntensity *= 1 - k * (1 - GLOOM.eye); });
  held.on = true;
}
export function lift() { if (held.on) coats.forEach((c, i) => { c.color.copy(held[i].color); c.emissiveIntensity = held[i].shine; }); held.on = false; }

export function makeLump() {
  const root = new THREE.Group(), m = mat(GLOOM.lump.color, { roughness: 1 }), body = group(root);
  rod(body, 0.2, 0.4, 0.82, m, 0, 0.41, 0); ball(body, 0.27, m, 0, 0.88, 0, 1, 0.92, 1); ball(body, 0.2, m, 0.17, 0.62, 0.05, 1, 1.1, 1);
  [0, 1, 2, 3, 4, 5].forEach((i) => ball(body, 0.15, m, Math.cos(i * 1.05) * 0.33, 0.07, Math.sin(i * 1.05) * 0.33, 1.2, 0.6, 1.2));
  root.visible = false; root.scale.setScalar(GLOOM.lump.size);
  return { root, body };
}

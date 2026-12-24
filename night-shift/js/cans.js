import * as THREE from 'three';
import { mat, group, rod } from './stuff.js';

// a string of empty cans, picture only: 'hung' | 'down' | null. It never moves by itself: only animals may move on the screens
export const STRING = {
  on: true,
  vent: { zone: [0.22, 0.17, 0.98, 0.42], tabs: [0.2, 0.8], from: [-0.86, 1.27, 1.05], to: [0.86, 1.27, 0.95], sag: 0.05, at: [0.2, 0.4, 0.6, 0.8], size: 0.62, glow: 0.12, down: [[-0.5, 1.2, 0.5], [-0.3, 1.02, 2.0], [-0.24, 1.2, -0.7], [-0.08, 1.06, 1.2]] },
  door: { zone: [0.64, 0.33, 0.99, 0.6], tabs: [0.06, 0.62], from: [-0.1, 1.95, 0.74], to: [1.5, 1.85, 2.2], sag: 0.3, at: [0.16, 0.34, 0.52, 0.7], size: 1.25, glow: 0.4, down: [[0.1, 1.6, 0.5], [0.42, 1.8, 2.0], [0.72, 1.55, -0.7], [0.4, 1.32, 1.2]] },
  laundry: { zone: [0.455, 0.76, 0.68, 0.99], tabs: [0.63], rise: 0.08, paint: '#fff08a', edge: 0.04, from: [1.32, 0.72, 1.24], to: [1.95, 0.7, 0.95], sag: 0.1, at: [0.4, 0.62, 0.84], size: 0.95, glow: 0.2, down: [[0.68, 0.3, 0.7], [0.9, 0.0, 2.3], [1.19, 0.05, 0.4, 1]] }
};
export const strungAt = (id, u, v) => { const z = STRING.on && STRING[id]?.zone; return !!z && u >= z[0] && u <= z[2] && v >= z[1] && v <= z[3]; };
const PAINT = ['#c8402f', '#e0b23c', '#c8402f', '#3f8f8a'];
const lit = (color, glow, o = {}) => mat(color, { roughness: 0.5, emissive: color, emissiveIntensity: glow, ...o });

function can(parent, i, size, glow) { // stands on y = 0, 0.17 high
  const g = group(parent); g.scale.setScalar(size);
  rod(g, 0.066, 0.066, 0.17, lit('#b9c1c2', glow, { metalness: 0.3 }), 0, 0.085, 0); rod(g, 0.07, 0.07, 0.105, lit(PAINT[i % PAINT.length], glow), 0, 0.085, 0); rod(g, 0.052, 0.052, 0.004, mat('#14181a'), 0, 0.171, 0);
  return g;
}
const cord = (parent, points, r, glow) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 8, r, 5), lit('#cdbb8c', glow, { roughness: 1 })); m.castShadow = true; parent.add(m); return m; };

export function makeCans(id, scene, eye) {
  const S = STRING.on && STRING[id]; if (!S) return null;
  const a = new THREE.Vector3(...S.from), b = new THREE.Vector3(...S.to), at = (u) => a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u - S.sag * 4 * u * (1 - u)), thin = 0.011 * S.size, high = 0.17 * S.size;
  const hung = group(scene), down = group(scene);
  cord(hung, Array.from({ length: 9 }, (_, i) => at(i / 8)), thin, S.glow);
  S.at.forEach((u, i) => { const p = at(u), drop = 0.05 * S.size; rod(hung, thin, thin, drop, lit('#cdbb8c', S.glow, { roughness: 1 }), p.x, p.y - drop / 2, p.z); const c = can(hung, i, S.size, S.glow); c.position.set(p.x, p.y - drop - high, p.z); c.rotation.z = i % 2 ? 0.1 : -0.12; });
  S.down.forEach(([x, z, turn, up], i) => { const c = can(down, i, S.size, S.glow); if (up) { c.position.set(x, 0.012, z); c.rotation.y = turn; return; } c.position.set(x, 0.07 * S.size + (id === 'vent' ? 0.03 : 0.012), z); c.rotation.set(0, turn, Math.PI / 2, 'YXZ'); c.translateY(-high / 2); });
  cord(down, S.down.flatMap(([x, z], i) => [[x - 0.1 * S.size, z + 0.12 * S.size], [x + 0.12 * S.size, z - 0.06 * S.size * (i % 2 ? 1 : -1)]]).map(([x, z]) => new THREE.Vector3(x, id === 'vent' ? 0.04 : 0.024, z)), thin, S.glow);
  const marks = group(scene), tape = new THREE.MeshBasicMaterial({ color: S.paint || '#e6cf62' }), dark = S.edge ? new THREE.MeshBasicMaterial({ color: '#0b0d0e' }) : null;
  S.tabs.forEach((u) => { const m = group(marks); m.position.copy(at(u)); m.position.y += S.rise ?? -0.12 * S.size; m.quaternion.copy(eye.quaternion); m.translateZ(0.1); if (dark) [0.7, -0.7].forEach((turn) => { const back = new THREE.Mesh(new THREE.PlaneGeometry((0.24 + S.edge) * S.size, (0.055 + S.edge) * S.size), dark); back.rotation.z = turn; back.position.z = -0.01; m.add(back); }); [0.7, -0.7].forEach((turn) => { const band = new THREE.Mesh(new THREE.PlaneGeometry(0.24 * S.size, 0.055 * S.size), tape); band.rotation.z = turn; m.add(band); }); });
  hung.visible = down.visible = marks.visible = false;
  return { hung, down, marks, show(state, free = false) { hung.visible = state === 'hung'; down.visible = state === 'down'; marks.visible = free && state !== 'hung'; } };
}
// one string for the whole building: while it hangs somewhere, nothing lies on the floor
export const canState = (bell, rung, cam) => (bell ? (bell.cam === cam ? 'hung' : null) : rung?.cam === cam ? 'down' : null);

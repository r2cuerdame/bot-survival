import * as THREE from 'three';
import { mat } from './stuff.js';

export const MARK = { ink: 0.12, pale: 1.12, self: 0.2 };
let inks, pales;
export function mark(k) {
  if (!inks) {
    if (k <= 0) return;
    const own = (c) => { const m = mat(c, { fur: true }); m.emissive = new THREE.Color('#fff2d8'); m.emissiveIntensity = 0; return { m, base: m.color.clone() }; };
    inks = ['#29262d'].map(own); pales = ['#d8d2c8', '#c9c3b8'].map(own);
  }
  inks.forEach(({ m, base }) => m.color.copy(base).multiplyScalar(1 + (MARK.ink - 1) * k));
  pales.forEach(({ m, base }) => { m.color.copy(base).multiplyScalar(1 + (MARK.pale - 1) * k); m.emissiveIntensity = MARK.self * k; });
}

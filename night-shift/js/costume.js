import * as THREE from 'three';
import { mat, ball, rod, box, soft, ring, group, put } from './stuff.js';
import { makeAnimal } from './cast.js';
import { GLOOM } from './gloom.js';

const { PI, sin } = Math;
const steel = () => mat('#9aa1a6', { metalness: 0.6, roughness: 0.35 });
const tank = () => mat('#8b9298', { roughness: 0.5, metalness: 0.35 });

const OBJECT = {
  pot: { wide: 0.4, top: 0.8, make(g) {
    rod(g, 0.4, 0.38, 0.74, steel(), 0, 0.37, 0); ring(g, 0.4, 0.022, steel(), 0, 0.73, 0, PI / 2);
    rod(g, 0.39, 0.42, 0.05, steel(), 0, 0.77, 0); ball(g, 0.055, mat('#17171a'), 0, 0.84, 0);
    [-1, 1].forEach((s) => ring(g, 0.09, 0.02, steel(), s * 0.43, 0.56, 0));
  } },
  bucket: { wide: 0.26, top: 0.44, make(g) {
    rod(g, 0.27, 0.2, 0.44, mat('#7f8f98', { roughness: 0.5 }), 0, 0.22, 0); ring(g, 0.27, 0.02, mat('#59656c'), 0, 0.44, 0, PI / 2);
  } },
  washer: { wide: 0.4, top: 0.98, make(g) {
    soft(g, 0.8, 0.98, 0.7, 0.05, mat('#c9c9c2', { roughness: 0.4 }), 0, 0.49, 0);
    ring(g, 0.23, 0.045, mat('#7d858c', { metalness: 0.7, roughness: 0.3 }), 0, 0.47, 0.36);
    put(g, new THREE.CircleGeometry(0.21, 28), mat('#12202a', { roughness: 0.1 }), 0, 0.47, 0.365);
    box(g, 0.5, 0.05, 0.02, mat('#4a5257'), -0.05, 0.87, 0.355);
  } },
  hamper: { wide: 0.42, top: 0.84, make(g) {
    soft(g, 0.85, 0.55, 0.53, 0.05, mat('#6a6350', { roughness: 1 }), 0, 0.42, 0);
    for (let i = 0; i < 6; i++) ball(g, 0.17, mat(['#a9a292', '#6b6872', '#8a7d70'][i % 3], { roughness: 1 }), (i / 5 - 0.5) * 0.61, 0.72 + (i % 2) * 0.07, (i % 3 - 1) * 0.08, 1.1, 0.8, 1);
  } },
  gas: { wide: 0.27, top: 1.0, make(g) {
    rod(g, 0.27, 0.27, 0.82, tank(), 0, 0.45, 0); ball(g, 0.27, tank(), 0, 0.86, 0, 1, 0.5, 1);
    rod(g, 0.05, 0.05, 0.12, mat('#8e2a2a'), 0, 1.03, 0); ring(g, 0.17, 0.02, tank(), 0, 1.02, 0, PI / 2);
  } }
};

const SIZE = 1.18, PART = 1.45;

export function makeCostume(kind, size = 1) {
  const root = new THREE.Group(), { wide, top, make } = OBJECT[kind], src = makeAnimal('raccoon'), clue = group(root);
  make(root);
  const ears = src.ears.map((e, i) => {
    const h = group(clue, (i ? 1 : -1) * wide * 0.56, top + 0.07, 0.03);
    e.removeFromParent(); e.position.set(0, 0, 0); e.scale.setScalar(PART); h.add(e);
    return h;
  });
  const tail = src.tail;
  const hold = group(clue); tail.removeFromParent(); tail.position.set(0, 0, 0); tail.scale.setScalar(PART); hold.add(tail);
  tail.children.forEach((o, i) => { if (i % 2 === 0) o.material = mat('#c9c3b8', { fur: true }); });
  root.scale.setScalar(SIZE * size); root.visible = false;
  return {
    root, clue,
    tuck(k) { hold.scale.setScalar(1 - k * (1 - GLOOM.tuck.tail)); ears.forEach((h) => h.scale.setScalar(1 - k * (1 - GLOOM.tuck.tips))); },
    pose(side, flick, lift = 0.12, tilt = 0) {
      const wag = sin(flick * PI) * (0.75 + 0.25 * sin(flick * PI * 5));
      hold.position.set(side * wide * 0.8, lift, 0.12); hold.rotation.z = side * tilt;
      tail.rotation.set(-0.55 * wag, -side * (PI / 2 + 0.1) + 0.18 * wag, 0.3 * wag);
      ears.forEach((h, i) => { h.rotation.z = i ? -0.35 * wag : 0; });
    }
  };
}

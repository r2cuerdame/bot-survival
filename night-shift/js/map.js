import * as THREE from 'three';
import { put, group } from './stuff.js';
import { tongue } from './lang.js';

const { PI, sin } = Math, prints = new Map();
export const PAPER = { w: 0.92, h: 0.72, y: -0.01, z: 1.412 };
export function makeMap(desk) {
  const root = group(desk, 0, PAPER.y - PAPER.h / 2, PAPER.z), geo = new THREE.PlaneGeometry(PAPER.w, PAPER.h, 10, 8), at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) { const v = 0.5 - at.getY(i) / PAPER.h, u = at.getX(i) / PAPER.w; at.setZ(i, 0.05 * v * v + 0.012 * sin(u * 9 + 1) * v); }
  geo.computeVertexNormals();
  const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.colorSpace = THREE.SRGBColorSpace; blank.needsUpdate = true;
  const sheet = put(root, geo, new THREE.MeshStandardMaterial({ map: blank, roughness: 0.95, alphaTest: 0.5, side: THREE.DoubleSide }));
  const rest = root.position.clone(), goal = new THREE.Vector3(), tilt = -0.028;
  let up = false, u = 0, side = 1;
  const load = (id) => prints.get(id) || prints.set(id, (async () => {
    const img = new Image(); img.src = new URL(`../assets/map-${id}.webp`, import.meta.url).href; await img.decode();
    const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
  })()).get(id);
  const print = async () => {
    const id = tongue();
    try { const t = await load(id); if (id === tongue()) sheet.material.map = t; } catch { prints.delete(id); }
  };
  return {
    root, print,
    get up() { return up; },
    get lifted() { return u; },
    toggle(free) { up = !up; if (up) side = free; },
    drop(now) { up = false; if (now) u = 0; },
    frame(dt, L, far) {
      u = Math.max(0, Math.min(1, u + (up ? dt : -dt) / 0.32));
      const k = u * u * (3 - 2 * u), r = L.held, d = PAPER.w * 100 * far / r.w;
      goal.set((r.x + r.w / 2 - L.W / 2) / 100 * d / far, (L.H / 2 - r.y - r.h / 2) / 100 * d / far - desk.position.y, far - d);
      root.position.lerpVectors(rest, goal, k); root.position.x += side * 0.52 * sin(k * PI); root.position.y -= 0.1 * sin(k * PI);
      sheet.material.color.setRGB(0.66 + 0.24 * k, 0.52 + 0.62 * k, 0.36 + 1.24 * k);
      root.rotation.set(-0.12 * sin(k * PI), 0, tilt * (1 - k * 0.6) + side * 0.09 * sin(k * PI));
    }
  };
}

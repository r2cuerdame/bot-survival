import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const geos = new Map();
const share = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };
let seed = 7;
export const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const aside = (make) => { const was = seed, made = make(); seed = was; return made; };

export function picture(w, h, draw, repeat, color = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function speckle(g, w, h, n, alpha, dark = '0,0,0', light = '255,255,255') {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rand() < 0.5 ? dark : light},${rand() * alpha})`;
    const s = 1 + rand() * 3;
    g.fillRect(rand() * w, rand() * h, s, s);
  }
}

export function grime(g, w, h, n = 14, alpha = 0.22) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = rand() * h, r = (0.06 + rand() * 0.22) * w;
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(18,12,8,${alpha * rand()})`); q.addColorStop(1, 'rgba(18,12,8,0)');
    g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

let fluff;
export const fluffMap = () => (fluff ||= picture(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5200, 0.5); }, [3, 3], false));

const mats = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!mats.has(key)) {
    const { fur, ...rest } = o;
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...rest });
    if (fur) { m.bumpMap = fluffMap(); m.bumpScale = 2.2; m.roughness = 1; }
    mats.set(key, m);
  }
  return mats.get(key);
}

export function put(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, m, ...at) => put(p, share(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m, ...at);
export const soft = (p, w, h, d, r, m, ...at) => put(p, share(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 4, r)), m, ...at);
export const rod = (p, a, b, h, m, ...at) => put(p, share(`c${a},${b},${h}`, () => new THREE.CylinderGeometry(a, b, h, 18)), m, ...at);
export const pill = (p, r, h, m, ...at) => put(p, share(`p${r},${h}`, () => new THREE.CapsuleGeometry(r, h, 6, 16)), m, ...at);
export const cone = (p, r, h, m, ...at) => put(p, share(`k${r},${h}`, () => new THREE.ConeGeometry(r, h, 18)), m, ...at);
export const ring = (p, r, t, m, ...at) => put(p, share(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 10, 28)), m, ...at);
export function ball(p, r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const o = put(p, share('s', () => new THREE.SphereGeometry(1, 26, 20)), m, x, y, z);
  o.scale.set(r * sx, r * sy, r * sz);
  return o;
}
export function group(p, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); p?.add(g); return g; }
export const glow = (color, k = 1.6) => mat(color, { emissive: color, emissiveIntensity: k, roughness: 0.5 });

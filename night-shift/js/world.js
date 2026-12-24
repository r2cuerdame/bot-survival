import { say } from './lang.js';
import * as THREE from 'three';
import { mat, glow, glow as glowing, box, soft, rod, ball, pill, ring, cone, put, group, picture, speckle, grime, rand } from './stuff.js';
import { makeProps } from './senses.js';
import { makeTrace } from './trace.js';
import { makeCans } from './cans.js';
import { clutter } from './clutter.js';
import { PLAN } from './plan.js';
import { AMBIENT, sway, spin } from './ambient.js';
import { gloomAt } from './gloom.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { PI, sin, cos } = Math;

const tiles = (a, b, line, n = 4) => picture(512, 512, (g, w, h) => {
  const s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); g.strokeStyle = line; g.lineWidth = 5; g.strokeRect(i * s, j * s, s, s); }
  speckle(g, w, h, 4000, 0.12); grime(g, w, h, 26, 0.5);
}, [1, 1]);

const wallpaint = (up, low, stripe) => picture(512, 512, (g, w, h) => {
  g.fillStyle = up; g.fillRect(0, 0, w, h);
  g.fillStyle = low; g.fillRect(0, h * 0.56, w, h * 0.44);
  g.fillStyle = stripe; g.fillRect(0, h * 0.55, w, h * 0.022);
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + rand() * 0.07})`; g.fillRect(rand() * w, 0, 3 + rand() * 10, h * (0.2 + rand() * 0.6)); }
  speckle(g, w, h, 5200, 0.1); grime(g, w, h, 30, 0.46);
}, [1, 1]);

const surface = (t, rx, ry, o = {}) => { const m = t.clone(); m.repeat.set(rx, ry); m.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: m, roughness: 0.8, ...o }); };

function shell(s, w, d, h, floor, wall, o = {}) {
  const f = put(s, new THREE.PlaneGeometry(w, d), surface(floor, w / 2, d / 2, { roughness: o.wet ?? 0.55 }), 0, 0, 0, -PI / 2); f.castShadow = false;
  const c = put(s, new THREE.PlaneGeometry(w, d), mat('#3b3a40'), 0, h, 0, PI / 2); c.castShadow = false;
  const side = (len, x, z, ry) => { const m = put(s, new THREE.PlaneGeometry(len, h), surface(wall, len / h, 1), x, h / 2, z, 0, ry); m.castShadow = false; box(s, ry % PI ? 0.05 : len, 0.14, ry % PI ? len : 0.05, mat('#2b272c'), x, 0.07, z); return m; };
  side(w, 0, -d / 2, 0); side(d, -w / 2, 0, PI / 2); side(d, w / 2, 0, -PI / 2);
  if (o.front) side(w, 0, d / 2, PI);
}

const EXIT = () => picture(256, 112, (g, w, h) => {
  g.fillStyle = '#0a6b3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9ffe9';
  g.beginPath(); g.arc(70, 26, 11, 0, 7); g.fill();
  g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#d9ffe9';
  g.beginPath(); g.moveTo(66, 42); g.lineTo(58, 66); g.lineTo(78, 80); g.moveTo(58, 66); g.lineTo(44, 90); g.moveTo(36, 56); g.lineTo(62, 46); g.lineTo(86, 58); g.stroke();
  g.beginPath(); g.moveTo(128, 56); g.lineTo(212, 56); g.moveTo(184, 30); g.lineTo(212, 56); g.lineTo(184, 82); g.stroke();
});
let exitMap;
function exitSign(s, x, y, z, ry = 0, flip = false) {
  exitMap ||= EXIT();
  const g = group(s, x, y, z); g.rotation.y = ry;
  soft(g, 0.86, 0.42, 0.09, 0.03, mat('#20242a'));
  const p = put(g, new THREE.PlaneGeometry(0.78, 0.34), new THREE.MeshStandardMaterial({ map: exitMap, emissiveMap: exitMap, emissive: '#ffffff', emissiveIntensity: 1.5 }), 0, 0, 0.05);
  if (flip) p.scale.x = -1, p.material.side = THREE.DoubleSide;
  p.castShadow = false;
  return g;
}

function rig(s, o) {
  s.background = new THREE.Color(o.void || '#050507');
  s.fog = new THREE.FogExp2(o.void || '#050507', o.fog ?? 0.055);
  const hemi = new THREE.HemisphereLight(o.sky || '#7f93b4', o.ground || '#3a2a22', (o.amb ?? 0.55) * 1.5); s.add(hemi);
  const key = new THREE.SpotLight(o.color || '#ffe2b0', o.power ?? 70, 0, o.cone ?? 1.0, o.pen ?? 0.7, 2);
  key.position.set(...o.key); key.target.position.set(...(o.aim || [0, 0, 0]));
  key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.bias = -0.002; key.shadow.normalBias = 0.03; key.shadow.camera.near = 0.3; key.shadow.camera.far = 16;
  s.add(key, key.target);
  const sign = new THREE.PointLight(o.tint || '#38ff9a', (o.tintPower ?? 5) * 0.5, 7, 2); sign.position.set(...o.sign); s.add(sign);
  const fill = new THREE.PointLight(o.fillTint || '#e4f3ea', o.fill[3], 6, 2); fill.position.set(o.fill[0], o.fill[1], o.fill[2]); s.add(fill);
  return { key, sign, hemi, fill, power: key.intensity };
}

const lamp = (s, x, y, z, w = 1.1) => { soft(s, w, 0.09, 0.26, 0.03, mat('#4c4f55'), x, y, z); const t = pill(s, 0.035, w * 0.78, glow('#ffe9c4', 2.4), x, y - 0.07, z, 0, 0, PI / 2); t.castShadow = false; };
const pipe = (s, x, y, z, len, axis = 'x', r = 0.06) => { const p = rod(s, r, r, len, mat('#6b625a', { roughness: 0.5, metalness: 0.5 }), x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? PI / 2 : 0); return p; };
const crate = (s, x, y, z, k = 0.6, ry = 0) => { const g = group(s, x, y, z); g.rotation.y = ry; soft(g, k, k * 0.8, k, 0.02, mat('#8a6a45', { roughness: 0.95 }), 0, k * 0.4, 0); box(g, k * 0.16, k * 0.81, k * 1.01, mat('#b99b6a'), 0, k * 0.4, 0); return g; };

function metalDoor(s, x, z, ry, w = 1.2, h = 2.2, color = '#5b6a72') {
  const g = group(s, x, 0, z); g.rotation.y = ry;
  const frame = mat('#2e3338', { roughness: 0.5, metalness: 0.5 });
  box(g, 0.12, h + 0.1, 0.2, frame, -w / 2 - 0.05, h / 2, 0); box(g, 0.12, h + 0.1, 0.2, frame, w / 2 + 0.05, h / 2, 0); box(g, w + 0.22, 0.12, 0.2, frame, 0, h + 0.05, 0);
  const hinge = group(g, -w / 2, 0, 0);
  const m = mat(color, { roughness: 0.45, metalness: 0.45 });
  soft(hinge, w, h, 0.09, 0.025, m, w / 2, h / 2, 0);
  soft(hinge, w * 0.62, h * 0.3, 0.12, 0.02, mat('#48545b', { roughness: 0.5, metalness: 0.4 }), w / 2, h * 0.26, 0);
  soft(hinge, w * 0.42, 0.3, 0.12, 0.03, mat('#0c1013', { roughness: 0.15 }), w / 2, h * 0.76, 0);
  rod(hinge, 0.03, 0.03, 0.3, mat('#c9b27a', { metalness: 0.8, roughness: 0.3 }), w * 0.86, h * 0.48, 0.1, 0, 0, PI / 2);
  return hinge;
}

const SETS = {
  room(s) {
    const L = rig(s, { key: [0.1, 3.0, 0.3], aim: [0.1, 0, -0.35], color: '#ffc27a', power: 78, cone: 1.02, pen: 0.85, fill: [-1.2, 2.4, 1.4, 2.4], fillTint: '#ffd9b0', sign: [2.4, 2.3, -2], tintPower: 2.6, amb: 0.333, sky: '#6f86a8', ground: '#3a2418', void: '#070506', fog: 0.05 });
    shell(s, 6.4, 5.4, 3.1, tiles('#8d8577', '#a49a88', '#5d564d'), wallpaint('#8fa39a', '#4f6f69', '#2f4744'));
    lamp(s, 0, 3.0, 0, 1.5);
    const hinge = metalDoor(s, 1.9, -2.66, 0, 1.15, 2.1);
    exitSign(s, 1.9, 2.55, -2.62);
    const vent = group(s, -0.35, 2.35, -2.64); box(vent, 1.0, 0.6, 0.08, mat('#3c4248', { metalness: 0.5, roughness: 0.5 })); for (let i = 0; i < 6; i++) box(vent, 0.86, 0.035, 0.06, mat('#808890', { metalness: 0.6, roughness: 0.4 }), 0, -0.21 + i * 0.085, 0.05, 0.5);
    const bunk = group(s, -2.5, 0, -1.5);
    const iron = mat('#38424c', { roughness: 0.45, metalness: 0.5 });
    [[-0.45, -0.95], [0.45, -0.95], [-0.45, 0.95], [0.45, 0.95]].forEach(([x, z]) => rod(bunk, 0.035, 0.035, 1.9, iron, x, 0.95, z));
    [0.42, 1.32].forEach((y, i) => { box(bunk, 0.95, 0.06, 1.95, iron, 0, y, 0); soft(bunk, 0.9, 0.16, 1.86, 0.07, mat('#cfc6b2', { roughness: 1 }), 0, y + 0.1, 0); soft(bunk, 0.93, 0.12, 1.1, 0.05, mat(i ? '#7a4c55' : '#4a6284', { roughness: 1 }), 0, y + 0.17, 0.32); soft(bunk, 0.6, 0.13, 0.34, 0.06, mat('#e9e3d2'), 0, y + 0.22, -0.7); });
    const rug = put(s, new THREE.CircleGeometry(1.25, 40), new THREE.MeshStandardMaterial({ roughness: 1, map: picture(256, 256, (g) => { ['#7a3f46', '#d0b98a', '#7a3f46', '#3f5f6b', '#d0b98a', '#3f5f6b'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, 128 - i * 21, 0, 7); g.fill(); }); speckle(g, 256, 256, 3000, 0.2); }) }), 0.3, 0.012, 0.2, -PI / 2); rug.castShadow = false;
    soft(s, 0.95, 0.07, 0.7, 0.03, mat('#7d5a3d'), 2.4, 0.62, 0.3); [[2.0, 0.05], [2.8, 0.05], [2.0, 0.55], [2.8, 0.55]].forEach(([x, z]) => rod(s, 0.03, 0.03, 0.6, mat('#5a3f2b'), x, 0.3, z));
    rod(s, 0.14, 0.1, 0.07, mat('#c9c2b2'), 2.25, 0.69, 0.25); ball(s, 0.17, mat('#b5483f', { roughness: 0.4 }), -0.9, 0.17, 1.2);
    [['#d9a94c', 0], ['#5f8f86', 1], ['#b5483f', 2]].forEach(([c, i]) => soft(s, 0.24, 0.24, 0.24, 0.02, mat(c), -1.5 + i * 0.27, 0.12, 0.75 + (i % 2) * 0.1, 0, i));
    pipe(s, 0, 2.85, -2.5, 6.4, 'x', 0.05); pipe(s, 3.1, 1.5, -2.3, 3, 'y', 0.05);
    const tally = put(s, new THREE.PlaneGeometry(1.9, 1.06), new THREE.MeshStandardMaterial({ transparent: true, roughness: 1 }), 3.17, 1.75, -0.75, 0, -PI / 2); tally.castShadow = false;
    return { L, hinge, tally, eye: [-2.3, 2.75, 2.85], aim: [0.35, 0.5, -0.65], fov: 60, slots: [V(-0.95, 0, -0.6), V(0.5, 0, 0.4), V(0.85, 0, -1.25), V(1.75, 0, -0.55)] };
  },
  hall(s) {
    const L = rig(s, { key: [0, 2.75, -0.8], aim: [0, 0, -0.4], color: '#d8ecdf', power: 40, cone: 0.92, pen: 0.8, fill: [0, 2.2, 1.8, 5], fillTint: '#cfe6da', sign: [0.9, 2.1, 1.0], tintPower: 2.2, amb: 0.213, sky: '#7fa0a8', ground: '#2a1f1c', void: '#040607', fog: 0.06 });
    shell(s, 2.9, 11, 2.9, tiles('#6d6a66', '#857f74', '#474440'), wallpaint('#8a8f86', '#5c4a4a', '#392b2c'), { wet: 0.32, front: true });
    [-3.6, -0.8, 2].forEach((z) => lamp(s, 0, 2.83, z));
    [-4, -1.7, 0.6].forEach((z, i) => { metalDoor(s, -1.42, z, PI / 2, 1.0, 2.05, i % 2 ? '#6a5a54' : '#5b6a72'); if (i !== 1) metalDoor(s, 1.42, z - 0.4, -PI / 2, 1.0, 2.05); });
    pipe(s, -1.2, 2.65, 0, 11, 'z', 0.07); pipe(s, -1.02, 2.72, 0, 11, 'z', 0.04);
    exitSign(s, 0.78, 2.28, 0.75, 0);
    const cart = group(s, 1.05, 0, -1.9); soft(cart, 0.5, 0.06, 0.8, 0.02, mat('#8b9299', { metalness: 0.7, roughness: 0.3 }), 0, 0.75, 0); soft(cart, 0.5, 0.06, 0.8, 0.02, mat('#8b9299', { metalness: 0.7, roughness: 0.3 }), 0, 0.3, 0); [[-0.2, -0.35], [0.2, -0.35], [-0.2, 0.35], [0.2, 0.35]].forEach(([x, z]) => rod(cart, 0.02, 0.02, 0.8, mat('#5a6066'), x, 0.42, z)); soft(cart, 0.4, 0.2, 0.55, 0.05, mat('#d8d2c2'), 0, 0.88, 0);
    return { L, eye: [-1.0, 2.6, 3.7], aim: [0.15, 0.7, -0.6], fov: 58, roll: -0.07, path: [V(-0.45, 0, -3.8), V(0.4, 0, -2.6), V(0.45, 0, -1.6), V(-0.35, 0, -0.75), V(0.05, 0, 0.6), V(1.05, 0, 1.8)] };
  },
  vent(s) {
    const L = rig(s, { key: [0.2, 1.05, 1.6], aim: [0, 0.2, -2.5], color: '#bcd8ff', power: 19, cone: 0.95, pen: 0.8, fill: [0.2, 1.0, 0.7, 1.5], fillTint: '#c2dcff', sign: [0, 1.0, -4.5], tint: '#ff6a30', tintPower: 10, amb: 0.227, sky: '#6f8fb4', ground: '#241a18', void: '#04060a', fog: 0.1 });
    const metal = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.55, color: '#8c959d', map: picture(256, 256, (g, w, h) => { g.fillStyle = '#b8bec4'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3200, 0.16); grime(g, w, h, 24, 0.6); }, [1, 1]) });
    const wide = 1.75, tall = 1.32;
    for (let i = 0; i < 8; i++) {
      const z = 2.6 - i * 1.2;
      [[0, 0, wide, 0.05], [0, tall, wide, 0.05], [-wide / 2, tall / 2, 0.05, tall], [wide / 2, tall / 2, 0.05, tall]].forEach(([x, y, w, h]) => { box(s, w, h, 1.19, metal, x, y, z).castShadow = false; });
      const rib = mat('#596168', { metalness: 0.6, roughness: 0.4 });
      box(s, wide, 0.07, 0.07, rib, 0, 0.03, z + 0.6); box(s, wide, 0.07, 0.07, rib, 0, tall - 0.03, z + 0.6); box(s, 0.07, tall, 0.07, rib, -wide / 2 + 0.03, tall / 2, z + 0.6); box(s, 0.07, tall, 0.07, rib, wide / 2 - 0.03, tall / 2, z + 0.6);
      for (let k = 0; k < 4; k++) ball(s, 0.022, rib, -0.6 + k * 0.4, 0.075, z + 0.6);
    }
    const W = AMBIENT.vent.fan, mount = group(s, ...W.at); mount.rotation.y = W.face; mount.scale.setScalar(W.size);
    put(mount, new THREE.CircleGeometry(0.6, 32), mat('#050608'), 0, 0, 0.01).castShadow = false; ring(mount, 0.6, 0.06, mat('#454d53', { metalness: 0.3, roughness: 0.7 }), 0, 0, 0.05);
    const fan = group(mount, 0, 0, 0.05); for (let i = 0; i < 5; i++) { const b = group(fan); b.rotation.z = i / 5 * PI * 2; soft(b, 0.2, 0.46, 0.03, 0.01, mat('#4f585f', { roughness: 0.8 }), 0, 0.31, 0, 0.5).castShadow = false; } ball(fan, 0.1, mat('#2b3035'), 0, 0, 0.02);
    const glare = put(s, new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ color: '#7a3a22' }), 0, tall / 2, -5.7); glare.castShadow = false;
    return { L, fan, crawl: true, eye: [-0.52, 1.13, 2.35], aim: [0.12, 0.35, -1.2], fov: 66, roll: 0.1, path: [V(-0.4, 0.03, -3.7), V(-0.36, 0.03, -2.7), V(0.36, 0.03, -1.85), V(0.36, 0.03, -1.1), V(-0.3, 0.03, -0.45), V(0.0, 0.03, 0.5), V(0.62, 0.03, 1.6)] };
  },
  door(s) {
    const L = rig(s, { key: [0.6, 3.0, 0.9], aim: [0.5, 0, -0.5], color: '#ffdca6', power: 46, cone: 0.86, pen: 0.85, fill: [-1.7, 2.1, 1.3, 5], fillTint: '#c8d6e8', sign: [1.6, 2.4, -1.4], tintPower: 4.4, amb: 0.24, sky: '#7488a8', ground: '#2a1c18', void: '#050608', fog: 0.055 });
    shell(s, 6.4, 4.4, 3.1, tiles('#5e6166', '#74777a', '#3c3f42'), wallpaint('#7d8a93', '#3f4c57', '#c9a53a'));
    lamp(s, 1, 3.02, 0.2);
    const hinge = metalDoor(s, 1.7, -2.15, 0, 1.5, 2.35, '#7a4038');
    const moon = put(s, new THREE.PlaneGeometry(1.5, 2.35), new THREE.MeshBasicMaterial({ color: '#33507c' }), 1.7, 1.17, -2.185); moon.castShadow = false;
    exitSign(s, 1.7, 2.75, -2.1);
    crate(s, -2.4, 0, -1.6, 0.8, 0.2); crate(s, -1.6, 0, -1.75, 0.6, -0.2); crate(s, -2.35, 0.64, -1.6, 0.55, 0.5);
    rod(s, 0.3, 0.26, 0.75, mat('#4a5b4a', { roughness: 0.5, metalness: 0.4 }), 2.85, 0.38, -1.7);
    box(s, 1.7, 0.012, 0.9, mat('#1c1c20'), 1.7, 0.008, -1.55);
    pipe(s, 0, 2.8, -2.05, 6.4, 'x', 0.07); pipe(s, 0.45, 1.4, -2.08, 2.8, 'y', 0.05);
    return { L, hinge, eye: [-2.75, 2.8, 2.05], aim: [0.55, 0.65, -0.85], fov: 60, roll: 0.08, path: [V(-3.3, 0, 0.2), V(-1.5, 0, -0.35), V(-0.1, 0, 0.1), V(1.1, 0, -0.75), V(1.7, 0, -1.9)] };
  },
  kitchen(s) {
    const L = rig(s, { key: [-0.4, 3.0, -0.3], aim: [0.1, 0, -0.7], color: '#ffc878', power: 44, cone: 1.0, pen: 0.85, fill: [-2.2, 2.2, 0.9, 2.6], fillTint: '#ffe2bd', sign: [2.6, 2.2, -0.6], tintPower: 3.4, amb: 0.24, sky: '#8a8466', ground: '#2e2018', void: '#070604', fog: 0.055 });
    shell(s, 6.4, 4.4, 3.1, tiles('#c9c4b6', '#4a4a4c', '#2f2f31'), wallpaint('#c7bfa8', '#9fb3aa', '#6a7f78'));
    lamp(s, -0.4, 3.02, 0.2);
    const steel = mat('#a3abb0', { metalness: 0.75, roughness: 0.3 });
    soft(s, 3.6, 0.09, 0.8, 0.02, steel, -0.9, 0.95, -1.75); soft(s, 3.5, 0.9, 0.72, 0.02, mat('#6d7a7c', { roughness: 0.5 }), -0.9, 0.46, -1.78);
    rod(s, 0.32, 0.3, 0.42, steel, -1.9, 1.2, -1.75); rod(s, 0.22, 0.2, 0.26, mat('#8e2a2a', { roughness: 0.35 }), -1.1, 1.12, -1.7);
    pipe(s, -0.9, 2.2, -1.9, 3.2, 'x', 0.025); for (let i = 0; i < 6; i++) { const p = group(s, -2.2 + i * 0.52, 1.95, -1.88); rod(p, 0.17 - (i % 3) * 0.03, 0.15, 0.06, mat('#2c2c30', { metalness: 0.6, roughness: 0.4 }), 0, -0.2, 0, PI / 2); rod(p, 0.014, 0.014, 0.3, steel, 0, 0.05, 0); }
    soft(s, 0.95, 1.95, 0.8, 0.06, mat('#d6d3c8', { roughness: 0.35 }), 1.75, 0.98, -1.75); rod(s, 0.018, 0.018, 0.5, steel, 1.4, 1.2, -1.32);
    exitSign(s, 2.72, 2.4, -2.1);
    return { L, eye: [-2.8, 2.85, 2.0], aim: [0.2, 0.6, -0.8], fov: 60, roll: -0.08, path: [V(-3.3, 0, -0.4), V(-1.6, 0, -0.75), V(-0.2, 0, -0.3), V(1.4, 0, -0.6), V(3.2, 0, -0.9)] };
  },
  laundry(s) {
    const L = rig(s, { key: [0.2, 3.0, -0.35], aim: [-0.2, 0, -0.6], color: '#cfe6ff', power: 46, cone: 1.05, pen: 0.85, fill: [2.2, 1.6, 1.2, 2.6], fillTint: '#cfe2ee', sign: [-2.5, 2.2, -0.7], tintPower: 3.6, amb: 0.24, sky: '#6d8a9c', ground: '#1e2426', void: '#04070a', fog: 0.055 });
    shell(s, 6.4, 4.4, 3.1, tiles('#8fa9ae', '#b5c4c4', '#5d7074'), wallpaint('#b9c4c2', '#6f8f95', '#3f5b60'));
    lamp(s, 0.4, 3.02, 0.2);
    const drums = [];
    for (let i = 0; i < 4; i++) { const g = group(s, -0.9 + i * 0.98, 0, -1.72); soft(g, 0.92, 1.15, 0.8, 0.05, mat('#dcdcd6', { roughness: 0.35 }), 0, 0.58, 0); ring(g, 0.27, 0.05, mat('#7d858c', { metalness: 0.7, roughness: 0.3 }), 0, 0.55, 0.41); const d = put(g, new THREE.CircleGeometry(0.25, 28), mat('#12202a', { roughness: 0.1 }), 0, 0.55, 0.415); d.castShadow = false; const c = group(g, 0, 0.55, 0.42); soft(c, 0.24, 0.1, 0.02, 0.008, mat(['#b5483f', '#d9d2c2', '#4a6284', '#d9a94c'][i]), 0.05, -0.1, 0); drums.push(c); }
    soft(s, 0.75, 0.6, 0.55, 0.05, mat('#c98f4a', { roughness: 1 }), 2.2, 0.3, 0.7); for (let i = 0; i < 5; i++) ball(s, 0.2, mat(i % 2 ? '#d9d2c2' : '#3b3742', { roughness: 1 }), 2.0 + i * 0.1, 0.62 + (i % 2) * 0.08, 0.6 + (i % 3) * 0.1);
    const chute = group(s, -2.5, 0.95, -2.12); box(chute, 1.05, 1.2, 0.12, mat('#3c4248', { metalness: 0.5, roughness: 0.4 })); box(chute, 0.85, 1.0, 0.14, mat('#050507'), 0, 0, 0.01);
    exitSign(s, -2.5, 2.1, -2.1, 0, true);
    return { L, drums, eye: [2.75, 1.75, 2.1], aim: [-0.4, 0.75, -0.8], fov: 60, roll: 0.06, path: [V(3.3, 0, -0.2), V(1.7, 0, -0.6), V(0.2, 0, -0.2), V(-1.4, 0, -0.7), V(-2.5, 0.2, -1.9)] };
  },
  stairs(s) {
    const L = rig(s, { key: [0.3, 4.2, 1.4], aim: [0, 0.6, -1], fill: [-1.2, 2.6, 2.2, 6], power: 74, cone: 0.95, sign: [1.7, 3.1, -2.2], amb: 0.4 });
    shell(s, 5, 6, 4.6, tiles('#6d6a66', '#7c776e', '#474440'), wallpaint('#9a8f7e', '#6b5648', '#3f3128'));
    const step = mat('#8a857b', { roughness: 0.9 });
    for (let i = 0; i < 9; i++) { box(s, 2.3, 0.2 * (i + 1), 0.36, step, 0.4, 0.1 * (i + 1), 0.6 - i * 0.36); box(s, 2.3, 0.03, 0.05, mat('#c9a53a'), 0.4, 0.2 * (i + 1) + 0.005, 0.76 - i * 0.36); }
    box(s, 4.9, 1.8, 0.8, step, 0, 0.9, -2.6);
    for (let i = 0; i < 5; i++) rod(s, 0.022, 0.022, 0.95, mat('#38424c'), -0.75, 0.75 + i * 0.4, 0.5 - i * 0.72);
    const rail = rod(s, 0.035, 0.035, 3.5, mat('#8e2a2a', { roughness: 0.4 }), -0.75, 2.02, -0.95); rail.rotation.x = -1.07;
    metalDoor(s, 1.6, -2.9, 0, 0.1, 0.1);
    exitSign(s, 1.6, 3.6, -2.94);
    return { L, eye: [-2.1, 3.7, 2.75], aim: [0.35, 0.95, -0.7], fov: 58, path: [V(-1.6, 0, 2.6), V(0.2, 0, 1.4), V(0.5, 0.85, -0.55), V(0.5, 1.8, -2.3), V(2.6, 1.8, -2.5)] };
  },
  storage(s) {
    const L = rig(s, { key: [0, 3.0, 0.3], aim: [0, 0, -0.5], fill: [-2.0, 2.2, 1.1, 8], color: '#ffc98a', power: 46, cone: 1.05, sign: [2.6, 2.2, -0.8], amb: 0.4 });
    shell(s, 6.4, 5, 3.1, tiles('#5d564d', '#6b6358', '#3b362f'), wallpaint('#7f7464', '#5a4f42', '#2f2a24'));
    lamp(s, 0, 3.02, 0);
    [-1.9, 0.4].forEach((x, k) => { const g = group(s, x, 0, -2.1); [0.3, 1.0, 1.7].forEach((y, i) => { box(g, 1.9, 0.05, 0.6, mat('#4b5a63', { metalness: 0.4, roughness: 0.5 }), 0, y, 0); for (let n = 0; n < 3; n++) if ((n + i + k) % 4) crate(g, -0.6 + n * 0.6, y + 0.03, 0, 0.44, n * 0.2); else ball(g, 0.19, mat('#c9b49c', { fur: true }), -0.6 + n * 0.6, y + 0.22, 0); }); [-0.93, 0.93].forEach((q) => rod(g, 0.025, 0.025, 2.1, mat('#38424c'), q, 1.05, 0.28)); });
    crate(s, 2.4, 0, 1.2, 0.8, 0.4); crate(s, -2.4, 0, 0.9, 0.7, 0.1);
    exitSign(s, 2.5, 2.4, -2.4);
    return { L, eye: [-2.6, 2.75, 2.4], aim: [0.3, 0.55, -0.9], fov: 60, path: [V(-3.3, 0, -0.6), V(-1.6, 0, 0.1), V(-0.1, 0, -0.9), V(1.5, 0, -0.2), V(3.2, 0, -1.3)] };
  },
  fence(s) {
    const L = rig(s, { key: [-2.4, 5.2, 1.5], aim: [0, 0, -0.8], fill: [-2.0, 2.0, 1.9, 9], fillTint: '#d3e0ff', color: '#a9c4ff', power: 120, cone: 0.95, sign: [1.9, 1.0, -1.2], tint: '#7fa8ff', tintPower: 4, amb: 0.6, void: '#0a1224', fog: 0.05 });
    const grass = picture(512, 512, (g, w, h) => { g.fillStyle = '#33412f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { g.strokeStyle = `rgba(${60 + rand() * 60},${90 + rand() * 60},${50 + rand() * 30},.4)`; const x = rand() * w, y = rand() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand() * 6 - 3, y - 4 - rand() * 9); g.stroke(); } }, [1, 1]);
    const f = put(s, new THREE.PlaneGeometry(16, 14), surface(grass, 5, 5, { roughness: 1 }), 0, 0, -2, -PI / 2); f.castShadow = false;
    const wire = picture(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#b9c2c9'; g.lineWidth = 5; for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 128, 128); g.moveTo(i * 64 + 128, 0); g.lineTo(i * 64, 128); g.stroke(); } }, [16, 5]);
    const net = put(s, new THREE.PlaneGeometry(8, 2.4), new THREE.MeshStandardMaterial({ map: wire, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 }), -2.7, 1.2, -1.8); net.castShadow = false;
    const net2 = net.clone(); net2.scale.x = 0.4; net2.position.x = 4.4; s.add(net2);
    for (let i = 0; i < 6; i++) rod(s, 0.05, 0.05, 2.6, mat('#6b7278', { metalness: 0.6, roughness: 0.4 }), -4.4 + i * 1.42 + (i > 3 ? 0.35 : 0), 1.3, -1.8);
    pipe(s, 0, 2.5, -1.8, 12, 'x', 0.035); for (let i = 0; i < 22; i++) ring(s, 0.16, 0.012, mat('#9aa3aa', { metalness: 0.7, roughness: 0.3 }), -4.4 + i * 0.42, 2.68, -1.8, 0.3, 0.9, i);
    const moon = put(s, new THREE.CircleGeometry(0.8, 32), new THREE.MeshBasicMaterial({ color: '#dfe8ff', fog: false }), 3.4, 5.4, -11); moon.castShadow = false;
    for (let i = 0; i < 8; i++) { const t = group(s, -6 + i * 1.7, 0, -6 - (i % 3)); rod(t, 0.09, 0.13, 1.2, mat('#201a18'), 0, 0.6, 0); cone(t, 0.9, 2.6, mat('#14231d'), 0, 2.2, 0); }
    return { L, eye: [-2.9, 2.8, 3.0], aim: [0.4, 0.75, -1.1], fov: 58, path: [V(-3.6, 0, 1.2), V(-1.6, 0, 0.1), V(-0.2, 0, -0.5), V(1.0, 0, -0.9), V(1.9, 0, -2.6)] };
  }
};

const SIGNS = [];
const letters = (from) => picture(160, 62, (c, a, b) => { const s = say(NAMES[from]); c.fillStyle = '#e4e0d2'; c.fillRect(0, 0, a, b); c.fillStyle = '#23201f'; c.font = '44px Jua'; c.font = `${Math.min(44, 44 * (a - 14) / c.measureText(s).width)}px Jua`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, a / 2, b / 2 + 2); });
export const reletter = () => SIGNS.forEach(([sign, from]) => { sign.material.map.dispose(); sign.material.map = letters(from); });
export const NAMES = { room: '공동 방', hall: '복도', vent: '환풍구', door: '뒷문', kitchen: '주방', laundry: '세탁실', stairs: '계단', storage: '창고', fence: '담장' };

const shade = (who, part) => picture(192, 192, (g) => {
  g.clearRect(0, 0, 192, 192);
  const blob = (x, y, rx, ry, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); g.fill(); };
  const head = (x, y, k) => {
    blob(x, y, 36 * k, 32 * k);
    if (who === 'rabbit') { blob(x - 15 * k, y - 52 * k, 9 * k, 34 * k, -0.12); blob(x + 21 * k, y - 48 * k, 9 * k, 33 * k, 0.34); }
    else if (who === 'raccoon') { blob(x - 28 * k, y - 27 * k, 13 * k, 13 * k); blob(x + 28 * k, y - 27 * k, 13 * k, 13 * k); }
    else if (who === 'leopard') { blob(x - 24 * k, y - 24 * k, 9 * k, 10 * k); blob(x + 24 * k, y - 24 * k, 9 * k, 10 * k); blob(x, y + 14 * k, 21 * k, 15 * k); }
    else if (who === 'chameleon') { g.beginPath(); g.moveTo(x - 25 * k, y - 18 * k); g.quadraticCurveTo(x - 2 * k, y - 78 * k, x + 13 * k, y - 66 * k); g.quadraticCurveTo(x + 24 * k, y - 40 * k, x + 25 * k, y - 18 * k); g.fill(); [-1, 1].forEach((s) => blob(x + s * 36 * k, y - 6 * k, 13 * k, 13 * k)); }
    else { [-1, 1].forEach((s) => { g.fillRect(x + s * 13 * k - 3 * k, y - 56 * k, 6 * k, 30 * k); blob(x + s * 13 * k, y - 57 * k, 7 * k, 7 * k); blob(x + s * 43 * k, y - 8 * k, 16 * k, 7 * k, s * 0.3); }); }
  };
  for (let n = 5; n >= 0; n--) {
    g.fillStyle = `rgba(4,6,8,${n ? 0.22 : 0.85})`; g.save(); g.translate(96, 120); g.scale(1 + n * 0.022, 1 + n * 0.022); g.translate(-96, -120);
    if (part === 'shadow') { const y = who === 'giraffe' ? 74 : 92; head(98, y, 0.86); if (who === 'giraffe') g.fillRect(86, y, 24, 70); blob(98, 176, 46, 56); }
    else if (part === 'ears') head(98, 164, 1.35);
    else if (who === 'raccoon') for (let i = 0; i < 6; i++) blob(30 + i * 23, 138 - i * i * 2.6, 19 - i, 20 - i * 1.4);
    else if (who === 'leopard') { g.lineWidth = 13; g.lineCap = 'round'; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(0, 150); g.bezierCurveTo(70, 170, 104, 128, 96, 82); g.bezierCurveTo(90, 48, 126, 36, 140, 62); g.stroke(); }
    else if (who === 'chameleon') { g.lineWidth = 13; g.lineCap = 'round'; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(0, 150); for (let i = 0; i <= 60; i++) { const k = i / 60 * PI * 3.4 + 1.9, r = 46 * (1 - i / 70); g.lineTo(88 + r * cos(k), 100 + r * sin(k)); } g.stroke(); }
    else if (who === 'rabbit') { blob(44, 136, 46, 62); blob(98, 146, 19, 18); blob(62, 62, 11, 38, 0.7); }
    else { blob(16, 104, 36, 66); g.lineWidth = 8; g.strokeStyle = g.fillStyle; g.beginPath(); g.moveTo(24, 78); g.quadraticCurveTo(92, 66, 104, 126); g.stroke(); blob(106, 142, 12, 21); }
    g.restore();
  }
});

function pane(scene, id) {
  const spot = PLAN[id]?.window, from = Object.keys(PLAN).find((k) => PLAN[k].pair?.cam === id);
  if (!spot || !from) return null;
  const [w, h] = spot.size, g = group(scene, ...spot.at); g.rotation.y = spot.ry;
  const lit = put(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: id === 'room' ? '#75624b' : '#53655c', map: picture(128, 128, (c, a, b) => { c.fillStyle = '#d9e2da'; c.fillRect(0, 0, a, b); speckle(c, a, b, 900, 0.14); grime(c, a, b, 10, 0.5); }) }), 0, 0, 0); lit.castShadow = false;
  {
    const frame = mat('#3a3f42', { roughness: 0.6, metalness: 0.4 });
    [[0, h / 2, w + 0.12, 0.07], [0, -h / 2, w + 0.12, 0.07], [-w / 2, 0, 0.07, h], [w / 2, 0, 0.07, h], [0, 0, 0.035, h]].forEach(([x, y, a, b]) => box(g, a, b, 0.07, frame, x, y, 0.02));
    const sign = put(g, new THREE.PlaneGeometry(0.62, 0.24), new THREE.MeshBasicMaterial({ color: '#8b9088', map: letters(from) }), 0, (spot.sign || 1) * (h / 2 + 0.2), 0.03); sign.castShadow = false; SIGNS.push([sign, from]);
  }
  const size = Math.min(w, h * 1.25);
  const shades = Object.fromEntries(['rabbit', 'raccoon', 'giraffe', 'leopard', 'chameleon'].map((who) => { const m = put(g, new THREE.PlaneGeometry(size, h), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, map: shade(who, PLAN[from].pair.part), depthWrite: false }), 0, 0, 0.008); m.castShadow = false; m.visible = false; return [who, m]; }));
  const clear = lit.material.color.clone();
  return {
    group: g, shades, fade(k) { lit.material.color.copy(clear).multiplyScalar(k); },
    show(who, t, dt) {
      for (const [k, m] of Object.entries(shades)) {
        m.material.opacity = Math.max(0, Math.min(0.92, m.material.opacity + (k === who ? dt * 0.9 : -dt * 1.6)));
        m.visible = m.material.opacity > 0.01;
        m.position.x = sin(t * 0.55) * 0.025; m.rotation.z = sin(t * 0.38) * 0.03;
      }
    }
  };
}

export function makeSet(id) {
  const scene = new THREE.Scene();
  const s = SETS[id](scene), views = PLAN[id]?.cams || {}, glow = PLAN[id]?.light;
  if (glow) {
    s.L.hemi.intensity = glow.hemi; s.L.sign.intensity = glow.sign; s.L.fill.intensity = glow.fill;
    s.L.power = s.L.key.intensity = glow.key[0]; s.L.key.angle = glow.key[1]; s.L.key.position.set(...glow.key[2]); s.L.key.target.position.set(...glow.key[3]);
  }
  if (PLAN[id]?.seats) s.slots = Object.fromEntries(Object.entries(PLAN[id].seats).map(([k, v]) => [k, V(...v)]));
  const tint = [s.L.key.color.clone(), s.L.fill.color.clone()];
  const props = clutter(scene, id), glass = pane(scene, id), pokes = makeProps(id, scene, props?.userData.rows || {}, s.drums, props?.userData.loose), trace = makeTrace(id, scene, pokes);
  const eyes = Object.fromEntries(['A', 'B'].filter((k) => k === 'A' || views[k]).map((k) => {
    const v = { ...s, ...views[k] }, camera = new THREE.PerspectiveCamera(v.fov, 4 / 3, 0.1, 40);
    camera.position.set(...v.eye); camera.lookAt(...v.aim); camera.rotateZ(v.roll || 0);
    scene.add(camera); camera.updateMatrixWorld();
    return [k, { camera, fov: v.fov, light: v.light ?? 1, rest: camera.quaternion.clone() }];
  }));
  const beam = new THREE.SpotLight('#fff1cf', 0, 0, 0.36, 0.8, 1.4); scene.add(beam, beam.target);
  const ray = new THREE.Vector3(), across = new THREE.Vector3(), home = { at: s.L.key.position.clone(), aim: s.L.key.target.position.clone(), tint: ['key', 'hemi', 'fill'].map((k) => s.L[k].color.clone()) }, BROWN = new THREE.Color('#ff5a14'), RAY = beam.color.clone(), NIGHT = new THREE.Color(), TUBE = glowing('#ffe9c4', 2.4);
  let { camera, fov: wide, rest, light } = eyes.A;
  const green = s.L.sign.intensity, den = s.L.fill.position.clone(), post = s.L.sign.position.clone();
  let murky = false;
  const toward = new THREE.Quaternion(), look = new THREE.Matrix4();
  const cans = makeCans(id, scene, eyes.A.camera);
  const curve = s.path ? new THREE.CatmullRomCurve3(s.path, false, 'centripetal') : null;
  const swing = s.hinge ? s.hinge.rotation.y : 0, lamps = [s.L.hemi.intensity, s.L.fill.intensity];
  return {
    id, scene, eyes, get camera() { return camera; }, props, glass, open: PLAN[id]?.open, curve, slots: s.slots, lamp: s.L.key, get bright() { return s.L.power * light; }, crawl: !!s.crawl, tally: s.tally, pokes, trace, cans,
    use(k = 'A') { ({ camera, fov: wide, rest, light } = eyes[k] || eyes.A); s.L.hemi.intensity = lamps[0] * light; s.L.fill.intensity = lamps[1] * light; return this; },
    shine(k, tilt = 0, warm = 0) {
      beam.intensity = k * 34; beam.color.copy(RAY).lerp(BROWN, warm * 0.8);
      if (k <= 0) return;
      camera.getWorldDirection(ray); beam.position.copy(camera.position); beam.position.y += 0.35; beam.target.position.copy(camera.position).addScaledVector(ray, 5).addScaledVector(across.setFromMatrixColumn(camera.matrixWorld, 0), tilt * 1.5); beam.target.updateMatrixWorld();
    },
    sag({ room, tilt, warm }) {
      const { key, hemi, fill } = s.L;
      key.intensity *= room; hemi.intensity = lamps[0] * light * (0.4 + 0.6 * room); fill.intensity = lamps[1] * light * room;
      [key, hemi, fill].forEach((l, n) => l.color.copy(home.tint[n]).lerp(BROWN, warm * (n ? 0.5 : 0.8))); key.position.copy(home.at); key.position.x += tilt * 0.9; key.target.position.copy(home.aim); key.target.position.x -= tilt * 0.9; key.target.updateMatrixWorld();
    },
    gloom(k, lit = 0) {
      const g = gloomAt(id, k), { key, hemi, fill, sign } = s.L, to = (a, b) => a + (b - a) * k;
      TUBE.emissiveIntensity = 2.4; if (!murky && !g) return;
      murky = !!g; sign.intensity = green; sign.position.copy(post); fill.position.copy(den); beam.angle = 0.36; glass?.fade(1);
      if (!g) return;
      key.intensity *= to(1, g.key); hemi.intensity *= to(1, g.hemi); hemi.color.lerp(NIGHT.set(g.sky), k);
      fill.position.lerp(ray.set(...g.fill.at), k); fill.intensity = to(fill.intensity, g.fill.power); fill.color.lerp(NIGHT.set(g.fill.tint), k);
      if (g.bounce && lit > 0) { fill.position.lerp(ray.set(...g.bounce.at), lit * k); fill.intensity += (g.bounce.power - fill.intensity) * lit * k; fill.color.lerp(NIGHT.set(g.bounce.tint), lit * k); }
      sign.intensity = green * to(1, g.sign.power); if (g.sign.at) sign.position.lerp(ray.set(...g.sign.at), k); TUBE.emissiveIntensity = 2.4 * to(1, g.tubes); glass?.fade(to(1, g.window));
      beam.intensity *= to(1, g.beam.power); beam.angle = to(0.36, g.beam.angle);
    },
    place(p, out) { curve.getPointAt(Math.max(0, Math.min(1, p)), out); return out; },
    heading(p) { const t = curve.getTangentAt(Math.max(0.001, Math.min(0.999, p))); return Math.atan2(t.x, t.z); },
    punch(k, spot) {
      if (spot) { look.lookAt(camera.position, spot, camera.up); toward.setFromRotationMatrix(look); }
      camera.quaternion.copy(rest); if (k > 0) camera.quaternion.slerp(toward, k * 0.75);
      const fov = wide * (1 - k * 0.36);
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
    },
    wear(night) { const v = props?.userData.wear?.(night); s.L.key.color.copy(tint[0]); s.L.fill.color.copy(tint[1]); if (v?.key) s.L.key.color.set(v.key); if (v?.fill) s.L.fill.color.set(v.fill); home.tint[0].copy(s.L.key.color); home.tint[2].copy(s.L.fill.color); },
    tick(t, open = 0, steady = false) {
      const bad = sin(t * 0.61 + s.fov) * sin(t * 0.23 + 2) > 0.62;
      const f = steady ? 1 : bad ? (sin(t * 31) * sin(t * 11.3) > 0.1 ? 0.22 : 0.75) : sin(t * 7.7) * sin(t * 2.1 + 1) > 0.93 ? 0.6 : 1;
      s.L.key.intensity = s.L.power * light * f * (0.97 + 0.03 * sin(t * 40));
      if (s.hinge) s.hinge.rotation.y = swing - open * 1.25;
      spin(id, s, t); if (props?.userData.strips) sway(id, props.userData.strips, t);
    }
  };
}

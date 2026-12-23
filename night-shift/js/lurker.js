import * as THREE from 'three';
import { ball, pill, group, picture, put, speckle } from './stuff.js';

const V = (v) => new THREE.Vector3(...v);
export const rosette = () => picture(256, 256, (g, w, h) => {
  g.fillStyle = '#b98a49'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 110; i++) { const x = (i * 0.618 % 1) * w, y = ((i * 0.377 + (i % 3) * 0.07) % 1) * h; g.strokeStyle = '#2a1a10'; g.lineWidth = 3.4; g.beginPath(); g.ellipse(x, y, 6.5, 5.5, i, 0.4, 5.2); g.stroke(); }
  speckle(g, w, h, 2200, 0.12);
});

const DUSK = new THREE.Color('#d9e06a'), SHINE = new THREE.Color(2.8, 1.35, 0.02);
const glow = () => picture(64, 64, (g) => { const f = g.createRadialGradient(32, 32, 3, 32, 32, 32); f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.35, 'rgba(255,255,255,.38)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); g.fillStyle = f; g.fillRect(0, 0, 64, 64); });
export function makeLurker(map = rosette()) {
  const root = new THREE.Group(), m = new THREE.MeshStandardMaterial({ map, color: '#17151a', roughness: 1 }), body = group(root, 0, 0.2, 0);
  ball(body, 0.27, m, 0, 0.24, -0.12, 0.95, 1.05, 1.25); ball(body, 0.21, m, 0, 0.36, 0.12, 1.05, 1.1, 0.9);
  [-1, 1].forEach((s) => { pill(body, 0.07, 0.3, m, s * 0.13, 0, 0.24); ball(body, 0.09, m, s * 0.13, -0.14, 0.3, 1, 0.6, 1.3); ball(body, 0.15, m, s * 0.2, 0.06, -0.24, 0.8, 1.1, 1.3); });
  put(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.1, -0.42], [0.2, -0.12, -0.5], [0.45, -0.12, -0.3], [0.55, -0.1, 0]].map(V)), 30, 0.045, 8), m);
  const head = group(body, 0, 0.62, 0.2);
  ball(head, 0.21, m, 0, 0.06, 0, 1.08, 0.92, 0.95); ball(head, 0.11, m, 0, -0.02, 0.16, 1.15, 0.75, 0.9);
  [-1, 1].forEach((s) => ball(head, 0.07, m, s * 0.15, 0.23, -0.02, 1, 1, 0.5));
  const lit = new THREE.MeshBasicMaterial({ color: '#d9e06a' }), slit = new THREE.MeshBasicMaterial({ color: '#0a0906' });
  const eyes = [-1, 1].map((s) => { const e = group(head, s * 0.095, 0.085, 0.175); e.rotation.y = s * 0.28; ball(e, 0.052, lit, 0, 0, 0, 1.25, 0.82, 0.5); ball(e, 0.018, slit, 0, 0, 0.022, 0.8, 1.9, 0.6); return e; });
  const halo = new THREE.SpriteMaterial({ map: glow(), color: '#ffb000', blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false });
  eyes.forEach((e) => { const h = new THREE.Sprite(halo); h.position.set(0, 0, 0.05); h.scale.set(0.36, 0.24, 1); e.add(h); e.slit = e.children[1]; });
  root.traverse((o) => { o.castShadow = false; }); root.visible = false;
  return { root, head, eyes, skin: m, look(open, tone = 1, size = 1, shine = 0) { lit.color.copy(DUSK).lerp(SHINE, shine); halo.opacity = shine * 0.75; m.color.set('#17151a').multiplyScalar(tone); eyes.forEach((e) => { e.visible = open > 0.02; e.scale.set(size * (1 - shine * 0.28), size * Math.max(0.05, open) * (1 + shine * 0.2), size); e.slit.visible = shine < 0.4; }); } };
}

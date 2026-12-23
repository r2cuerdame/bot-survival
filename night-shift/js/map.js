import * as THREE from 'three';
import { picture, speckle, grime, rand, aside, put, group } from './stuff.js';
import { say } from './lang.js';

const { PI, sin } = Math;
export const PAPER = { w: 0.92, h: 0.72, y: -0.01, z: 1.412 };
export const ROOMS = {
  vent: ['환풍구', 122, 118, 452, 216], room: ['공동 방', 122, 216, 452, 528], hall: ['복도', 452, 118, 578, 528],
  laundry: ['세탁실', 578, 118, 902, 372], door: ['뒷문', 578, 372, 902, 700], kitchen: ['주방', 122, 528, 578, 700]
};
export const DOORS = [['room', 'hall', 452, 372, 'v'], ['room', 'kitchen', 250, 528, 'h'], ['room', 'vent', 212, 216, 'grille'], ['hall', 'laundry', 578, 226, 'v'], ['hall', 'door', 578, 450, 'v'], ['kitchen', 'door', 578, 628, 'v'], ['door', '', 902, 540, 'v']];

function plan(g, w, h) {
  const edge = (x0, y0, x1, y1, n) => { for (let i = 1; i <= n; i++) { const r = rand() < 0.12 ? 9 : 3, u = i / n; g.lineTo(x0 + (x1 - x0) * u + (y1 === y0 ? 0 : (rand() - 0.5) * r), y0 + (y1 - y0) * u + (x1 === x0 ? 0 : (rand() - 0.5) * r)); } };
  const L = 26, T = 34, R = w - 26, B = h - 26;
  g.clearRect(0, 0, w, h); g.save();
  g.beginPath(); g.moveTo(L + 8, T); edge(L + 8, T, R - 30, T, 46); g.lineTo(R - 4, T + 22); edge(R, T + 26, R, B - 10, 36); g.lineTo(R - 14, B); edge(R - 14, B, L + 44, B, 46); g.lineTo(L + 6, B - 34); edge(L, B - 38, L, T + 8, 36); g.closePath();
  g.fillStyle = '#c0ae88'; g.fill(); g.clip();
  const old = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.62); old.addColorStop(0, 'rgba(226,205,158,.55)'); old.addColorStop(1, 'rgba(92,62,28,.55)'); g.fillStyle = old; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 5200, 0.1, '70,44,20', '255,240,205'); grime(g, w, h, 12, 0.26);
  g.strokeStyle = 'rgba(88,50,20,.3)'; g.lineWidth = 9; g.beginPath(); g.arc(128, 716, 62, 0.4, 5.6); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(128, 716, 55, 0, 7); g.stroke();

  const page = g, ink = 'rgb(48,40,44)', walls = document.createElement('canvas'); walls.width = w; walls.height = h; g = walls.getContext('2d'); g.strokeStyle = ink; g.lineCap = 'butt'; g.lineJoin = 'miter';
  for (const [id, [, x0, y0, x1, y1]] of Object.entries(ROOMS)) { g.lineWidth = id === 'vent' ? 5 : 9; g.strokeRect(x0, y0, x1 - x0, y1 - y0); }
  g.lineWidth = 13; g.strokeRect(122, 118, 780, 582);
  g.save(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 2; g.strokeStyle = 'rgba(48,40,44,.4)'; for (let x = 146; x < 446; x += 24) { g.beginPath(); g.moveTo(x, 126); g.lineTo(x, 140); g.moveTo(x, 194); g.lineTo(x, 210); g.stroke(); } g.restore();
  const D = 62;
  for (const [, , x, y, kind] of DOORS) {
    if (kind === 'grille') { g.clearRect(x, y - 9, D, 18); g.lineWidth = 3; for (let i = 0; i <= 5; i++) { g.beginPath(); g.moveTo(x + i * D / 5, y - 9); g.lineTo(x + i * D / 5, y + 9); g.stroke(); } g.strokeRect(x, y - 9, D, 18); continue; }
    if (kind === 'h') { g.clearRect(x, y - 8, D, 16); g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + D); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(x, y, D, 0, PI / 2); g.stroke(); continue; }
    g.clearRect(x - 8, y, 16, D); const s = x > 900 ? -1 : 1; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * D, y); g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(x, y, D, s > 0 ? 0 : PI / 2, s > 0 ? PI / 2 : PI); g.stroke();
  }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [id, [name, x0, y0, x1, y1]] of Object.entries(ROOMS)) {
    const text = say(name), wide = x1 - x0 - (id === 'hall' ? 14 : 60); let size = id === 'vent' ? 46 : 56;
    g.font = `${size}px Jua`; while (g.measureText(text).width > wide && size > 20) g.font = `${size -= 2}px Jua`;
    g.fillText(text, (x0 + x1) / 2 + (id === 'door' ? 14 : id === 'kitchen' ? 34 : 0), (y0 + y1) / 2 + (id === 'laundry' ? -34 : id === 'door' ? -62 : id === 'hall' ? 4 : 3));
  }

  g = page; g.globalAlpha = 0.84; g.drawImage(walls, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(196,172,122,${0.15 + rand() * 0.4})`; g.fillRect(110 + rand() * 800, 106 + rand() * 606, 1 + rand() * 5, 1 + rand() * 3); }
  const fold = (x0, y0, x1, y1) => { const v = x0 === x1; for (const [o, c, t] of [[-5, 'rgba(60,36,14,.2)', 10], [0, 'rgba(50,30,12,.5)', 2.5], [3, 'rgba(255,242,210,.42)', 3]]) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); g.moveTo(x0 + (v ? o : 0), y0 + (v ? 0 : o)); g.lineTo(x1 + (v ? o : 0), y1 + (v ? 0 : o)); g.stroke(); } };
  fold(348, 0, 348, h); fold(682, 0, 682, h); fold(0, 400, w, 400);
  for (const [x, y] of [[348, 400], [682, 400]]) { const q = g.createRadialGradient(x, y, 0, x, y, 34); q.addColorStop(0, 'rgba(236,218,178,.75)'); q.addColorStop(1, 'rgba(236,218,178,0)'); g.fillStyle = q; g.fillRect(x - 34, y - 34, 68, 68); }
  g.restore();
  for (const [x, y, a] of [[96, 38, -0.5], [w - 98, 40, 0.42]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgb(176,160,118)'; g.fillRect(-72, -21, 144, 42); g.fillStyle = 'rgba(255,248,220,.16)'; g.fillRect(-72, -15, 144, 9); g.strokeStyle = 'rgba(80,58,26,.4)'; g.lineWidth = 2; for (const s of [-72, 72]) { g.beginPath(); for (let i = 0; i <= 7; i++) g.lineTo(s + (i % 2 ? 3 : -3), -21 + i * 6); g.stroke(); } g.restore(); }
}

export function makeMap(desk) {
  const root = group(desk, 0, PAPER.y - PAPER.h / 2, PAPER.z), geo = new THREE.PlaneGeometry(PAPER.w, PAPER.h, 10, 8), at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) { const v = 0.5 - at.getY(i) / PAPER.h, u = at.getX(i) / PAPER.w; at.setZ(i, 0.05 * v * v + 0.012 * sin(u * 9 + 1) * v); }
  geo.computeVertexNormals();
  const sheet = put(root, geo, new THREE.MeshStandardMaterial({ roughness: 0.95, alphaTest: 0.5, side: THREE.DoubleSide }));
  const rest = root.position.clone(), goal = new THREE.Vector3(), tilt = -0.028;
  let up = false, u = 0, side = 1;
  const print = () => aside(() => { sheet.material.map?.dispose(); sheet.material.map = picture(1024, 800, plan); sheet.material.needsUpdate = true; });
  print();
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
      sheet.material.color.setRGB(1 - 0.1 * k, 1 + 0.14 * k, 1 + 0.6 * k);
      root.rotation.set(-0.12 * sin(k * PI), 0, tilt * (1 - k * 0.6) + side * 0.09 * sin(k * PI));
    }
  };
}

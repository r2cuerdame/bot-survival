import * as THREE from 'three';
import { mat, soft, rod, ball, pill, ring, cone, put, group, picture, speckle, grime } from './stuff.js';

const { PI, sin, cos } = Math;
const paper = (w, h, draw) => new THREE.MeshStandardMaterial({ map: picture(w, h, draw), roughness: 0.95 });

function rabbitFace(g, x, y, k) {
  const dot = (dx, dy, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x + dx * k, y + dy * k, rx * k, ry * k, 0, 0, 7); g.fill(); };
  [-1, 1].forEach((s) => { dot(s * 26, -74, 17, 52, '#f4ecdf'); dot(s * 26, -72, 8, 38, '#dc9a9a'); });
  dot(0, 0, 62, 56, '#f4ecdf');
  [-1, 1].forEach((s) => { dot(s * 25, -8, 11, 14, '#17131a'); dot(s * 25 + 4, -13, 4, 4, '#fff'); dot(s * 40, 16, 12, 8, '#f0b3ac'); });
  dot(0, 10, 8, 6, '#c4616b');
  g.strokeStyle = '#17131a'; g.lineWidth = 5 * k; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + 14 * k, 18 * k, 0.25, PI - 0.25); g.stroke();
}

const SCENES = {
  kitchen: { from: 2, make(s) {
    const sheet = paper(300, 400, (g, w, h) => {
      g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b3262e'; g.fillRect(0, 0, w, 112);
      g.fillStyle = '#fff6e4'; g.font = '104px Jua'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('실종', w / 2, 62);
      g.fillStyle = '#8fb7c2'; g.fillRect(24, 130, w - 48, 200); g.save(); g.beginPath(); g.rect(24, 130, w - 48, 200); g.clip(); rabbitFace(g, w / 2, 268, 0.98); g.restore();
      g.fillStyle = '#4b3a34'; g.fillRect(40, 350, 220, 9); g.fillRect(40, 370, 150, 9);
      speckle(g, w, h, 900, 0.08);
    });
    put(s, new THREE.PlaneGeometry(0.86, 1.15), sheet, 1.76, 1.32, -1.325, 0, 0, -0.045).castShadow = false;
    [['#d9a94c', -0.3], ['#4a86a0', 0.3]].forEach(([c, x]) => ball(s, 0.055, mat(c, { roughness: 0.3 }), 1.76 + x, 1.83 - x * 0.05, -1.3, 1, 1, 0.5));
  } },
  laundry: { from: 3, make(s) {
    const g = group(s, 0.05, 0, 0.85); g.rotation.y = 0.62; g.scale.setScalar(1.05);
    const shell = mat('#a4481a', { roughness: 0.7 }), lining = mat('#b58f5c', { roughness: 1 }), trim = mat('#3d2114');
    soft(g, 1.02, 0.2, 0.68, 0.06, shell, 0, 0.1, 0); soft(g, 0.92, 0.04, 0.58, 0.02, lining, 0, 0.2, 0);
    const lid = group(g, 0, 0.2, -0.34); lid.rotation.x = -0.62;
    soft(lid, 1.02, 0.68, 0.12, 0.05, shell, 0, 0.34, -0.03); soft(lid, 0.92, 0.58, 0.04, 0.02, lining, 0, 0.34, 0.04);
    [-0.32, 0.32].forEach((x) => { soft(g, 0.09, 0.215, 0.7, 0.02, trim, x, 0.1, 0.003); });
    const shirt = paper(128, 128, (q, w, h) => { q.fillStyle = '#2f9a94'; q.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = (i * 47) % w, y = (i * 29) % h; q.fillStyle = i % 2 ? '#ffd45a' : '#ff8f7a'; for (let k = 0; k < 5; k++) { q.beginPath(); q.arc(x + cos(k * 1.257) * 9, y + sin(k * 1.257) * 9, 8, 0, 7); q.fill(); } } });
    soft(g, 0.5, 0.1, 0.42, 0.04, shirt, -0.17, 0.25, 0.02, 0, 0.1);
    const straw = mat('#e3c36c', { roughness: 1 });
    const hat = group(g, 0.24, 0.27, 0.04); hat.rotation.z = -0.12; rod(hat, 0.24, 0.25, 0.025, straw); ball(hat, 0.135, straw, 0, 0.02, 0, 1, 0.95, 1); ring(hat, 0.135, 0.02, mat('#b3262e'), 0, 0.045, 0, PI / 2);
    const photo = paper(256, 200, (q, w, h) => { q.fillStyle = '#fff6e4'; q.fillRect(0, 0, w, h); q.fillStyle = '#6fb3c9'; q.fillRect(14, 14, w - 28, h - 28); q.save(); q.beginPath(); q.rect(14, 14, w - 28, h - 28); q.clip(); rabbitFace(q, w / 2, 136, 0.86); q.restore(); });
    put(lid, new THREE.PlaneGeometry(0.62, 0.48), photo, -0.05, 0.35, 0.065, 0, 0, 0.06).castShadow = false;
  } },
  storage: { from: 5, make(s) {
    const g = group(s, 3.08, 1.9, -0.62); g.rotation.y = -PI / 2; g.scale.setScalar(1.2);
    soft(g, 2.75, 0.16, 0.08, 0.02, mat('#6b4630', { roughness: 0.8 }), 0, 0.3, 0);
    const thread = mat('#2a1518'), dark = mat('#0d0a0c', { roughness: 0.2 });
    const face = (x, color, ear) => {
      const m = group(g, x, -0.02, 0.09); m.rotation.x = 0.12;
      const felt = mat(color, { roughness: 1 });
      ball(m, 0.24, felt, 0, 0, 0, 0.95, 1, 0.4);
      ear(m, felt);
      [-1, 1].forEach((k) => ball(m, 0.05, dark, k * 0.095, 0.05, 0.085, 1, 1, 0.4));
      const smile = new THREE.CatmullRomCurve3([-1, -0.5, 0, 0.5, 1].map((u) => new THREE.Vector3(u * 0.13, -0.11 + u * u * 0.06, 0.09)));
      put(m, new THREE.TubeGeometry(smile, 16, 0.013, 6), thread);
      for (let i = 0; i < 5; i++) pill(m, 0.007, 0.05, thread, -0.1 + i * 0.05, -0.1 + ((i - 2) / 2) ** 2 * 0.05, 0.1);
    };
    const pegs = [-1.08, -0.54, 0, 0.54, 1.08];
    pegs.forEach((x) => rod(g, 0.028, 0.028, 0.16, mat('#c9b27a', { metalness: 0.8, roughness: 0.3 }), x, 0.3, 0.09, PI / 2));
    face(pegs[0], '#cfa15a', (m, f) => [-1, 1].forEach((k) => ball(m, 0.09, f, k * 0.17, 0.17, 0, 1, 1, 0.5)));
    face(pegs[1], '#d9d2c4', (m, f) => [-1, 1].forEach((k) => { pill(m, 0.05, 0.2, f, k * 0.09, 0.28, 0, 0, 0, -k * 0.2); }));
    face(pegs[3], '#c98f94', (m, f) => { [-1, 1].forEach((k) => cone(m, 0.07, 0.14, f, k * 0.16, 0.2, 0, 0, 0, -k * 0.5)); ball(m, 0.075, mat('#b0656d'), 0, -0.02, 0.1, 1.1, 0.8, 0.6); });
    face(pegs[4], '#8c9a86', (m, f) => [-1, 1].forEach((k) => ball(m, 0.085, f, k * 0.12, 0.2, 0.02, 1, 1, 0.7)));
    const stain = new THREE.MeshBasicMaterial({ map: picture(128, 128, (q) => { q.fillStyle = 'rgba(226,214,184,.34)'; q.beginPath(); q.moveTo(20, 18); q.lineTo(48, 38); q.lineTo(80, 38); q.lineTo(108, 18); q.lineTo(112, 72); q.arc(64, 72, 48, 0, PI); q.closePath(); q.fill(); }), transparent: true, depthWrite: false });
    const mark = group(g, pegs[2], 0, -0.03); put(mark, new THREE.PlaneGeometry(0.52, 0.56), stain).castShadow = false;
    const strap = ring(g, 0.1, 0.014, mat('#8c6f52', { roughness: 0.75 }), pegs[2], 0.19, 0.13); strap.scale.set(0.7, 1.25, 1);
  } },
  fence: { from: 6, make(s) {
    const clay = new THREE.MeshStandardMaterial({ roughness: 1, map: picture(128, 128, (g, w, h) => { g.fillStyle = '#6e3222'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1400, 0.3, '30,12,8', '128,62,40'); grime(g, w, h, 10, 0.5); }) });
    const wood = mat('#b99b6a', { roughness: 0.9 });
    ['101', '206', '310'].forEach((n, i) => {
      const g = group(s, -0.35 + i * 0.95, 0, 1.15 - i * 0.12); g.rotation.y = 0.35;
      ball(g, 0.5, clay, 0, 0, 0.1, 0.7, 0.62, 0.98); ball(g, 0.2, clay, 0.22, 0.02, 0.42, 1, 0.7, 1); ball(g, 0.16, clay, -0.26, 0.02, 0.3, 1, 0.8, 1); ball(g, 0.13, clay, 0.08, 0.22, -0.06, 1.3, 0.8, 1.2);
      const sign = group(g, 0, 0, -0.42); sign.rotation.set(0, -0.75, [0.07, -0.05, 0.11][i]);
      rod(sign, 0.03, 0.03, 0.5, wood, 0, 0.25, 0);
      soft(sign, 0.6, 0.34, 0.05, 0.02, wood, 0, 0.55, 0);
      put(sign, new THREE.PlaneGeometry(0.56, 0.3), paper(224, 120, (q, w, h) => { q.fillStyle = '#e9dcb8'; q.fillRect(0, 0, w, h); q.fillStyle = '#2a2630'; q.font = 'bold 104px monospace'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(n, w / 2, h / 2 + 6); }), 0, 0.55, 0.03).castShadow = false;
    });
    const hole = group(s, 2.5, 0, 0.8); hole.rotation.y = 0.35;
    const pit = put(hole, new THREE.CircleGeometry(0.46, 28), new THREE.MeshBasicMaterial({ color: '#040303' }), 0, 0.015, 0.1, -PI / 2); pit.scale.set(0.78, 1.05, 1); pit.castShadow = false;
    for (let i = 0; i < 9; i++) ball(hole, 0.13, clay, cos(i * 0.7) * 0.44, 0, 0.1 + sin(i * 0.7) * 0.56, 1.1, 0.55, 1);
    const spade = group(hole, 0.52, 0.02, -0.1); spade.rotation.set(-0.16, 0, -0.2);
    rod(spade, 0.03, 0.03, 1.05, wood, 0, 0.72, 0); soft(spade, 0.26, 0.34, 0.035, 0.015, mat('#8b9299', { metalness: 0.7, roughness: 0.3 }), 0, 0.12, 0); rod(spade, 0.028, 0.028, 0.24, wood, 0, 1.25, 0, 0, 0, PI / 2);
  } }
};

const made = new Map();
export function dress(set, night) {
  set.wear(night);
  const c = SCENES[set.id];
  if (!c || (night < c.from && !made.has(set.id))) return null;
  if (!made.has(set.id)) { const g = group(set.scene); c.make(g); made.set(set.id, g); }
  const g = made.get(set.id);
  g.visible = night >= c.from;
  return g;
}

export const PLEA_FROM = 4;
export const MUD_FROM = 6;

export function mudBoot(boot, night) {
  let m = boot.getObjectByName('mud');
  if (!m) {
    if (night < MUD_FROM) return;
    m = group(boot); m.name = 'mud';
    const clay = mat('#7c3421', { roughness: 1 });
    ball(m, 0.17, clay, 0, -0.165, 0.27, 0.99, 0.66, 1.3); soft(m, 0.325, 0.07, 0.69, 0.03, clay, 0, -0.265, 0.12);
    [[0.1, -0.03, 0.2, 0.045], [-0.11, -0.05, 0.14, 0.05], [-0.02, -0.01, 0.3, 0.035]].forEach(([x, y, z, r]) => ball(m, r, clay, x, y, z, 1, 0.5, 1.2));
    m.traverse((o) => { o.castShadow = false; });
  }
  m.visible = night >= MUD_FROM;
}

export const LINES = {
  2: ['주방에 한 대 더 달았어요.', '냉장고에 붙은 종이는 떼지 마세요.'],
  3: ['세탁실에도 달았어요.', '가방은 아무도 안 찾으러 와요.'],
  4: ['계단에도 달았어요.', '애들이 손을 모아도 그냥 두세요.'],
  5: ['창고에도 달았어요.', '벽에 하나 비는 건 원래 그래요.'],
  6: ['담장에도 달았어요.', '흙 묻은 신발은 털고 오세요.']
};

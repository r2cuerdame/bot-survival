import * as THREE from 'three';
import { rosette } from './lurker.js';
import { mat, ball, pill, rod, box, soft, cone, ring, group, picture, put, speckle } from './stuff.js';

const { sin, cos, PI, max, min, abs } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));

function uniform(number) {
  return picture(256, 128, (g, w, h) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#3b3742' : '#d9d2c2'; g.fillRect(0, i * h / 8, w, h / 8); }
    speckle(g, w, h, 1500, 0.16);
    g.fillStyle = '#e9e2cf'; g.fillRect(41, 40, 46, 26); g.strokeStyle = '#2a2630'; g.lineWidth = 2; g.strokeRect(41, 40, 46, 26);
    g.fillStyle = '#2a2630'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.fillText(number, 64, 61);
  });
}

function hide(base, spot, count, size) {
  return picture(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = spot;
    for (let i = 0; i < count; i++) {
      const x = (i * 0.618 % 1) * w, y = ((i * 0.377 + (i % 3) * 0.11) % 1) * h;
      g.beginPath();
      for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2, r = size * (0.7 + ((i * 7 + k * 5) % 9) / 14); g.lineTo(x + cos(a) * r, y + sin(a) * r); }
      g.closePath(); g.fill();
    }
    speckle(g, w, h, 2600, 0.12);
  });
}

function eyes(head, y, z, gap, r, lid) {
  const white = mat('#efe9dc', { roughness: 0.25, emissive: '#cfeedd', emissiveIntensity: 0.4 });
  const black = mat('#0c0a0e', { roughness: 0.08 });
  const shine = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 1.3 });
  return [-1, 1].map((s) => {
    const e = group(head, s * gap, y, z);
    ball(e, r, white);
    const pupil = group(e);
    ball(pupil, r * 0.62, black, 0, 0, r * 0.5);
    ball(pupil, r * 0.17, shine, r * 0.24, r * 0.26, r * 0.98);
    const cap = ball(e, r * 1.1, lid, 0, r * 0.42, -r * 0.05, 1, 0.8, 1);
    return { pupil, cap, r };
  });
}

function limb(parent, x, y, z, r, len, m, tip, tipR) {
  const g = group(parent, x, y, z);
  pill(g, r, len, m, 0, -len / 2 - r * 0.4, 0);
  const end = ball(g, tipR, tip, 0, -len - r * 0.9, tipR * 0.25, 1, 0.8, 1.25);
  return { g, end };
}

const BUILD = {
  rabbit(a) {
    const fur = mat('#e6ddd0', { fur: true }), pink = mat('#d98f8f', { fur: true }), nose = mat('#c4616b', { roughness: 0.4 });
    a.skin(fur, fur, '102');
    const h = a.head;
    ball(h, 0.27, fur, 0, 0.17, 0, 1, 0.92, 0.95);
    ball(h, 0.12, fur, -0.08, 0.08, 0.19); ball(h, 0.12, fur, 0.08, 0.08, 0.19);
    ball(h, 0.04, nose, 0, 0.14, 0.3, 1.3, 0.8, 0.8);
    box(h, 0.085, 0.09, 0.02, mat('#f7f2e6', { roughness: 0.3 }), 0, 0.0, 0.28);
    a.eyes = eyes(h, 0.24, 0.17, 0.115, 0.078, fur);
    a.ears = [-1, 1].map((s) => {
      const e = group(h, s * 0.11, 0.36, -0.02);
      pill(e, 0.075, 0.34, fur, 0, 0.2, 0).scale.z = 0.6;
      pill(e, 0.042, 0.28, pink, 0, 0.2, 0.026).scale.z = 0.6;
      e.rotation.z = -s * 0.14;
      return e;
    });
    const flop = group(a.ears[1], 0, 0.36, 0); a.flop = flop;
    ball(a.body, 0.09, fur, 0, 0.2, -0.25);
  },
  raccoon(a) {
    const fur = mat('#7d7a80', { fur: true }), dark = mat('#29262d', { fur: true }), pale = mat('#d8d2c8', { fur: true });
    a.skin(fur, dark, '207');
    const h = a.head;
    ball(h, 0.28, fur, 0, 0.17, 0, 1.14, 0.88, 0.92);
    ball(h, 0.13, pale, 0, 0.08, 0.2, 1.1, 0.8, 1.1);
    [-1, 1].forEach((s) => { ball(h, 0.13, dark, s * 0.13, 0.19, 0.155, 1.15, 0.8, 0.75).rotation.z = -s * 0.5; ball(h, 0.1, pale, s * 0.24, 0.06, 0.08, 0.8, 1, 0.8); ball(h, 0.06, pale, s * 0.12, 0.33, 0.16, 1.4, 0.5, 0.6); });
    ball(h, 0.045, mat('#100d12', { roughness: 0.25 }), 0, 0.12, 0.335, 1.2, 0.85, 0.8);
    a.eyes = eyes(h, 0.2, 0.215, 0.12, 0.062, dark);
    a.ears = [-1, 1].map((s) => { const e = group(h, s * 0.21, 0.36, -0.02); ball(e, 0.1, dark, 0, 0, 0, 1, 1, 0.5); ball(e, 0.06, pale, 0, -0.01, 0.035, 1, 1, 0.4); return e; });
    a.tail = group(a.body, 0, 0.12, -0.2);
    for (let i = 0; i < 6; i++) ball(a.tail, 0.125 - abs(i - 2.5) * 0.012, i % 2 ? dark : fur, 0, 0.02 + i * 0.06, -0.08 - i * 0.1);
  },
  giraffe(a) {
    const skin = new THREE.MeshStandardMaterial({ map: hide('#d9a94c', '#7a4526', 34, 20), roughness: 1 });
    const plain = mat('#d9b05e', { fur: true }), dark = mat('#4c2d1e', { fur: true });
    a.skin(plain, dark, '311');
    a.neckLen = 0.72;
    pill(a.neck, 0.105, 0.66, skin, 0, 0.32, 0);
    for (let i = 0; i < 7; i++) ball(a.neck, 0.05, dark, 0, 0.1 + i * 0.1, -0.1, 0.5, 1.1, 1);
    a.head.position.y = 0.72;
    const h = a.head;
    ball(h, 0.19, plain, 0, 0.1, 0, 0.95, 0.95, 1.05);
    ball(h, 0.135, mat('#e6cfa0', { fur: true }), 0, 0.03, 0.2, 1.1, 0.78, 1.15);
    [-1, 1].forEach((s) => { ball(h, 0.018, dark, s * 0.05, 0.07, 0.345); rod(h, 0.022, 0.028, 0.15, plain, s * 0.075, 0.33, -0.03); ball(h, 0.042, dark, s * 0.075, 0.42, -0.03); });
    a.eyes = eyes(h, 0.15, 0.11, 0.125, 0.062, plain);
    a.ears = [-1, 1].map((s) => { const e = group(h, s * 0.18, 0.17, -0.04); ball(e, 0.1, plain, s * 0.07, 0, 0, 1, 0.45, 0.4); return e; });
  },
  leopard(a) {
    const coat = new THREE.MeshStandardMaterial({ map: rosette(), roughness: 1 }), pale = mat('#d9c7a0', { fur: true }), dark = mat('#2a1a10', { fur: true });
    a.skin(coat, pale, '415');
    const h = a.head;
    ball(h, 0.26, coat, 0, 0.17, 0, 1.08, 0.92, 0.95);
    ball(h, 0.13, pale, 0, 0.07, 0.2, 1.15, 0.75, 0.9); ball(h, 0.04, mat('#5a2f2a', { roughness: 0.4 }), 0, 0.12, 0.31, 1.3, 0.8, 0.8);
    a.eyes = eyes(h, 0.21, 0.19, 0.115, 0.064, coat);
    a.ears = [-1, 1].map((s) => { const e = group(h, s * 0.18, 0.37, -0.03); ball(e, 0.085, coat, 0, 0, 0, 1, 1, 0.5); ball(e, 0.05, dark, 0, 0, 0.03, 1, 1, 0.4); return e; });
    a.tail = group(a.body, 0, 0.1, -0.2);
    for (let i = 0; i < 10; i++) ball(a.tail, 0.06 - i * 0.0015, i > 7 || i % 3 === 2 ? dark : coat, 0, 0.02 + i * i * 0.0065, -0.06 - i * 0.055 + i * i * 0.0022);
  },
  chameleon(a) {
    const scale = new THREE.MeshStandardMaterial({ map: picture(256, 256, (g, w, h) => { g.fillStyle = '#6f8f4e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#587a3e' : '#8aa75c'; g.fillRect(i * w / 9, 0, w / 18, h); } speckle(g, w, h, 2600, 0.16); }), roughness: 0.9 }), dark = mat('#4c6a3a', { fur: true }), white = mat('#e8dcae', { roughness: 0.3, emissive: '#cfc48c', emissiveIntensity: 0.6 }), black = mat('#0c0a0e', { roughness: 0.1 });
    a.skin(scale, dark, '523');
    const h = a.head; a.bare = new Set();
    ball(h, 0.25, scale, 0, 0.16, 0.02, 0.9, 0.86, 1.1); ball(h, 0.14, scale, 0, 0.08, 0.23, 1.05, 0.66, 1);
    cone(h, 0.18, 0.36, dark, 0, 0.41, -0.12, -0.5).scale.z = 0.55;
    a.eyes = [-1, 1].map((s) => { const e = group(h, s * 0.19, 0.22, 0.13); e.rotation.y = s * 0.42; ball(e, 0.112, dark); const pupil = group(e), cap = ball(e, 0.08, dark, 0, 0.034, 0.055, 1, 0.8, 1); a.bare.add(ball(pupil, 0.073, white, 0, 0, 0.066)); a.bare.add(ball(pupil, 0.034, black, 0, 0, 0.117)); return { pupil, cap, r: 0.073 }; });
    a.tail = group(a.body, 0, 0.08, -0.18); const roll = group(a.tail); roll.rotation.y = 0.25;
    const curl = [new THREE.Vector3(0, 0, 0.04)]; for (let i = 0; i <= 40; i++) { const k = i / 40 * PI * 3.4 - 0.6, r = 0.24 * (1 - i / 46); curl.push(new THREE.Vector3(0, 0.02 + r * sin(k), -0.26 - r * cos(k))); }
    put(roll, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl), 70, 0.052, 9), scale);
  },
  sheep(a) {
    const wool = mat('#e9e3d6', { fur: true }), face = mat('#3a3238', { fur: true }), apron = mat('#5f8f86', { roughness: 0.95 });
    a.skin(wool, face, null);
    for (let i = 0; i < 26; i++) { const t = i * 2.399, y = 1 - i / 13; const r = Math.sqrt(max(0, 1 - y * y)); ball(a.body, 0.13, wool, cos(t) * r * 0.24, 0.3 + y * 0.27, sin(t) * r * 0.22); }
    soft(a.body, 0.36, 0.42, 0.05, 0.02, apron, 0, 0.24, 0.31);
    const h = a.head;
    ball(h, 0.2, face, 0, 0.13, 0.05, 0.95, 1.05, 1);
    ball(h, 0.11, face, 0, 0.05, 0.2);
    for (let i = 0; i < 9; i++) ball(h, 0.105, wool, cos(i * 0.7) * 0.15, 0.3 + (i % 3) * 0.035, sin(i * 0.7) * 0.13 - 0.03);
    a.eyes = eyes(h, 0.17, 0.2, 0.09, 0.052, face);
    a.ears = [-1, 1].map((s) => { const e = group(h, s * 0.19, 0.17, 0); ball(e, 0.09, face, s * 0.07, 0, 0, 1.2, 0.5, 0.5); return e; });
    a.mop = group(a.arms[1].g, 0, -0.36, 0.06);
    rod(a.mop, 0.018, 0.018, 1.2, mat('#a8794c'), 0, 0.12, 0);
    for (let i = 0; i < 9; i++) pill(a.mop, 0.028, 0.16, mat('#cfd6d2'), cos(i * 0.7) * 0.08, -0.5, sin(i * 0.7) * 0.08, sin(i * 0.7) * 0.5, 0, -cos(i * 0.7) * 0.5);
  }
};

export function makeAnimal(who) {
  const root = new THREE.Group();
  const lean = group(root, 0, 0.36, 0);
  const body = group(lean);
  const neck = group(body, 0, 0.56, 0);
  const head = group(neck);
  const a = { who, root, lean, body, neck, head, arms: [], legs: [], ears: [], eyes: [], tail: null, blink: 2 + Math.random() * 3 };
  a.skin = (fur, paw, number) => {
    if (number) {
      const shirt = new THREE.MeshStandardMaterial({ map: uniform(number), roughness: 0.95 });
      const t = ball(body, 0.27, shirt, 0, 0.28, 0, 1, 1.18, 0.9); t.rotation.y = 0;
      ball(body, 0.25, fur, 0, 0.1, 0, 1, 0.8, 0.95);
      ring(body, 0.13, 0.035, fur, 0, 0.55, 0, PI / 2);
    }
    a.legs = [-1, 1].map((s) => limb(root, s * 0.13, 0.36, 0, 0.085, 0.18, number ? mat('#3b3742', { roughness: 0.95 }) : paw, paw, 0.11));
    a.arms = [-1, 1].map((s) => limb(body, s * 0.25, 0.42, 0, 0.068, 0.24, number ? mat('#d0c9b8', { roughness: 0.95 }) : fur, paw, 0.082));
  };
  BUILD[who](a);
  a.stars = group(root, 0, 1.25, 0);
  for (let i = 0; i < 4; i++) { const s = put(a.stars, new THREE.OctahedronGeometry(0.075), mat('#ffd94a', { emissive: '#ffb300', emissiveIntensity: 1.6 }), cos(i * PI / 2) * 0.36, 0, sin(i * PI / 2) * 0.36); s.castShadow = false; }
  a.stars.visible = false;
  return a;
}

export function poseAnimal(a, { mode, t, phase = 0, act = 0, look = 0 }) {
  const { root, lean, body, neck, head, arms, legs } = a;
  const giraffe = a.who === 'giraffe';
  lean.rotation.set(0, 0, 0); lean.position.set(0, 0.36, 0); body.scale.set(1, 1, 1);
  neck.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
  arms.forEach((x, i) => x.g.rotation.set(0, 0, (i ? 1 : -1) * 0.22));
  legs.forEach((x) => { x.g.rotation.set(0, 0, 0); x.g.position.y = 0.36; });
  a.stars.visible = mode === 'dazed';
  const s = sin(t * 1.7 + phase);
  if (mode === 'idle') {
    body.scale.y = 1 + sin(t * 2.2 + phase) * 0.018;
    head.rotation.y = s * 0.35 + look; head.rotation.z = sin(t * 0.9 + phase) * 0.06;
    if (act) { arms[0].g.rotation.x = -1.5 + sin(t * 7) * 0.16; arms[1].g.rotation.x = -1.5 - sin(t * 7) * 0.16; head.rotation.x = 0.16 + sin(t * 7) * 0.05; }
    else { lean.rotation.z = s * 0.05; arms[0].g.rotation.x = s * 0.2; arms[1].g.rotation.x = -s * 0.2; }
  } else if (mode === 'plea') {
    const beg = max(0, sin(t * 2.1 + phase)) ** 2;
    lean.rotation.x = 0.1 + beg * 0.16; head.rotation.x = -0.34 - beg * 0.1; if (giraffe) { neck.rotation.x = 0.22; head.rotation.x = -0.5; }
    arms.forEach((x, i) => { x.g.rotation.x = -1.42 - beg * 0.12; x.g.rotation.z = (i ? -1 : 1) * 0.62; });
  } else if (mode === 'stare') {
    head.rotation.x = 0.04;
  } else if (mode === 'hint') {
    lean.rotation.x = 0.22; lean.rotation.z = sin(t * 2.4) * 0.03;
    head.rotation.y = sin(t * 1.2) * 1.0;
    arms.forEach((x, i) => { x.g.rotation.x = -1.1; x.g.rotation.z = (i ? -1 : 1) * 0.25; });
    if (giraffe) { neck.rotation.x = 0.5 + sin(t * 2) * 0.1; }
  } else if (mode === 'sneak' || mode === 'back') {
    const w = t * (mode === 'sneak' ? 3.6 : 3.1) + phase;
    legs.forEach((x, i) => { const k = sin(w + i * PI); x.g.rotation.x = k * 0.75; x.g.position.y = 0.36 + max(0, cos(w + i * PI)) * 0.07; });
    lean.position.y = 0.33 + abs(sin(w)) * 0.045;
    if (mode === 'sneak') {
      lean.rotation.x = 0.34;
      arms.forEach((x, i) => { x.g.rotation.x = -1.35 + sin(w + i * PI) * 0.18; x.g.rotation.z = (i ? 1 : -1) * 0.12; });
      neck.rotation.x = giraffe ? 0.62 : -0.1; head.rotation.x = giraffe ? -0.8 : -0.2;
      head.rotation.y = sin(t * 0.9) * 0.65;
    } else {
      lean.rotation.x = 0.12; head.rotation.x = 0.42; neck.rotation.x = giraffe ? 0.55 : 0.12;
      arms.forEach((x, i) => { x.g.rotation.x = sin(w + i * PI) * 0.3; });
    }
  } else if (mode === 'hide') {
    lean.rotation.x = 0.2; lean.position.y = 0.27; head.rotation.y = sin(t * 0.5) * 0.35; head.rotation.x = -0.12;
    if (giraffe) { neck.rotation.x = 0.3; head.rotation.x = -0.3; }
    arms.forEach((x, i) => { x.g.rotation.x = -1.2; x.g.rotation.z = (i ? -1 : 1) * 0.2; });
    legs.forEach((x) => { x.g.rotation.x = 0.2; });
  } else if (mode === 'crawl') {
    const w = t * 3.0 + phase;
    lean.rotation.x = 1.25; lean.position.y = 0.27; lean.position.z = -0.1;
    neck.rotation.x = giraffe ? -0.15 : -0.5; head.rotation.x = -0.65; head.rotation.y = sin(t * 1.0) * 0.45;
    arms.forEach((x, i) => { x.g.rotation.x = -1.35 + sin(w + i * PI) * 0.55; });
    legs.forEach((x, i) => { x.g.rotation.x = 1.15 + sin(w + i * PI) * 0.35; x.g.position.y = 0.2; });
  } else if (mode === 'mop') {
    lean.rotation.x = 0.16; lean.rotation.y = sin(t * 2.6) * 0.3;
    arms[0].g.rotation.x = -1.0; arms[0].g.rotation.z = 0.5; arms[1].g.rotation.x = -0.75 + sin(t * 2.6) * 0.18; arms[1].g.rotation.z = -0.1;
    head.rotation.z = sin(t * 2.6) * 0.1; head.rotation.x = 0.2;
  } else if (mode === 'fly') {
    arms.forEach((x, i) => { x.g.rotation.x = -2.4 + sin(t * 26 + i * 2) * 0.6; x.g.rotation.z = (i ? 1 : -1) * 0.9; });
    legs.forEach((x, i) => { x.g.rotation.x = sin(t * 24 + i * 2.4) * 0.9; });
    head.rotation.x = -0.4;
  } else if (mode === 'dash') {
    const w = t * 13;
    legs.forEach((x, i) => { x.g.rotation.x = sin(w + i * PI) * 1.05; x.g.position.y = 0.36 + max(0, cos(w + i * PI)) * 0.09; });
    lean.rotation.x = 0.3; lean.position.y = 0.35 + abs(sin(w)) * 0.03;
    arms.forEach((x, i) => { x.g.rotation.x = -1.3 + sin(w + i * PI) * 0.25; });
    neck.rotation.x = giraffe ? 0.12 : -0.05; head.rotation.x = giraffe ? -0.3 : -0.2;
  } else if (mode === 'hang') {
    const w = sin(t * 9);
    lean.rotation.x = -0.12; head.rotation.x = 0.3; head.rotation.y = 0.35; if (giraffe) neck.rotation.x = 0.1;
    arms.forEach((x, i) => { x.g.rotation.x = -0.5 + w * 0.2; x.g.rotation.z = (i ? -1 : 1) * 0.1; });
    legs.forEach((x, i) => { x.g.rotation.x = -0.75 + sin(t * 9 + i * 0.7) * 0.25; });
  } else if (mode === 'flail') {
    arms.forEach((x, i) => { x.g.rotation.x = -1.5 + sin(t * 22 + i * PI) * 0.7; x.g.rotation.z = (i ? 1 : -1) * 0.5; });
    legs.forEach((x, i) => { x.g.rotation.x = sin(t * 26 + i * PI) * 0.95; });
    lean.rotation.x = 0.12; head.rotation.x = -0.25; head.rotation.y = 0.5; if (giraffe) neck.rotation.x = 0.2;
  } else if (mode === 'dazed') {
    lean.rotation.z = sin(t * 4) * 0.13; lean.position.y = 0.2; head.rotation.z = sin(t * 4 + 1) * 0.25;
    legs.forEach((x) => { x.g.rotation.x = -1.45; x.g.position.y = 0.16; });
    a.stars.rotation.y = t * 4; a.stars.position.y = giraffe ? 1.7 : 1.15;
  }
  if (a.mop) a.mop.visible = mode !== 'fly';
  a.ears.forEach((e, i) => { const side = i ? 1 : -1; e.rotation.x = mode === 'sneak' ? 0.35 + sin(t * 2.6 + i) * 0.08 : sin(t * 2 + i) * 0.07; if (a.who === 'rabbit') e.rotation.z = -side * (0.14 + (i ? 0.22 : 0)); });
  if (a.tail) a.tail.rotation.set(mode === 'dash' || mode === 'flail' ? -1.12 : 0, mode === 'dash' || mode === 'flail' ? 0 : sin(t * 3) * 0.35, 0);
  const shut = (t + a.blink * 3) % (a.blink + 2.2) < 0.13 || mode === 'dazed';
  const wide = mode === 'fly' || mode === 'dash' || mode === 'flail' || mode === 'sneak' || mode === 'crawl';
  a.eyes.forEach((e) => { e.cap.rotation.x = shut ? 1.1 : wide ? -0.7 : 0.12; e.pupil.rotation.y = mode === 'sneak' ? sin(t * 1.4) * 0.5 : mode === 'stare' || mode === 'plea' ? 0 : s * 0.2; });
}

export function makeBoot() {
  const g = new THREE.Group();
  const cloth = mat('#23304a', { roughness: 0.95 }), leather = mat('#1b1518', { roughness: 0.42 }), sole = mat('#4b3a2e', { roughness: 0.9 });
  rod(g, 0.17, 0.25, 1.5, cloth, 0, 0.92, 0);
  ring(g, 0.172, 0.03, mat('#1a2438'), 0, 0.2, 0, PI / 2);
  rod(g, 0.135, 0.15, 0.3, leather, 0, 0.06, 0);
  ball(g, 0.18, leather, 0, -0.13, 0.12, 0.92, 0.75, 1.75);
  soft(g, 0.31, 0.09, 0.66, 0.04, sole, 0, -0.26, 0.12);
  soft(g, 0.27, 0.1, 0.18, 0.03, sole, 0, -0.29, -0.13);
  for (let i = 0; i < 4; i++) pill(g, 0.014, 0.14, mat('#c9b88a'), 0, 0.12 - i * 0.065, 0.17 + i * 0.05, 0, 0, PI / 2);
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

function makeHand(parent, side, skin) {
  const hand = group(parent, 0, -0.4, 0);
  soft(hand, 0.2, 0.21, 0.09, 0.04, skin, 0, -0.12, 0);
  [[-0.098, 0.1, 0], [-0.034, 0.14, 0.02], [0.034, 0.15, 0.025], [0.098, 0.12, 0.01]].forEach(([x, len, drop]) => pill(hand, 0.027, len, skin, -x * side, -0.29 - drop, 0, 0, 0, -x * side * 1.75));
  pill(hand, 0.031, 0.1, skin, side * 0.135, -0.14, 0, 0, 0, side * 0.75);
  const fingers = hand.children.slice(1, 5), rest = fingers.map((f) => f.position.clone());
  hand.userData.curl = (k) => fingers.forEach((f, i) => { const a = k * 2.35, d = rest[i].y + 0.215; f.rotation.x = -a; f.position.y = -0.215 + d * cos(a); f.position.z = -d * sin(a) + 0.05 * k; });
  return hand;
}

export function makeReach() {
  const root = new THREE.Group();
  const cloth = mat('#141c2c', { roughness: 1 }), skin = new THREE.MeshStandardMaterial({ color: '#5a4236', roughness: 0.9 });
  const turned = group(root); turned.rotation.x = PI;
  const wrist = group(turned, 0, 0.4, 0);
  const palm = makeHand(wrist, 1, skin);
  pill(turned, 0.085, 0.16, skin, 0, 0.02, 0); pill(turned, 0.135, 1.5, cloth, 0, 0.95, 0.0); ring(turned, 0.125, 0.03, mat('#1a2438'), 0, 0.14, 0, PI / 2);
  root.traverse((o) => { o.castShadow = false; });
  const fingers = palm.children.slice(1, 5), rest = fingers.map((f) => f.position.clone());
  return { root, curl(k) { fingers.forEach((f, i) => { f.rotation.x = k * 1.25; f.position.z = rest[i].z - k * 0.06; f.position.y = rest[i].y + k * 0.05; }); } };
}

export const BACK = { w: 1.12, top: 0.0 };

export function makeGuard() {
  const root = new THREE.Group();
  const leather = mat('#3a2620', { roughness: 0.5 }), seam = mat('#1c1210', { roughness: 0.7 }), steel = mat('#5a5a62', { roughness: 0.35, metalness: 0.8 });
  const cloth = mat('#26344f', { roughness: 0.95 }), skin = mat('#b98d72', { roughness: 0.8 }), hair = mat('#1a1416', { roughness: 0.9 });
  const spin = group(root);
  const { w: bw, top: bt } = BACK, bh = bt + 1.69, by = bt - bh / 2;
  soft(spin, bw, bh, 0.24, 0.12, leather, 0, by, 0.18);
  soft(spin, bw - 0.24, bh - 0.26, 0.06, 0.03, seam, 0, by, 0.295);
  soft(spin, bw - 0.32, bh - 0.34, 0.09, 0.045, leather, 0, by, 0.3);
  for (let i = 0; i < 9; i++) ball(spin, 0.026, steel, -0.28 + (i % 3) * 0.28, -0.72 - (i / 3 | 0) * 0.3, 0.35);
  [-1, 1].forEach((s) => { soft(spin, 0.18, 0.11, 0.86, 0.05, leather, s * 0.72, -1.42, -0.2); rod(spin, 0.035, 0.035, 0.42, steel, s * 0.72, -1.66, -0.1); });
  soft(spin, 1.2, 0.24, 1.0, 0.1, leather, 0, -1.84, -0.2);
  rod(root, 0.075, 0.075, 0.9, steel, 0, -2.36, -0.1);
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; box(root, 0.09, 0.07, 0.78, steel, sin(a) * 0.36, -2.8, cos(a) * 0.36 - 0.1, 0, a, 0); ball(root, 0.08, seam, sin(a) * 0.74, -2.88, cos(a) * 0.74 - 0.1); }

  const man = group(spin);
  const trouser = mat('#1b2436', { roughness: 0.95 }), shoe = mat('#120e10', { roughness: 0.4 });
  const legs = [-1, 1].map((s) => {
    const leg = group(spin, s * 0.21, 0, 0);
    pill(leg, 0.185, 0.62, trouser, 0, -1.6, -0.52, PI / 2, 0, 0);
    ball(leg, 0.18, trouser, 0, -1.62, -0.92);
    pill(leg, 0.135, 0.72, trouser, 0, -2.08, -0.96, 0.05, 0, 0);
    ball(leg, 0.13, shoe, 0, -2.58, -1.06, 0.95, 0.62, 1.75);
    return leg;
  });
  const shoulders = ball(man, 0.5, cloth, 0, -0.52, -0.08, 1.42, 0.56, 0.62);
  ball(man, 0.52, cloth, 0, -1.0, -0.12, 1.0, 1.1, 0.62);
  const nape = [rod(man, 0.13, 0.16, 0.26, skin, 0, -0.2, -0.06), ring(man, 0.17, 0.055, cloth, 0, -0.27, -0.06, PI / 2)];
  const head = group(man, 0, 0.08, -0.06);
  ball(head, 0.265, skin, 0, 0, 0, 0.95, 1.1, 1);
  ball(head, 0.275, hair, 0, 0.0, 0.03, 0.97, 1.0, 0.95);
  const cap = mat('#1d2942', { roughness: 0.9 });
  rod(head, 0.3, 0.285, 0.13, cap, 0, 0.17, 0);
  ball(head, 0.325, cap, 0, 0.23, 0.01, 1.02, 0.42, 1.02);
  ball(head, 0.24, cap, 0, 0.125, -0.24, 0.95, 0.12, 0.7);
  ball(head, 0.05, mat('#c9a24a', { metalness: 0.7, roughness: 0.35 }), 0, 0.19, -0.29);
  const strap = mat('#8c6f52', { roughness: 0.75 });
  ring(head, 0.272, 0.022, strap, 0, -0.02, 0.0, PI / 2 + 0.05).scale.set(0.99, 1, 1);
  soft(head, 0.085, 0.07, 0.03, 0.012, steel, 0.03, -0.02, 0.29);

  const face = group(head, 0, 0, -0.03);
  const nap = (c) => { const m = mat(c, { fur: true }).clone(); m.bumpScale = 0.45; return m; };
  const felt = nap('#b9b4ac'), patch = nap('#6f7f8c'), thread = mat('#2a1518', { roughness: 0.7 });
  ball(face, 0.3, felt, 0, -0.01, -0.075, 0.87, 0.98, 0.82);
  ball(face, 0.15, nap('#d8d2c6'), 0, -0.1, -0.235, 1.25, 0.72, 0.7);
  ball(face, 0.032, mat('#a86a6a', { roughness: 0.6 }), 0, -0.035, -0.335, 1.25, 0.8, 0.7);
  const whiskers = [-1, 1].map((s) => { const g = group(face, s * 0.14, 0, 0); g.visible = false; [-1, 0, 1].forEach((k) => pill(g, 0.005, 0.24, thread, s * 0.13, -0.08 + k * 0.035, -0.27, 0, s * 0.35, PI / 2 + s * k * 0.16)); return g; });
  const smile = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const u = i / 7 - 1; return new THREE.Vector3(u * 0.2, -0.17 + u * u * 0.1, -0.33 + abs(u) ** 2.2 * 0.085); }));
  put(face, new THREE.TubeGeometry(smile, 40, 0.011, 8), thread);
  for (let i = 0; i < 9; i++) { const p = smile.getPoint((i + 0.5) / 9); box(face, 0.012, 0.062, 0.018, thread, p.x, p.y, p.z - 0.004, 0, 0, (i - 4) * 0.09); }
  [-1, 1].forEach((s) => {
    const e = group(face, s * 0.115, 0.065, -0.272); e.rotation.y = s * 0.36;
    const b = rod(e, 0.056, 0.056, 0.022, mat('#0d0a0c', { roughness: 0.15 }), 0, 0, 0, PI / 2); b.castShadow = false;
    ring(e, 0.05, 0.009, mat('#241d20', { roughness: 0.3 }), 0, 0, -0.012);
    [-1, 1].forEach((k) => pill(e, 0.006, 0.045, mat('#8c2f33'), 0, 0, -0.02, 0, 0, k * PI / 4));
    const ear = cone(face, 0.1, 0.2, s > 0 ? patch : felt, s * 0.205, 0.215, -0.245, -0.12, 0, -s * 0.36); ear.scale.z = 0.5;
    const inside = cone(face, 0.058, 0.13, mat('#7d5a5a', { fur: true }), s * 0.203, 0.2, -0.285, -0.12, 0, -s * 0.36); inside.scale.z = 0.4;
  });
  soft(face, 0.14, 0.12, 0.02, 0.008, patch, 0.17, -0.12, -0.262, 0, -0.55, 0.3);
  for (let i = 0; i < 4; i++) box(face, 0.008, 0.035, 0.012, thread, 0.125 + i * 0.03, -0.055 - i * 0.008, -0.292 + i * 0.012, 0, -0.5, 0.3);

  const brass = mat('#c9a24a', { metalness: 0.7, roughness: 0.35 });
  for (let i = 0; i < 4; i++) ball(man, 0.028, brass, 0, -0.62 - i * 0.2, -0.44 - (i === 1 || i === 2 ? 0.025 : 0));
  soft(man, 0.2, 0.09, 0.02, 0.01, brass, 0.3, -0.56, -0.36, 0, 0.35, 0);
  const arm = group(man, 0.6, -0.5, -0.08);
  pill(arm, 0.15, 0.36, cloth, 0, -0.24, 0);
  const fore = group(arm, 0, -0.52, 0);
  pill(fore, 0.12, 0.34, cloth, 0, -0.2, 0);
  ring(fore, 0.108, 0.03, mat('#1a2438'), 0, -0.38, 0, PI / 2);
  const phone = group(fore, 0, -0.55, 0.02);
  const red = mat('#8e2a2a', { roughness: 0.3 });
  pill(phone, 0.045, 0.28, red); [-1, 1].forEach((s) => ball(phone, 0.08, red, 0, s * 0.17, -0.04, 1, 0.8, 0.9));
  phone.visible = false;
  const left = group(man, -0.6, -0.5, -0.08);
  pill(left, 0.15, 0.36, cloth, 0, -0.24, 0);
  const wrist = group(left, 0, -0.52, 0);
  pill(wrist, 0.12, 0.3, cloth, 0, -0.17, 0);
  ring(wrist, 0.108, 0.03, mat('#1a2438'), 0, -0.38, 0, PI / 2);
  const glove = skin.clone();
  const palms = [makeHand(wrist, -1, glove), makeHand(fore, 1, glove)];
  const shade = (k) => glove.color.setRGB(...['r', 'g', 'b'].map((c) => skin.color[c] * (DUSK[c] / skin.color[c]) ** k));

  return { root, shade, spin, man, legs, face, head, nape, arm, fore, phone, left, wrist, palms, whiskers, shoulders };
}

const LIFT = 2.18;
const DUSK = new THREE.Color().setRGB(0.108, 0.0836, 0.0675);
const REST = { arm: [-0.137, 0.419], fore: [0.992, -0.512], hand: [0.626, -3.281, -0.417] };
const mix = (a, b, k) => a + (b - a) * k;

export const TURN = 4.4;
export const spinAt = (t) => { const u = clamp(t / TURN); return u * u * (3 - 2 * u); };

export function poseGuard(g, { t, lean = 0, call = 0, raise = 0, turn = 0, fear = 0 }) {
  const down = clamp(turn / 0.36), rest = down * down * (3 - 2 * down);
  g.man.position.y = sin(t * 1.35) * 0.012 * (1 - rest);
  g.spin.rotation.set(0, turn * PI + sin(t * 0.5) * 0.02 * (1 - fear), 0);
  g.root.rotation.z = -lean * 0.05;
  g.head.rotation.set(sin(t * 0.7) * 0.02, -lean * 0.32 + call * -0.12, -lean * 0.08 + call * 0.16);
  const { arm, fore, hand } = REST;
  g.arm.rotation.set(mix(0.5 + call * 0.35, arm[0], rest), 0, mix(0.12 + call * 0.62, arm[1], rest));
  g.fore.rotation.set(mix(1.0 * (1 - call), fore[0], rest), 0, mix(call * 2.62, fore[1], rest));
  g.left.rotation.set(mix(0.5 - raise * 0.4, arm[0], rest), 0, mix(-0.12 - raise * (LIFT - 0.12), -arm[1], rest));
  g.wrist.rotation.set(mix(1.0 * (1 - raise), fore[0], rest), 0, mix(-raise * (PI - LIFT) - sin(raise * PI) * 0.7, -fore[1], rest));
  g.palms[0].rotation.set(hand[0] * rest, mix((1 - raise) * PI, -hand[1], rest), -hand[2] * rest);
  g.palms[1].rotation.set(hand[0] * rest, mix((call - 1) * PI, hand[1], rest), hand[2] * rest);
  const grown = clamp((turn - 0.42) / 0.16);
  g.whiskers.forEach((w) => { w.visible = grown > 0; w.scale.x = max(0.02, grown); });
  g.palms[1].userData.curl(clamp((call - 0.5) * 2) * (1 - rest));
  g.phone.visible = call > 0.25;
  g.phone.rotation.z = -0.85;
}

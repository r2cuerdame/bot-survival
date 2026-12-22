import { rng } from './core.js';

export const SIDES = [
  { sky: ['#ffe3b0', '#ff9f73', '#a8486a'], hill: ['#c4607a', '#8d3f68', '#5f2c56'], wall: ['#ffd9a8', '#f7b78a', '#ffe9c9'], roof: ['#d4503f', '#a93a4e', '#e8823e'], window: '#fff3a6', turf: '#7fae4e', turfLight: '#b9d66b', soil: '#7a4636', soilDark: '#54303a', stone: '#c99572', glow: '#ffb64a' },
  { sky: ['#ffe3b0', '#74c4c4', '#2c3f86'], hill: ['#4e93ab', '#34619a', '#26397a'], wall: ['#c9e4ea', '#9cc3dd', '#e4f1ec'], roof: ['#3c5fae', '#5a4aa4', '#2f8a9a'], window: '#ffe98c', turf: '#3f9c8b', turfLight: '#83d6b4', soil: '#3f4a78', soilDark: '#2a2f5c', stone: '#8fa9cf', glow: '#5fe6dc' }
];

const blob = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); };

function house(g, p, rand, x, y, w, h) {
  const wall = p.wall[Math.floor(rand() * 3)];
  const roof = p.roof[Math.floor(rand() * 3)];
  g.fillStyle = 'rgba(30,12,50,.28)';
  g.beginPath(); g.ellipse(x + w / 2 + 5, y, w * 0.68, 6, 0, 0, 7); g.fill();
  g.fillStyle = wall;
  g.fillRect(x, y - h, w, h);
  g.fillStyle = 'rgba(60,20,70,.2)';
  g.fillRect(x + w * 0.62, y - h, w * 0.38, h);
  const peak = w * (0.42 + rand() * 0.25);
  g.fillStyle = 'rgba(40,14,50,.4)';
  g.fillRect(x + w * 0.68, y - h - peak * 0.95, w * 0.15, peak * 0.7);
  g.fillStyle = roof;
  g.beginPath(); g.moveTo(x - 6, y - h + 2); g.lineTo(x + w / 2, y - h - peak); g.lineTo(x + w + 6, y - h + 2); g.closePath(); g.fill();
  g.fillStyle = 'rgba(30,8,50,.22)';
  g.beginPath(); g.moveTo(x + w / 2, y - h - peak); g.lineTo(x + w + 6, y - h + 2); g.lineTo(x + w / 2, y - h + 2); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x - 5, y - h + 1); g.lineTo(x + w / 2, y - h - peak); g.stroke();
  const rows = Math.max(1, Math.floor(h / 26));
  const n = w > 40 ? 2 : 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    const wx = x + (w / n) * (j + 0.5) - 5;
    const wy = y - h + 9 + i * 25;
    const lit = rand() < 0.75;
    if (lit) {
      const halo = g.createRadialGradient(wx + 5, wy + 6, 2, wx + 5, wy + 6, 19);
      halo.addColorStop(0, 'rgba(255,240,150,.55)'); halo.addColorStop(1, 'rgba(255,240,150,0)');
      g.fillStyle = halo; g.fillRect(wx - 15, wy - 14, 40, 40);
    }
    g.fillStyle = lit ? p.window : 'rgba(40,26,80,.55)';
    g.beginPath(); g.roundRect(wx, wy, 10, 13, [5, 5, 1, 1]); g.fill();
    g.strokeStyle = 'rgba(70,30,60,.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(wx + 5, wy); g.lineTo(wx + 5, wy + 13); g.moveTo(wx, wy + 7); g.lineTo(wx + 10, wy + 7); g.stroke();
  }
}

function tree(g, p, rand, x, y, s) {
  g.fillStyle = p.soilDark; g.fillRect(x - 2, y - s * 0.7, 4, s * 0.7);
  g.fillStyle = 'rgba(30,12,50,.25)'; g.beginPath(); g.ellipse(x + 3, y, s * 0.5, 3.5, 0, 0, 7); g.fill();
  g.fillStyle = p.turf;
  g.beginPath(); blob(g, x, y - s, s * 0.44); blob(g, x - s * 0.28, y - s * 0.72, s * 0.34); blob(g, x + s * 0.28, y - s * 0.72, s * 0.34); g.fill();
  g.fillStyle = p.turfLight; g.globalAlpha = 0.75;
  g.beginPath(); blob(g, x - s * 0.12, y - s * 1.1, s * 0.24); blob(g, x - s * 0.34, y - s * 0.8, s * 0.17); g.fill();
  g.globalAlpha = 1;
}

export function makeVillage(side, w, up, down, dpr) {
  const p = SIDES[side];
  const rand = rng(side ? 41 : 17);
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil((up + down) * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  g.translate(0, up);
  const ridge = (base, amp, color, f) => {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(0, 40);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, -base - amp * Math.cos((x / w - 0.5) * Math.PI * 2) * -1 - 7 * Math.sin(x * f));
    g.lineTo(w, 40); g.closePath(); g.fill();
  };
  g.globalAlpha = 0.5; ridge(up * 0.55, up * 0.13, p.hill[0], 0.03); g.globalAlpha = 1;
  [[8, 0.6], [44, 0.5], [w - 74, 0.5], [w - 40, 0.62]].forEach(([x, k]) => house(g, p, rand, x, -up * k + 20, 28 + rand() * 6, 24 + rand() * 12));
  g.globalAlpha = 0.82; ridge(up * 0.33, up * 0.12, p.hill[1], 0.045); g.globalAlpha = 1;
  [[-8, 0.38, 50, 50], [47, 0.26, 40, 40], [w * 0.33, 0.17, 44, 46], [w * 0.52, 0.16, 38, 58], [w - 92, 0.25, 42, 42], [w - 43, 0.38, 52, 54]].forEach(([x, k, a, b]) => house(g, p, rand, x, -up * k + 12, a, b));
  for (let i = 0; i < 7; i++) { const x = i < 4 ? 10 + i * 24 : w - 10 - (i - 4) * 26; tree(g, p, rand, x, -up * 0.17 + Math.abs(x - w / 2) * -0.1 + 14, 24 + rand() * 12); }
  ridge(up * 0.05, up * 0.05, p.hill[2], 0.06);
  const mist = g.createLinearGradient(0, -up, 0, 0);
  mist.addColorStop(0, 'rgba(255,227,176,0)'); mist.addColorStop(1, side ? 'rgba(38,48,110,.42)' : 'rgba(92,34,74,.42)');
  g.fillStyle = mist; g.fillRect(0, -up * 0.5, w, up * 0.5);
  const soil = g.createLinearGradient(0, 0, 0, down);
  soil.addColorStop(0, p.soil); soil.addColorStop(1, p.soilDark);
  g.fillStyle = soil; g.fillRect(0, 2, w, down);
  for (let i = 0; i < down / 5; i++) {
    g.fillStyle = i % 3 ? p.stone : p.soilDark;
    g.globalAlpha = 0.45;
    g.beginPath(); g.ellipse(rand() * w, 17 + rand() * (down - 17), 4 + rand() * 9, 3 + rand() * 5, rand(), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = p.turf;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, 9);
  for (let x = w; x >= 0; x -= 13) g.quadraticCurveTo(x - 6.5, 9 + 7 * (1 + Math.sin(x)), x - 13, 9);
  g.closePath(); g.fill();
  g.fillStyle = p.turfLight; g.fillRect(0, 0, w, 3.5);
  return c;
}

export function makeSky(w, h, dpr) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const f = g.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, SIDES[1].sky[2]); f.addColorStop(0.3, SIDES[1].sky[1]); f.addColorStop(0.5, SIDES[0].sky[0]); f.addColorStop(0.7, SIDES[0].sky[1]); f.addColorStop(1, SIDES[0].sky[2]);
  g.fillStyle = f; g.fillRect(0, 0, w, h);
  const rand = rng(5);
  for (let i = 0; i < 34; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.6})`; g.beginPath(); blob(g, rand() * w, rand() * h * 0.26, 0.6 + rand()); g.fill(); }
  return c;
}

export function makeCloud(w, seed, dpr) {
  const rand = rng(seed);
  const h = w * 0.42;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const f = g.createLinearGradient(0, 0, 0, h);
  f.addColorStop(0, 'rgba(214,244,240,.95)'); f.addColorStop(0.5, 'rgba(255,250,232,.95)'); f.addColorStop(1, 'rgba(255,205,170,.95)');
  g.fillStyle = f;
  g.beginPath();
  for (let i = 0; i < 6; i++) blob(g, w * (0.2 + i * 0.12), h / 2 + (rand() - 0.5) * h * 0.24, h * (0.2 + 0.14 * Math.sin((i + 0.5) / 6 * Math.PI) + rand() * 0.06));
  g.fill();
  return c;
}

export function kid(g, side, x, y, s, mood, t) {
  const p = SIDES[side];
  const hop = mood === 'joy' ? Math.abs(Math.sin(t * 9)) * 7 : mood === 'panic' ? Math.abs(Math.sin(t * 16)) * 2 : 0;
  g.save();
  g.translate(x, y - hop); g.scale(s, s);
  g.lineCap = 'round';
  g.strokeStyle = '#3a2036'; g.lineWidth = 3.4;
  g.beginPath(); g.moveTo(-3, -6); g.lineTo(-3, 0); g.moveTo(3, -6); g.lineTo(3, 0); g.stroke();
  const arm = mood === 'calm' ? 5 : -9 + Math.sin(t * 18) * 3;
  g.beginPath(); g.moveTo(-6, -14); g.lineTo(-11, -14 + arm); g.moveTo(6, -14); g.lineTo(11, -14 + arm); g.stroke();
  g.fillStyle = side ? '#3c5fae' : '#e0563f';
  g.beginPath(); g.moveTo(-8, -5); g.lineTo(-4.5, -19); g.lineTo(4.5, -19); g.lineTo(8, -5); g.closePath(); g.fill();
  g.fillStyle = '#ffe1c4'; g.beginPath(); g.arc(0, -25, 8, 0, 7); g.fill();
  g.fillStyle = side ? '#e9f4ff' : '#4a2536';
  g.beginPath(); g.arc(0, -27, 8.4, Math.PI * 0.95, Math.PI * 2.05); g.closePath(); g.fill();
  g.fillStyle = p.glow; g.fillRect(-6, -19, 12, 3.6);
  g.fillStyle = '#3a2036';
  g.beginPath(); blob(g, -3, -24, 1.15); blob(g, 3, -24, 1.15); g.fill();
  if (mood !== 'calm') { g.beginPath(); g.ellipse(0, -20.7, 2, mood === 'panic' ? 2 : 1.3, 0, 0, 7); g.fill(); }
  g.restore();
}

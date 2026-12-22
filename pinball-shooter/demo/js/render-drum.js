import { C, brassGrad, rivet } from './render.js';

const TAU = Math.PI * 2;
export const DRUM = { x: 70, y: 120, w: 400, h: 240, turn: 1.05 };
const TOOTH = 16;

function noise(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function plate(g, x, y, w, h, tone = 0) {
  const gr = g.createLinearGradient(x, y, x + w, y + h);
  gr.addColorStop(0, ['#7D5140', '#4A5059', '#5B463C'][tone]);
  gr.addColorStop(0.5, ['#62392B', '#343A43', '#43322B'][tone]);
  gr.addColorStop(1, ['#432419', '#21262D', '#2A1E19'][tone]);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,214,184,0.28)';
  g.fillRect(x, y, w, 1.5);
  g.fillRect(x, y, 1.5, h);
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(x, y + h - 2, w, 2);
  g.fillRect(x + w - 2, y, 2, h);
  for (let k = 9; k < w - 4; k += 18) { rivet(g, x + k, y + 6, 1.5); rivet(g, x + k, y + h - 7, 1.5); }
  for (let k = 24; k < h - 14; k += 18) { rivet(g, x + 6, y + k, 1.5); rivet(g, x + w - 7, y + k, 1.5); }
}

function patina(g, seed) {
  const r = noise(seed);
  for (let i = 0; i < 26; i++) {
    const x = r() * 400, y = r() * 240, k = 8 + r() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, k);
    gr.addColorStop(0, i % 3 ? 'rgba(74,128,112,0.20)' : 'rgba(10,6,4,0.30)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(x - k, y - k, k * 2, k * 2);
  }
}

function tube(g, pts, w, col, hi) {
  g.lineJoin = 'round';
  g.lineCap = 'butt';
  const line = (dx, dy) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
    g.stroke();
  };
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = w + 2;
  line(4, 5);
  g.strokeStyle = '#120C0A';
  g.lineWidth = w + 3;
  line(0, 0);
  g.strokeStyle = col;
  g.lineWidth = w;
  line(0, 0);
  g.strokeStyle = hi;
  g.globalAlpha = 0.55;
  g.lineWidth = w * 0.22;
  line(-w * 0.2, -w * 0.2);
  g.globalAlpha = 1;
}

function flange(g, x, y, w, vertical) {
  const a = w + 9, b = 7;
  const [ww, hh] = vertical ? [a, b] : [b, a];
  g.fillStyle = '#120C0A';
  g.fillRect(x - ww / 2 - 1, y - hh / 2 - 1, ww + 2, hh + 2);
  g.fillStyle = vertical ? brassGrad(g, x - ww / 2, 0, x + ww / 2, 0) : brassGrad(g, 0, y - hh / 2, 0, y + hh / 2);
  g.fillRect(x - ww / 2, y - hh / 2, ww, hh);
}

function valve(g, x, y, r, col) {
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.arc(x + 3, y + 4, r, 0, TAU);
  g.fill();
  for (const [c, w] of [['#120C0A', 6], [col, 3.5]]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.stroke();
  }
  rivet(g, x, y, 3.5);
}

function dial(g, x, y, r, a) {
  g.fillStyle = brassGrad(g, x - r, y - r, x + r, y + r);
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.fillStyle = '#B9B098';
  g.beginPath();
  g.arc(x, y, r * 0.74, 0, TAU);
  g.fill();
  g.strokeStyle = '#1A1D22';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
  g.stroke();
}

function label(g, x, y, text) {
  g.font = 'bold 11px ui-monospace, Consolas, monospace';
  const w = g.measureText(text).width + 18;
  g.fillStyle = '#120C0A';
  g.fillRect(x - w / 2 - 1, y - 9, w + 2, 18);
  g.fillStyle = brassGrad(g, x - w / 2, y - 8, x + w / 2, y + 8);
  g.fillRect(x - w / 2, y - 8, w, 16);
  g.fillStyle = '#2A1A08';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y + 0.5);
}

function faceDoor(g) {
  for (const x of [0, 316]) for (const y of [0, 120]) plate(g, x, y, 84, 120);
  plate(g, 84, 0, 232, 240, 2);
  g.fillStyle = '#0C0E11';
  g.fillRect(100, 18, 200, 206);
  for (const s of [0, 1]) {
    const x = 104 + s * 98;
    plate(g, x, 22, 94, 198, 1);
    g.strokeStyle = '#15181D';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x + 14, 36);
    g.lineTo(x + 80, 206);
    g.moveTo(x + 80, 36);
    g.lineTo(x + 14, 206);
    g.stroke();
    g.strokeStyle = '#59626E';
    g.lineWidth = 4;
    g.stroke();
    for (const y of [52, 120, 188]) {
      const hx = s ? 296 : 92;
      g.fillStyle = brassGrad(g, 0, y - 8, 0, y + 8);
      g.fillRect(hx, y - 8, 14, 16);
      rivet(g, hx + 7, y, 2);
    }
  }
  valve(g, 200, 128, 27, C.brass);
  for (const x of [42, 358]) {
    tube(g, [[x, 0], [x, 240]], 15, '#8A5038', '#E0A07A');
    flange(g, x, 44, 15, true);
    flange(g, x, 196, 15, true);
    dial(g, x, 120, 15, x < 200 ? -2.4 : -0.9);
  }
  label(g, 200, 206, 'BOILER HOUSE');
}

function facePipes(g) {
  for (let i = 0; i < 4; i++) for (const y of [0, 120]) plate(g, i * 100, y, 100, 120, (i + (y ? 1 : 0)) % 2 ? 1 : 2);
  tube(g, [[0, 28], [150, 28], [150, 96], [400, 96]], 18, '#96573B', '#F0B48C');
  tube(g, [[28, 240], [28, 74], [112, 74], [112, 240]], 13, '#8E6B2C', '#F1D79A');
  tube(g, [[400, 34], [246, 34], [246, 240]], 13, '#8E6B2C', '#F1D79A');
  tube(g, [[180, 240], [180, 156], [372, 156], [372, 240]], 18, '#96573B', '#F0B48C');
  for (const [x, y, w, v] of [[60, 28, 18, 0], [150, 62, 18, 1], [300, 96, 18, 0], [28, 150, 13, 1], [112, 200, 13, 1], [246, 66, 13, 1], [330, 34, 13, 0], [276, 156, 18, 0], [372, 200, 18, 1], [180, 205, 18, 1]]) flange(g, x, y, w, !!v);
  valve(g, 206, 96, 17, '#A8322A');
  valve(g, 70, 74, 13, '#A8322A');
  label(g, 212, 222, 'STEAM MAIN');
}

const GRATES = [[12, 26, 52, 70], [12, 138, 52, 70], [336, 26, 52, 70], [336, 138, 52, 70]];
function faceFurnace(open) {
  return (g) => {
    for (const x of [0, 324]) for (const y of [0, 118]) plate(g, x, y, 76, 122, open ? 2 : 0);
    plate(g, 76, 0, 124, 240, 1);
    plate(g, 200, 0, 124, 240, 1);
    for (const [x, y, w, h] of GRATES) {
      g.fillStyle = brassGrad(g, x - 5, y - 5, x + w + 5, y + h + 5);
      g.fillRect(x - 5, y - 5, w + 10, h + 10);
      const f = g.createLinearGradient(0, y, 0, y + h);
      f.addColorStop(0, '#2A0D05');
      f.addColorStop(0.6, open ? '#C23A0C' : '#6A1E08');
      f.addColorStop(1, open ? '#FFB04A' : '#C4480F');
      g.fillStyle = f;
      g.fillRect(x, y, w, h);
      for (const [dx, dy] of [[-2, -2], [w + 2, -2], [-2, h + 2], [w + 2, h + 2]]) rivet(g, x + dx, y + dy, 1.8);
    }
    label(g, 200, 226, open ? 'FULL FIRE' : 'FURNACE PIT');
  };
}

function bars(g, open) {
  g.fillStyle = '#14100E';
  for (const [x, y, w, h] of GRATES) {
    if (open) for (let k = 1; k < 4; k++) g.fillRect(x + (w * k) / 4 - 1.5, y, 3, h);
    else for (let k = 0; k < 7; k++) g.fillRect(x, y + 3 + k * 10, w, 6);
  }
}

const FACES = [[faceDoor, 5], [facePipes, 17], [faceFurnace(false), 29], [faceFurnace(true), 41]];
let built = null;

function build() {
  built = FACES.map(([draw, seed]) => {
    const cv = document.createElement('canvas');
    cv.width = DRUM.w * 2;
    cv.height = DRUM.h * 2;
    const g = cv.getContext('2d');
    g.scale(2, 2);
    draw(g);
    patina(g, seed);
    return cv;
  });
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = DRUM.h;
  const g = cv.getContext('2d');
  const sh = g.createLinearGradient(0, 0, 0, DRUM.h);
  for (const [k, a] of [[0, 0.88], [0.14, 0.52], [0.36, 0.2], [0.55, 0.18], [0.82, 0.5], [1, 0.9]]) sh.addColorStop(k, `rgba(8,9,12,${a})`);
  g.fillStyle = sh;
  g.fillRect(0, 0, 4, DRUM.h);
  built.shade = cv;
}

function fire(g, t, i, dy) {
  const open = i === 3;
  GRATES.forEach(([x, y, w, h], k) => {
    const top = DRUM.y + y + dy, left = DRUM.x + x;
    const n = 4;
    for (let j = 0; j < n; j++) {
      const s = Math.sin(t * (5 + j) + j * 2.1 + k * 1.7) * 0.5 + Math.sin(t * 11.3 + j * 4 + k) * 0.25;
      const fh = h * (open ? 0.62 : 0.4) * (1 + s * 0.35);
      const fx = left + ((j + 0.5) * w) / n;
      g.fillStyle = j % 2 ? 'rgba(255,196,92,0.6)' : 'rgba(255,110,30,0.7)';
      g.beginPath();
      g.moveTo(fx - w / n / 1.4, top + h);
      g.quadraticCurveTo(fx - 4, top + h - fh * 0.5, fx + s * 5, top + h - fh);
      g.quadraticCurveTo(fx + 5, top + h - fh * 0.5, fx + w / n / 1.4, top + h);
      g.fill();
    }
  });
  g.save();
  g.translate(DRUM.x, DRUM.y + dy);
  bars(g, open);
  g.restore();
}

function ratchet(g, x, pos) {
  const y0 = 152, y1 = 344;
  g.fillStyle = '#0B0C0E';
  g.fillRect(x - 8, y0 - 3, 16, y1 - y0 + 6);
  const off = (pos * DRUM.h) % TOOTH;
  g.fillStyle = C.brassLo;
  g.fillRect(x - 6, y0, 12, y1 - y0);
  for (let y = y0 - TOOTH + off; y < y1; y += TOOTH) {
    const a = Math.max(y0, y), b = Math.min(y1, y + 9);
    if (b <= a) continue;
    const k = 1 - Math.abs((a + b) / 2 - 248) / 125;
    g.fillStyle = C.brass;
    g.globalAlpha = 0.35 + 0.65 * k;
    g.fillRect(x - 6, a, 12, b - a);
    g.fillStyle = C.brassHi;
    g.fillRect(x - 6, a, 12, 1.6);
    g.globalAlpha = 1;
  }
}

function pawl(g, x, s, pos, moving) {
  const tick = moving ? 1 - ((pos * DRUM.h) % TOOTH) / TOOTH : 0;
  g.save();
  g.translate(x + s * 13, 366);
  g.rotate(s * tick * 0.45);
  g.fillStyle = '#0B0C0E';
  g.fillRect(-5, -27, 10, 30);
  g.fillStyle = C.steel;
  g.fillRect(-3.5, -26, 7, 28);
  g.fillStyle = C.steelHi;
  g.fillRect(-3.5, -26, 2, 28);
  g.restore();
  rivet(g, x + s * 13, 366, 3.5);
}

export function drawDrum(g, pos, t) {
  if (!built) build();
  const i = Math.min(3, Math.floor(pos + 1e-6));
  const f = Math.max(0, pos - i);
  g.save();
  g.beginPath();
  g.rect(DRUM.x, DRUM.y, DRUM.w, DRUM.h);
  g.clip();
  const dy = f * DRUM.h;
  g.drawImage(built[i], DRUM.x, DRUM.y + dy, DRUM.w, DRUM.h);
  if (i >= 2) fire(g, t, i, dy);
  if (f > 0 && i < 3) {
    g.drawImage(built[i + 1], DRUM.x, DRUM.y + dy - DRUM.h, DRUM.w, DRUM.h);
    if (i + 1 >= 2) fire(g, t, i + 1, dy - DRUM.h);
    g.fillStyle = '#0B0C0E';
    g.fillRect(DRUM.x, DRUM.y + dy - 2, DRUM.w, 4);
  }
  g.drawImage(built.shade, DRUM.x, DRUM.y, DRUM.w, DRUM.h);
  g.restore();
  for (const s of [-1, 1]) {
    const x = s < 0 ? DRUM.x - 7 : DRUM.x + DRUM.w + 7;
    ratchet(g, x, pos);
    pawl(g, x, -s, pos, f > 0);
  }
}


import { W, H, BUMPERS } from './table.js';
import { C, brassGrad, rivet, pipe } from './render.js';

const TAU = Math.PI * 2;
export const INSERTS = [
  { x: 192, y: 706, text: '1' },
  { x: 244, y: 718, text: '2' },
  { x: 296, y: 718, text: '3' },
  { x: 348, y: 706, text: 'F' },
];

function groove(g, draw, w = 2) {
  g.lineWidth = w;
  g.strokeStyle = 'rgba(190,205,220,0.13)';
  g.save();
  g.translate(1.2, 1.4);
  draw();
  g.stroke();
  g.restore();
  g.strokeStyle = '#12151A';
  draw();
  g.stroke();
}

export function drawFloorArt(g) {
  for (let y = 368; y < 412; y += 8) {
    for (let x = 78 + ((y / 8) % 2) * 8; x < 466; x += 16) {
      const s = (y / 8) % 2 ? 1 : -1;
      g.strokeStyle = '#0B0C0E';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x - 3, y + 3 * s + 1);
      g.lineTo(x + 3, y - 3 * s + 1);
      g.stroke();
      g.strokeStyle = '#3B434E';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x - 3, y + 3 * s);
      g.lineTo(x + 3, y - 3 * s);
      g.stroke();
    }
  }
  groove(g, () => {
    g.beginPath();
    g.arc(258, 560, 92, 0, TAU);
    g.moveTo(258 + 64, 560);
    g.arc(258, 560, 64, 0, TAU);
  });
  groove(g, () => {
    g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * TAU, r = i % 8 < 4 ? 106 : 96;
      const x = 258 + Math.cos(a) * r, y = 560 + Math.sin(a) * r;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
  });
  g.font = '900 40px Impact, "Arial Narrow", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(190,205,220,0.12)';
  g.fillText('No.1', 259.2, 561.4);
  g.fillStyle = '#14181D';
  g.fillText('No.1', 258, 560);
  for (const bp of BUMPERS) {
    const x0 = 270 + (bp.x - 270) * 0.08;
    groove(g, () => {
      g.beginPath();
      g.moveTo(x0, 432);
      g.lineTo(x0, bp.y > 550 ? 456 : 446);
      g.lineTo(bp.x, bp.y > 550 ? 456 : 446);
      g.lineTo(bp.x, bp.y - 34);
    }, 5);
    g.fillStyle = '#1A1E24';
    g.beginPath();
    g.arc(bp.x, bp.y, bp.r + 13, 0, TAU);
    g.fill();
    g.strokeStyle = '#4B5460';
    g.lineWidth = 1.2;
    g.stroke();
    for (let i = 0; i < 8; i++) rivet(g, bp.x + Math.cos((i / 8) * TAU + 0.2) * (bp.r + 9), bp.y + Math.sin((i / 8) * TAU + 0.2) * (bp.r + 9), 1.5);
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const x = s < 0 ? 55 : 461, y = 752 - k * 16;
      groove(g, () => {
        g.beginPath();
        g.moveTo(x - 9, y - 6);
        g.lineTo(x, y + 3);
        g.lineTo(x + 9, y - 6);
      }, 2.5);
    }
  }
  for (const n of INSERTS) {
    g.fillStyle = '#0E1013';
    g.beginPath();
    g.arc(n.x, n.y, 18, 0, TAU);
    g.fill();
    g.strokeStyle = C.brassLo;
    g.lineWidth = 2;
    g.stroke();
  }
}

function bracket(g, x, y, vertical) {
  g.fillStyle = '#0B0C0E';
  g.fillRect(x - (vertical ? 9 : 5), y - (vertical ? 5 : 9), vertical ? 18 : 10, vertical ? 10 : 18);
  g.fillStyle = vertical ? brassGrad(g, x - 8, 0, x + 8, 0) : brassGrad(g, 0, y - 8, 0, y + 8);
  g.fillRect(x - (vertical ? 8 : 4), y - (vertical ? 4 : 8), vertical ? 16 : 8, vertical ? 8 : 16);
}

function plaque(g, x, y, w, a, b) {
  g.fillStyle = '#0B0C0E';
  g.fillRect(x - w / 2 - 2, y - 19, w + 4, 38);
  g.fillStyle = brassGrad(g, x - w / 2, y - 17, x + w / 2, y + 17);
  g.fillRect(x - w / 2, y - 17, w, 34);
  g.fillStyle = '#2A1A08';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 13px Impact, "Arial Narrow", sans-serif';
  g.fillText(a, x, y - 6);
  g.font = 'bold 9px ui-monospace, Consolas, monospace';
  g.fillText(b, x, y + 8);
  for (const dx of [-1, 1]) for (const dy of [-12, 12]) rivet(g, x + dx * (w / 2 - 5), y + dy, 1.4);
}

export function drawCabinet(g) {
  for (const s of [0, 1]) {
    const X = (x) => (s ? W - x : x);
    pipe(g, [[8, 262], [8, 66], [66, 8], [196, 8]].map(([x, y]) => [X(x), y]), 9, C.copper, '#E0A07A');
    pipe(g, [[26, 196], [26, 84], [84, 26], [146, 26]].map(([x, y]) => [X(x), y]), 6, C.brass, C.brassHi);
    bracket(g, X(8), 210, true);
    bracket(g, X(8), 110, true);
    bracket(g, X(26), 160, true);
    bracket(g, X(120), 8, false);
    bracket(g, X(112), 26, false);
  }
}

export function drawAprons(g) {
  pipe(g, [[8, 262], [8, H]], 9, C.copper, '#E0A07A');
  for (const y of [320, 460, 600, 740, 880]) bracket(g, 8, y, true);
  pipe(g, [[W - 8, 262], [W - 8, H]], 9, C.copper, '#E0A07A');
  for (const y of [320, 460, 600, 740, 880]) bracket(g, W - 8, y, true);
  plaque(g, 92, 914, 116, 'BOILER WORKS', 'EST. 1895');
  plaque(g, 420, 914, 104, 'IRON FORK', 'STAGE No.1');
}

const DONE = { S0: 0, S1: 0, 'S1>S2': 1, S2: 1, 'S2>S3': 2, S3: 2, 'S3>S4': 3, S4: 3, S5: 4 };
export function drawInserts(g, state, t) {
  const done = DONE[state] ?? 0;
  const playing = state !== 'S0' && !state.includes('>');
  INSERTS.forEach((n, i) => {
    const k = i < done ? 1 : i === done && playing ? (t % 0.8 < 0.45 ? 0.85 : 0.15) : 0;
    const gr = g.createRadialGradient(n.x - 3, n.y - 4, 1, n.x, n.y, 15);
    gr.addColorStop(0, k > 0.5 ? '#FFE9BC' : '#5A371C');
    gr.addColorStop(0.55, k > 0.5 ? C.lamp : C.lampOff);
    gr.addColorStop(1, k > 0.5 ? '#A84E0C' : '#20130A');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(n.x, n.y, 15, 0, TAU);
    g.fill();
    g.fillStyle = k > 0.5 ? '#3A1604' : '#8A6038';
    if (n.text === 'F') {
      g.fillRect(n.x - 6, n.y - 8, 12, 5);
      g.fillRect(n.x - 6, n.y - 5, 3.5, 13);
      g.fillRect(n.x + 2.5, n.y - 5, 3.5, 13);
      return;
    }
    g.font = '900 18px Impact, "Arial Narrow", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(n.text, n.x, n.y + 1);
  });
}

const SEG = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 1, 2], [0, 2, 1, 2], [0, 1, 0, 2], [0, 0, 0, 1], [0, 1, 1, 1]];
const DIGIT = { 1: [1, 2], 2: [0, 1, 6, 4, 3], 3: [0, 1, 6, 2, 3] };
export function drawStageDigit(g, n) {
  const x = 137, y = 73;
  g.fillStyle = '#0C0D10';
  g.fillRect(x - 6, y - 5, 22, 28);
  g.strokeStyle = C.brassLo;
  g.lineWidth = 1.5;
  g.strokeRect(x - 6, y - 5, 22, 28);
  g.lineCap = 'round';
  g.lineWidth = 2.6;
  SEG.forEach(([ax, ay, bx, by], i) => {
    g.strokeStyle = DIGIT[n].includes(i) ? C.led : C.ledOff;
    const dx = Math.sign(bx - ax) * 2, dy = Math.sign(by - ay) * 2;
    g.beginPath();
    g.moveTo(x + ax * 10 + dx, y + ay * 9 + dy);
    g.lineTo(x + bx * 10 - dx, y + by * 9 - dy);
    g.stroke();
  });
}

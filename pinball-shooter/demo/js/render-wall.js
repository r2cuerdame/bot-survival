import { ARCH } from './table.js';
import { SCOOP, WALL } from './transition.js';
import { C, brassGrad, rivet, lamp } from './render.js';

const TAU = Math.PI * 2;

export function drawScoop(g, tr, t) {
  const { x, y } = SCOOP;
  g.fillStyle = brassGrad(g, x - 24, y - 26, x + 24, y + 22);
  g.beginPath();
  g.arc(x, y - 4, 23, Math.PI, 0);
  g.lineTo(x + 23, y + 16);
  g.lineTo(x - 23, y + 16);
  g.closePath();
  g.fill();
  g.strokeStyle = '#0B0C0E';
  g.lineWidth = 2;
  g.stroke();
  const hole = g.createRadialGradient(x, y + 3, 2, x, y, 15);
  hole.addColorStop(0, '#000');
  hole.addColorStop(1, '#1A1D22');
  g.fillStyle = hole;
  g.beginPath();
  g.arc(x, y, 14, 0, TAU);
  g.fill();
  for (const [dx, dy] of [[-18, 10], [18, 10], [-15, -14], [15, -14]]) rivet(g, x + dx, y + dy, 1.8);
  const armed = tr.mode === 'wait';
  lamp(g, x, y - 20, 4, armed && t % 0.5 < 0.25 ? 1 : 0.1);
  if (tr.caught && tr.mode !== 'off' && tr.mode !== 'eject') {
    const gr = g.createRadialGradient(x + 30, y - 12, 0, x + 30, y - 12, 13);
    gr.addColorStop(0, '#D8FFE2');
    gr.addColorStop(0.35, '#38D864');
    gr.addColorStop(1, 'rgba(56,216,100,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x + 30, y - 12, 13, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = '#12301B';
    g.beginPath();
    g.arc(x + 30, y - 12, 4, 0, TAU);
    g.fill();
  }
}

function hazard(g, x, y, w, h) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = '#17191C';
  g.fillRect(x, y, w, h);
  g.fillStyle = '#D89B1C';
  for (let k = -h; k < w + h; k += 28) {
    g.beginPath();
    g.moveTo(x + k, y + h);
    g.lineTo(x + k + h, y);
    g.lineTo(x + k + h + 14, y);
    g.lineTo(x + k + 14, y + h);
    g.fill();
  }
  g.restore();
}

let panels = null;
function buildPanel(side, clears) {
  const w = (WALL.x1 - WALL.x0) / 2, h = WALL.y1 - WALL.y0;
  const cv = document.createElement('canvas');
  cv.width = w * 2;
  cv.height = h * 2;
  const g = cv.getContext('2d');
  g.scale(2, 2);
  for (let x = 0; x < w; x += 11) {
    const gr = g.createLinearGradient(x, 0, x + 11, 0);
    gr.addColorStop(0, '#1B1E23');
    gr.addColorStop(0.35, '#4A525D');
    gr.addColorStop(1, '#23272D');
    g.fillStyle = gr;
    g.fillRect(x, 0, 11, h);
  }
  hazard(g, 0, h - 34, w, 26);
  hazard(g, 0, 74, w, 18);
  g.fillStyle = 'rgba(120,60,25,0.18)';
  for (let i = 0; i < 14; i++) g.fillRect((i * 53) % w, 96 + ((i * 89) % 180), 3, 30 + ((i * 37) % 50));
  g.fillStyle = '#C9A23A';
  g.font = '900 46px Impact, "Arial Narrow", sans-serif';
  g.textBaseline = 'middle';
  g.textAlign = side < 0 ? 'right' : 'left';
  const edge = side < 0 ? w - 14 : 14;
  g.fillText(side < 0 ? 'STAGE' : `${String(clears).padStart(2, '0')}`, edge, 180);
  g.fillText(side < 0 ? 'CLE' : 'AR', side < 0 ? w - 1 : 1, 240);
  g.fillStyle = 'rgba(27,30,35,0.55)';
  for (let x = 0; x < w; x += 11) g.fillRect(x, 150, 1.5, 120);
  for (let y = 12; y < h; y += 28) {
    rivet(g, 7, y, 2.2);
    rivet(g, w - 7, y, 2.2);
  }
  return cv;
}

export function drawWall(g, tr, t) {
  if (tr.wall <= 0) return;
  const key = tr.clears + 1;
  if (!panels || panels.key !== key) panels = { key, L: buildPanel(-1, 1), R: buildPanel(1, 1) };
  const w = (WALL.x1 - WALL.x0) / 2, h = WALL.y1 - WALL.y0;
  const shake = tr.latched ? Math.sin((t - tr.since) * 52) * Math.max(0, 1 - (t - tr.since) / 1.5) * 0.9 : 0;
  g.save();
  g.beginPath();
  g.moveTo(WALL.x0, WALL.y1);
  g.lineTo(WALL.x0, ARCH.cy);
  g.arc(ARCH.cx, ARCH.cy, ARCH.r - 6, Math.PI, 0);
  g.lineTo(WALL.x1, WALL.y1);
  g.closePath();
  g.clip();
  g.beginPath();
  g.rect(WALL.x0, WALL.y0, WALL.x1 - WALL.x0, h);
  g.clip();
  g.fillStyle = `rgba(0,0,0,${0.35 * tr.wall})`;
  g.fillRect(WALL.x0, WALL.y0, WALL.x1 - WALL.x0, h);
  g.drawImage(panels.L, WALL.x0 - w * (1 - tr.wall) + shake, WALL.y0, w, h);
  g.drawImage(panels.R, WALL.x0 + w + w * (1 - tr.wall) + shake, WALL.y0, w, h);
  if (tr.wall >= 1) {
    g.fillStyle = '#0B0C0E';
    g.fillRect(269, WALL.y0, 2, h);
  }
  g.restore();
  g.fillStyle = C.steel;
  g.fillRect(WALL.x0, WALL.y1 - 3, WALL.x1 - WALL.x0, 5);
  const blink = Math.floor(t / 0.167) % 2;
  lamp(g, 150, 66, 7, blink ? 1 : 0.1);
  lamp(g, 390, 66, 7, blink ? 0.1 : 1);
  if (tr.latched) {
    const drop = Math.min(1, (t - tr.since) / 0.15) * 18;
    g.fillStyle = '#0B0C0E';
    g.fillRect(256, 312, 28, 74);
    g.fillStyle = brassGrad(g, 258, 314, 282, 384);
    g.fillRect(258, 314, 24, 70);
    g.fillStyle = C.steelHi;
    g.fillRect(262, 312 + drop, 16, 44);
    g.fillStyle = C.led;
    g.fillRect(262, 296, 16, 9);
  }
}

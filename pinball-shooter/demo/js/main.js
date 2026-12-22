import { W, H, STEP } from './table.js';
import { createSim, step, setInput } from './physics.js';
import { createRenderer } from './render.js';
import { attachStage, jumpTo } from './stage.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('board');
const sim = createSim();
attachStage(sim);
const audio = createAudio(sim);
const render = createRenderer(canvas);
const view = { scale: 1, ox: 0, oy: 0, gauge: 0, strip: 0 };
window.__PB__ = { sim, setInput, jumpTo, step, audio, errors: [] };
window.addEventListener('error', (e) => window.__PB__.errors.push(String(e.message)));

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = window.innerWidth, ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  const s = Math.min(cw / W, ch / H);
  view.css = s;
  view.scale = s * dpr;
  view.ox = Math.round(((cw - W * s) / 2) * dpr);
  view.oy = 0;
  view.boardBottom = H * s;
  view.muteX = view.ox / dpr + 48;
  view.cw = cw;
  view.ch = ch;
}
window.addEventListener('resize', layout);
layout();

const KEYS = { ArrowLeft: 'L', KeyZ: 'L', ArrowRight: 'R', Slash: 'R', ArrowDown: 'P', Space: 'P' };
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(ev, audio.unlock, { capture: true, passive: true });
window.addEventListener('blur', () => {
  pointers.clear();
  for (const k of ['L', 'R', 'P']) if (k === 'P' ? sim.plunger.held : sim.flippers[k].held) setInput(sim, k, false);
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) audio.toggle();
  const k = KEYS[e.code];
  if (!k) return;
  e.preventDefault();
  if (!e.repeat) setInput(sim, k, true);
});
window.addEventListener('keyup', (e) => {
  const k = KEYS[e.code];
  if (!k) return;
  e.preventDefault();
  setInput(sim, k, false);
});

const pointers = new Map();
function zoneOf(x, y) {
  const w = view.cw;
  if (x < w * 0.38) return 'L';
  if (x > w * 0.62) return 'R';
  return y > view.ch * 0.55 ? 'P' : null;
}
function refreshTouch() {
  const held = { L: false, R: false, P: false };
  for (const z of pointers.values()) if (z) held[z] = true;
  for (const k of ['L', 'R', 'P']) {
    const cur = k === 'P' ? sim.plunger.held : sim.flippers[k].held;
    if (cur !== held[k]) setInput(sim, k, held[k]);
  }
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (e.clientX < view.muteX && e.clientY < 48) {
    audio.toggle();
    return;
  }
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, zoneOf(e.clientX, e.clientY));
  refreshTouch();
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(ev, (e) => {
    pointers.delete(e.pointerId);
    refreshTouch();
  });
}
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function drawMute(g) {
  const dpr = view.scale / view.css;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const x = view.muteX - 26, y = 24;
  g.fillStyle = '#C89B3C';
  g.beginPath();
  g.arc(x, y, 14, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#17191C';
  g.beginPath();
  g.moveTo(x - 8, y - 3);
  g.lineTo(x - 4, y - 3);
  g.lineTo(x + 1, y - 7);
  g.lineTo(x + 1, y + 7);
  g.lineTo(x - 4, y + 3);
  g.lineTo(x - 8, y + 3);
  g.fill();
  g.strokeStyle = '#17191C';
  g.lineWidth = 2;
  g.beginPath();
  if (audio.muted) {
    g.moveTo(x + 4, y - 4);
    g.lineTo(x + 10, y + 4);
    g.moveTo(x + 10, y - 4);
    g.lineTo(x + 4, y + 4);
  } else {
    g.arc(x + 1, y, 5, -0.9, 0.9);
    g.moveTo(x + 7, y - 7);
    g.arc(x + 1, y, 9, -0.9, 0.9);
  }
  g.stroke();
}

function drawControls(g) {
  const dpr = view.scale / view.css;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const top = view.boardBottom;
  const h = view.ch - top;
  if (h < 56) return;
  const grd = g.createLinearGradient(0, top, 0, view.ch);
  grd.addColorStop(0, '#1A1D22');
  grd.addColorStop(1, '#0E1013');
  g.fillStyle = grd;
  g.fillRect(0, top, view.cw, h);
  const cy = top + h / 2;
  const btn = (x, label, on) => {
    const r = Math.min(34, h * 0.36);
    const gr = g.createRadialGradient(x - r * 0.3, cy - r * 0.35, 2, x, cy, r);
    gr.addColorStop(0, on ? '#FFE6C2' : '#E9CF94');
    gr.addColorStop(0.5, on ? '#E0A040' : '#C89B3C');
    gr.addColorStop(1, '#5E4416');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, cy + (on ? 2 : 0), r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#0B0C0E';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#17191C';
    g.font = `bold ${Math.round(r * 0.55)}px ui-monospace, Consolas, monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, x, cy + (on ? 2 : 0));
  };
  btn(view.cw * 0.17, '◀', sim.flippers.L.held);
  btn(view.cw * 0.83, '▶', sim.flippers.R.held);
  const pull = sim.plunger.held ? Math.min(1, sim.plunger.pull) : 0;
  btn(view.cw * 0.5, '▼', sim.plunger.held);
  g.fillStyle = '#2A0808';
  g.fillRect(view.cw * 0.5 - 40, cy + h * 0.36, 80, 5);
  if (sim.stage) {
    g.fillStyle = '#0C0D10';
    g.fillRect(view.cw * 0.5 - 62, top + 4, 124, 22);
    g.fillStyle = '#FF2418';
    g.font = 'bold 16px ui-monospace, Consolas, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(sim.stage.score).padStart(8, '0'), view.cw * 0.5, top + 15);
  }
  g.fillStyle = pull >= 0.15 ? '#FF7A1A' : '#7A3A12';
  g.fillRect(view.cw * 0.5 - 40, cy + h * 0.36, 80 * pull, 5);
}

const g = canvas.getContext('2d');
let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    step(sim);
    acc -= STEP;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0B0C0E';
  g.fillRect(0, 0, canvas.width, canvas.height);
  audio.frame();
  render(sim, view);
  drawMute(g);
  drawControls(g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

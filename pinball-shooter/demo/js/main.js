import { W, H, STEP } from './table.js';
import { createSim, step, setInput } from './physics.js';
import { createRenderer } from './render.js';
import { attachStage, jumpTo } from './stage.js';
import { createAudio } from './audio.js';
import { hintFor, introFor, keyHelp } from './hint.js';

const LANG = (navigator.language || 'en').startsWith('ko') ? 'ko' : 'en';
const FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

const canvas = document.getElementById('board');
const first = new URLSearchParams(location.search).get('stage') === '2' ? 1 : 0;
const sim = createSim({ set: first });
attachStage(sim, first);
const audio = createAudio(sim);
audio.prepare();
const render = createRenderer(canvas);
const view = { scale: 1, ox: 0, oy: 0, gauge: 0, strip: 0, touch: matchMedia('(pointer: coarse)').matches };
window.__PB__ = { sim, art: render.art, setInput, jumpTo, step, audio, errors: [] };
window.addEventListener('error', (e) => window.__PB__.errors.push(String(e.message)));

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = window.innerWidth, ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  const s = Math.min(cw / W, (ch > cw ? ch - 118 : ch) / H);
  view.css = s;
  view.scale = s * dpr;
  view.ox = Math.round(((cw - W * s) / 2) * dpr);
  view.oy = 0;
  view.boardBottom = H * s;
  view.muteX = view.ox / dpr + 48;
  view.cw = cw;
  view.ch = ch;
  const bar = ch - view.boardBottom, side = view.ox / dpr;
  view.pads = null;
  if (bar >= 56) {
    const y = view.boardBottom + 48 + (bar - 60) / 2, r = Math.min(36, (bar - 62) * 0.48);
    view.pads = { L: [cw * 0.17, y, r], P: [cw * 0.5, y, r], R: [cw * 0.83, y, r] };
  } else if (view.touch && side >= 150) {
    const r = Math.min(38, side * 0.18), y = ch - r - 24;
    view.pads = { L: [r + 28, y, r], P: [cw - side + r + 16, y, r], R: [cw - r - 28, y, r] };
  }
}
function setTouch(on) {
  if (view.touch === on) return;
  view.touch = on;
  layout();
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
  setTouch(false);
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
  if (view.pads && view.ch - view.boardBottom < 56) {
    const [px, py, pr] = view.pads.P;
    if (Math.hypot(x - px, y - py) < pr + 12) return 'P';
  }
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
  if (e.pointerType === 'touch') setTouch(true);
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

function drawSidePanel(g) {
  const right = view.ox / (view.scale / view.css);
  if (right < 190) return;
  const h = view.touch ? 104 : 176;
  const w = Math.min(280, right - 24), x = right - w - 12, y = 70;
  g.fillStyle = '#1A1D22';
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#7A5A1E';
  g.lineWidth = 2;
  g.strokeRect(x, y, w, h);
  g.fillStyle = '#0C0D10';
  g.fillRect(x + 14, y + 14, w - 28, 38);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#FF2418';
  g.font = 'bold 26px ui-monospace, Consolas, monospace';
  g.fillText(String(sim.stage.score).padStart(8, '0'), x + w / 2, y + 34);
  g.fillStyle = '#E9CF94';
  g.font = `600 ${w < 240 ? 12 : 15}px ${FONT}`;
  g.fillText(hintFor(sim, LANG, view.touch), x + w / 2, y + 78, w - 16);
  if (view.touch) return;
  g.fillStyle = '#8C96A4';
  g.font = `13px ${FONT}`;
  keyHelp(LANG).forEach((line, i) => g.fillText(line, x + w / 2, y + 112 + i * 21));
}

function ring(g, x, y, r) {
  g.strokeStyle = `rgba(255,148,40,${0.45 + 0.45 * Math.sin(sim.t * 6)})`;
  g.lineWidth = 4;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}

function drawIntro(g) {
  if (sim.stats.launches || sim.ball.mode !== 'lane' || !render.art.sets[first + 1] || !render.art.common) return;
  const dpr = view.scale / view.css;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const k = Math.max(0.8, Math.min(1.25, view.css / 0.72));
  const w = Math.min(268 * k, W * view.css * 0.84), h = 104 * k;
  const cx = view.ox / dpr + 262 * view.css, y = 555 * view.css - h / 2;
  g.fillStyle = '#14171B';
  g.fillRect(cx - w / 2, y, w, h);
  g.strokeStyle = '#C89B3C';
  g.lineWidth = 2;
  g.strokeRect(cx - w / 2, y, w, h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  introFor(LANG, view.touch || view.ch - view.boardBottom >= 56).forEach((line, i) => {
    g.fillStyle = i ? '#E9CF94' : '#FF9428';
    g.font = `${i ? 600 : 700} ${Math.round((i ? 14 : 17) * k)}px ${FONT}`;
    g.fillText(line, cx, y + [24, 56, 81][i] * k, w - 16);
  });
}

function drawPads(g) {
  const btn = ([x, cy, r], label, on) => {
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
  const { L, R, P } = view.pads;
  btn(L, '◀', sim.flippers.L.held);
  btn(R, '▶', sim.flippers.R.held);
  btn(P, '▼', sim.plunger.held);
  if (sim.flippers.L.held || sim.flippers.R.held) view.flipped = true;
  if (!view.flipped && sim.ball.mode === 'field') for (const [x, y, r] of [L, R]) ring(g, x, y, r + 5);
  if (sim.ball.mode === 'lane' && !sim.plunger.held) ring(g, P[0], P[1], P[2] + 5);
}

function drawControls(g) {
  const dpr = view.scale / view.css;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const top = view.boardBottom;
  const h = view.ch - top;
  if (h < 56) {
    drawSidePanel(g);
    if (view.pads) drawPads(g);
    return;
  }
  const grd = g.createLinearGradient(0, top, 0, view.ch);
  grd.addColorStop(0, '#1A1D22');
  grd.addColorStop(1, '#0E1013');
  g.fillStyle = grd;
  g.fillRect(0, top, view.cw, h);
  drawPads(g);
  const pull = sim.plunger.held ? Math.min(1, sim.plunger.pull) : 0;
  g.fillStyle = '#E9CF94';
  g.font = `600 13px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(hintFor(sim, LANG, true), view.cw * 0.5, top + 38, view.cw - 20);
  g.fillStyle = '#2A0808';
  g.fillRect(view.cw * 0.5 - 40, view.ch - 8, 80, 5);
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
  g.fillRect(view.cw * 0.5 - 40, view.ch - 8, 80 * pull, 5);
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
  drawIntro(g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

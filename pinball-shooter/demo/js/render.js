import { W, H } from './table.js';
import { createArt, PX } from './art.js';
import { createParts } from './render-parts.js';
import { lamp } from './render-kit.js';
import { drawVentSlats, drawSteam } from './render-steam.js';
import { SCOOP } from './transition.js';
import { bossPips } from './boss.js';
import { LOOK } from './look.js';
import { TOWER } from './tower.js';

const DRUM = { x: 70, y: 120, w: 400, h: 240, turn: 1.05 };
const INSERTS = [[192, 706], [244, 718], [296, 718], [348, 706]];
const GRATES = [[12, 26, 52, 70], [12, 138, 52, 70], [336, 26, 52, 70], [336, 138, 52, 70]];
const LIT = { x: 160, y: 680 };
const WALL_H = 920;
const DONE = { S0: 0, S1: 0, 'S1>S2': 1, S2: 1, 'S2>S3': 2, S3: 2, 'S3>S4': 3, S4: 3, S5: 4 };
const SEG = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 1, 2], [0, 2, 1, 2], [0, 1, 0, 2], [0, 0, 0, 1], [0, 1, 1, 1]];
const DIGIT = { 1: [1, 2], 2: [0, 1, 6, 4, 3] };
const TAU = Math.PI * 2;

function ledCount(bo, t) {
  if (bo.mode === 'lift') return Math.floor(Math.max(0, t - bo.since - 1.2) / 0.08);
  if (bo.mode === 'down') return t - bo.since < 0.45 && (t - bo.since) % 0.15 < 0.08 ? 10 : 0;
  return bo.mode === 'fight' || bo.mode === 'morph' ? bossPips(bo) : 0;
}

function drawLeds(g, lit) {
  for (let i = 0; i < lit; i++) {
    const x = 172 + i * 20;
    g.fillStyle = '#FF2A18';
    g.fillRect(x + 0.5, 77, 15, 9);
    g.fillStyle = 'rgba(255,190,170,0.75)';
    g.fillRect(x + 2, 78.2, 12, 2);
  }
}

function drawStageDigit(g, n) {
  g.lineCap = 'round';
  g.lineWidth = 2.6;
  g.strokeStyle = '#FF2A18';
  g.beginPath();
  for (const i of DIGIT[n]) {
    const [ax, ay, bx, by] = SEG[i];
    const dx = Math.sign(bx - ax) * 2, dy = Math.sign(by - ay) * 2;
    g.moveTo(135.5 + ax * 10 + dx, 73.5 + ay * 9 + dy);
    g.lineTo(135.5 + bx * 10 - dx, 73.5 + by * 9 - dy);
  }
  g.stroke();
}

function drawInserts(g, set, state, t) {
  const done = DONE[state] ?? 0;
  const playing = state !== 'S0' && !state.includes('>');
  INSERTS.forEach(([x, y], i) => {
    if (!(i < done || (i === done && playing && t % 0.8 < 0.45))) return;
    const r = 18.5, cy = y + 2;
    g.save();
    g.beginPath();
    g.arc(x, cy, r, 0, TAU);
    g.clip();
    g.drawImage(set.lit, (x - r - LIT.x) * PX, (cy - r - LIT.y) * PX, r * 2 * PX, r * 2 * PX, x - r, cy - r, r * 2, r * 2);
    g.restore();
  });
}

function shadeStrip() {
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = DRUM.h;
  const g = cv.getContext('2d');
  const sh = g.createLinearGradient(0, 0, 0, DRUM.h);
  for (const [k, a] of [[0, 0.8], [0.12, 0.42], [0.34, 0.12], [0.6, 0.1], [0.86, 0.36], [1, 0.72]]) sh.addColorStop(k, `rgba(6,8,11,${a})`);
  g.fillStyle = sh;
  g.fillRect(0, 0, 4, DRUM.h);
  return cv;
}

export function createRenderer(canvas) {
  const g = canvas.getContext('2d', { alpha: false });
  const art = createArt();
  const parts = createParts(g, art);
  const shade = shadeStrip();
  const bases = {};
  const warmed = new Set();
  const rehearsed = new Set();

  function base(set, view) {
    const w = Math.round(W * view.scale), h = Math.round(H * view.scale);
    const have = bases[set.n];
    if (have && have.width === w && have.height === h) return have;
    const cv = have || document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const cg = cv.getContext('2d');
    cg.imageSmoothingQuality = 'high';
    cg.drawImage(set.stage, 0, 0, w, h);
    cg.drawImage(set.fixed || art.common.fixed, 0, 0, w, h);
    bases[set.n] = cv;
    return cv;
  }

  function warm(view) {
    const all = [art.common, ...Object.values(art.sets)].flatMap((s) => Object.values(s).filter((v) => v instanceof ImageBitmap));
    const next = all.find((im) => !warmed.has(im));
    if (next) {
      warmed.add(next);
      g.drawImage(next, 0, 0, 8, 8);
      return;
    }
    const cold = Object.values(art.sets).find((s) => !bases[s.n]);
    if (cold) g.drawImage(base(cold, view), 0, 0, 8, 8);
  }

  function rehearseTable(set, st, view, t) {
    if (rehearsed.has(set.n)) return;
    rehearsed.add(set.n);
    g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    g.globalAlpha = 0.5;
    if (st.set + 1 === set.n) parts.table(st.table, st.boss, t);
    lamp(g, W / 2, H / 2, 4, 1);
    g.globalAlpha = 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function clipToPixels(x, y, w, h) {
    const m = g.getTransform();
    const x0 = Math.ceil(x * m.a + m.e), y0 = Math.ceil(y * m.d + m.f);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath();
    g.rect(x0, y0, Math.floor((x + w) * m.a + m.e) - x0, Math.floor((y + h) * m.d + m.f) - y0);
    g.clip();
    g.setTransform(m);
  }

  function loading(view) {
    g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    g.fillStyle = '#C89B3C';
    g.font = '900 22px Impact, "Arial Narrow", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PINBALL SHOOTER', W / 2, 380);
    g.fillStyle = '#2A2F37';
    g.fillRect(W / 2 - 90, 404, 180, 6);
    g.fillStyle = '#C89B3C';
    g.fillRect(W / 2 - 90, 404, 180 * Math.min(1, art.done / art.total), 6);
  }

  function drum(set, pos, t) {
    const i = Math.min(3, Math.floor(pos + 1e-6)), f = Math.max(0, pos - i), dy = f * DRUM.h;
    const pane = (k, y) => {
      g.drawImage(set.drum, 0, k * DRUM.h * PX, DRUM.w * PX, DRUM.h * PX, DRUM.x, y, DRUM.w, DRUM.h);
      if (k < 2) return;
      GRATES.forEach(([x, gy, w, h], j) => {
        g.fillStyle = `rgba(255,130,30,${(k === 3 ? 0.2 : 0.1) * (1 + 0.6 * Math.sin(t * (4 + j) + j * 2))})`;
        g.fillRect(DRUM.x + x, y + gy, w, h);
      });
    };
    g.save();
    clipToPixels(DRUM.x, DRUM.y + 1, DRUM.w, DRUM.h - 1);
    pane(i, DRUM.y + dy);
    if (f > 0 && i < 3) pane(i + 1, DRUM.y + dy - DRUM.h);
    g.drawImage(shade, DRUM.x, DRUM.y, DRUM.w, DRUM.h);
    g.restore();
  }

  function gauge(st, t) {
    parts.needle(st.gaugeShown, t);
  }

  function wall(tr, t) {
    const k = tr.wall, half = W / 2, shake = tr.latched ? Math.sin((t - tr.since) * 52) * Math.max(0, 1 - (t - tr.since) / 1.5) * 0.9 : 0;
    const img = art.common.wall, dx = half * (1 - k);
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    g.fillStyle = `rgba(0,0,0,${0.4 * k})`;
    g.fillRect(0, 0, W, WALL_H);
    g.translate(shake, 0);
    g.drawImage(img, 0, 0, img.width / 2, img.height, -dx, 0, half, WALL_H);
    g.drawImage(img, img.width / 2, 0, img.width / 2, img.height, half + dx, 0, half, WALL_H);
    g.translate(dx, 0);
    parts.digits(String(tr.clears + 1).padStart(2, '0'), 355, 292, 38);
    g.restore();
    const lane = TOWER.mouth.laneTop;
    g.drawImage(art.common.fixed, 0, lane * PX, W * PX, (H - lane) * PX, 0, lane, W, H - lane);
    const blink = Math.floor(t / 0.167) % 2;
    lamp(g, 150, 66, 8, blink ? 1 : 0.1);
    lamp(g, 390, 66, 8, blink ? 0.1 : 1);
  }

  function scoopLamps(tr, t) {
    const { x, y } = SCOOP;
    if (tr.mode === 'wait' && t % 0.5 < 0.25) lamp(g, x, y - 18, 5, 1);
    if (!tr.caught || tr.mode === 'off' || tr.mode === 'eject') return;
    const gr = g.createRadialGradient(x + 32, y - 11, 0, x + 32, y - 11, 13);
    gr.addColorStop(0, '#D8FFE2');
    gr.addColorStop(0.35, '#38D864');
    gr.addColorStop(1, 'rgba(56,216,100,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x + 32, y - 11, 13, 0, TAU);
    g.fill();
  }

  function render(sim, view) {
    const t = sim.t, st = sim.stage;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const want = st.set + 1;
    if (!art.sets[want]) art.loadSet(want);
    const ready = !!art.sets[want];
    st.trans.hold = !ready;
    const set = art.sets[want] || art.sets[3 - want];
    if (!set || !art.common) return loading(view);
    if (st.state === 'S2' || want === 2) art.loadSet(3 - want);
    parts.use(set);
    warm(view);
    rehearseTable(set, st, view, t);
    g.drawImage(base(set, view), view.ox, view.oy);
    g.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    const p = st.state.includes('>') ? Math.min(1, (t - st.drumAt) / DRUM.turn) : 0;
    const pos = st.drum + p * p * (3 - 2 * p), look = LOOK[want];
    const tower = ready && want === 2;
    if (set.n === 1) drum(set, pos, t);
    if (tower) parts.under(sim, t, pos);
    drawInserts(g, set, st.state, t);
    g.translate(0, look.panel);
    drawStageDigit(g, want);
    drawLeds(g, ledCount(st.boss, t));
    g.translate(0, -look.panel);
    if (set.n === 1) parts.targets(st, t);
    if (ready && st.tableShow > 0) {
      g.globalAlpha = st.tableShow;
      parts.table(st.table, st.boss, t);
      g.globalAlpha = 1;
      if (st.state === 'S3') parts.cards(st, t);
    }
    drawVentSlats(g, look.vent, st.boss, t);
    if (ready) parts.boss(st.boss, t, sim.ball);
    for (const s of st.shots) parts.shot(s);
    parts.rollover(sim.roFlash && t - sim.roFlash < 0.2 ? 1 : 0.15);
    parts.slings(sim, t);
    if (tower) parts.over(sim);
    parts.bumpers(sim, t);
    const walled = st.trans.wall > 0;
    if (walled) wall(st.trans, t);
    else gauge(st, t);
    scoopLamps(st.trans, t);
    if (!walled) parts.gate(sim, t);
    parts.plunger(sim.plunger.held ? Math.min(1, sim.plunger.pull) : 0);
    if (sim.ball.mode !== 'drained' && !(walled && sim.ball.mode === 'held')) parts.ball(sim.ball);
    drawSteam(g, look.vent, st.boss, t);
    parts.flippers(sim);
  }
  render.art = art;
  return render;
}

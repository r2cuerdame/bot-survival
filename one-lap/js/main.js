import { createAudio, createHaptics, createCalibration, tap as tick, hit, miss, clear, warm } from '../../shared-audio/js/index.js';
import { createGame, SETS, SLOTS, AIR, slotDur } from './core.js';
import { bake, createMusic } from './music.js';
import { createStage, PAPER, CORAL, SUN, PINK, INK } from './draw.js';
import { VIEWS, FIRST } from './view.js';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);
const audio = createAudio({ theme: 'paper', musicDb: -3, sfxDb: -4, uiDb: -10, latencyKey: 'oneLap.latency' });
const buzz = createHaptics({ storageKey: 'oneLap.haptics' });
const game = createGame();
const demo = createGame();
const sec = () => performance.now() / 1000;
const LINES = [
  [0, '가시 하나 안 밟았네!', '꽃밭의 주인'],
  [3, '노래가 귀에 붙었지?', '노래하는 토끼'],
  [8, '가시들도 네 이름을 외웠대', '씩씩한 토끼'],
  [Infinity, '그래도 한 바퀴를 다 돌았어', '끈질긴 토끼'],
];

let mode = 'load';
let music = null;
let offset = null;
let demoDone = new Set();
let demoSet = 0;
let restartAt = 0;
let resultAt = 0;
let startedAt = 0;
let idleBars = 0;
let lastBar = -9;
let cal = null;
let pops = [];
let banner = null;
let reason = '';
let lastFrame = sec();
const best = Number(localStorage.getItem('oneLap.best') ?? -1);
let record = Number.isFinite(best) ? best : -1;
let look = localStorage.getItem('oneLap.view');
if (!VIEWS[look]) look = FIRST;

const view = { game: demo, t: 0, now: 0, dt: 0, sky: 0, prev: 0, mix: 1, turn: 0, party: 0, kick: 0, shake: 0, flash: 0, petals: 0, petalAt: [0, 0, 0, 0], hurt: -1, smile: 0, auto: undefined };

function heard() {
  const p = sec();
  const raw = audio.now() - p;
  if (offset === null || Math.abs(raw - offset) > 0.06) offset = raw;
  else offset += (raw - offset) * 0.08;
  return p + offset - audio.latency();
}

function sky(i) {
  if (view.sky === i) return;
  view.prev = view.sky;
  view.sky = i;
  view.mix = 0;
}

function pop(text, k, h, color, size = 20) {
  if (VIEWS[look].spin) pops = pops.filter((p) => p.text !== text);
  pops.push({ text, k, h, color, size, t: sec() });
  if (pops.length > 6) pops.shift();
}

function say(text, sub = '', keep = 1.5) {
  banner = { text, sub, t: sec(), keep };
}

function begin(set, lead) {
  const t0 = audio.now() + 0.12 + lead * slotDur(set);
  view.game = game;
  view.petals = 0;
  view.hurt = -1;
  view.auto = undefined;
  view.party = 0;
  reason = '';
  idleBars = 0;
  lastBar = -9;
  game.start(set, t0);
  music.start(game, set, t0, lead);
  mode = 'play';
  restartAt = 0;
}

function newRun() {
  game.state.stats = { jumps: 0, perfect: 0, falls: 0, extra: 0 };
  game.state.loops = [];
  startedAt = sec();
  stage.clearParts();
  pops = [];
  sky(0);
  begin(0, 8);
}

function lap(set) {
  view.petals = 0;
  view.hurt = -1;
  sky(set);
  say(SETS[set].name, '', 1.3);
}

function onEvent(e, loud) {
  const off = AIR / 2 / slotDur(view.game.state.set);
  if (e.type === 'set') {
    if (loud) lap(e.set);
    else view.petals = 0;
    if (!loud) sky(e.set);
    return;
  }
  if (e.type === 'drop') {
    const keep = view.game.state.nextAt - e.t - 0.35;
    stage.bloomAll(e.loop, off, sec(), keep);
    for (const s of e.loop) stage.burst(s + off, 14, loud ? 20 : 9, undefined, 1.5);
    view.flash = loud ? 1 : 0.35;
    view.party = 1;
    if (loud) {
      say('활짝!', '', 1.6);
      buzz.pulse('clear');
    }
    return;
  }
  if (e.type === 'dead') {
    const s = view.game.state;
    const due = e.t - AIR / 2;
    const near = s.taps.map((t) => t - due).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    reason = e.full ? '가시밭이 됐어' : near === undefined || Math.abs(near) > slotDur(s.set) * 0.9 ? '여긴 뛰어야 해' : near < 0 ? '조금 빨랐어' : '조금 늦었어';
    view.hurt = e.slot;
    view.shake = 1;
    stage.burst(e.slot + off, 12, 16, [CORAL, PAPER, INK], 1.1);
    music.stop(0.08);
    miss(audio);
    buzz.pulse('miss');
    restartAt = sec() + 0.55;
    return;
  }
  if (e.type === 'done' && loud) {
    clear(audio, { stars: 3, at: audio.now() + 0.25 });
    mode = 'result';
    resultAt = sec();
    sky(4);
    const f = game.state.stats.falls;
    if (record < 0 || f < record) {
      record = f;
      try {
        localStorage.setItem('oneLap.best', String(f));
      } catch (err) {}
    }
  }
}

function jumped(r, loud) {
  if (!r) return;
  const g = view.game;
  const off = AIR / 2 / slotDur(g.state.set);
  const k = g.phaseAt(r.t);
  stage.burst(k, 0, 5, [PAPER, '#58bd7e'], 0.45, 2.4);
  if (r.kind === 'plant') {
    view.petals = r.grown;
    view.petalAt[r.grown - 1] = sec();
    stage.burst(r.slot + off, 47 * stage.v.u, 12, [PINK, SUN, PAPER], 0.8);
    view.smile = sec() + 0.4;
  }
  if (!loud) return;
  if (r.kind === 'free') {
    if (g.state.phase === 'drop') {
      const s = ((Math.round(k) % SLOTS) + SLOTS) % SLOTS;
      music.lead(s, audio.now());
      stage.burst(k + 0.3, 40, 14, undefined, 1.1);
    } else tick(audio, { strong: true });
    buzz.pulse('tap');
    return;
  }
  if (r.kind === 'plant' || r.kind === 'extra') {
    tick(audio, { strong: true });
    music.sing(r.slot, audio.now(), 0.85);
    buzz.pulse(r.kind === 'plant' ? 'perfect' : 'hit');
    if (r.kind === 'extra') pop('어라, 하나 더!', r.slot + off, 64, SUN, 17);
    return;
  }
  if (r.kind === 'clear') {
    hit(audio, { grade: r.grade, step: r.slot });
    buzz.pulse(r.grade === 'perfect' ? 'perfect' : 'hit');
    if (r.grade === 'perfect') {
      pop('딱!', r.slot + off, 66, PAPER, 21);
      stage.burst(r.slot + off, 40, 5, [SUN, PAPER], 0.6);
    }
    return;
  }
  tick(audio);
  buzz.pulse('tap');
}

const layout = () => {
  const { W, H } = stage.v;
  const w = Math.min(W - 124, 210);
  return { buzz: [W - 34, 36], cal: [34, 36], tabs: { x: (W - w) / 2, y: 21, w, h: 30 }, H, W };
};
const scene = () => (mode === 'play' || mode === 'result' ? mode : 'title');

function choose(x, y) {
  const b = layout().tabs;
  if (x === null || y > b.y + b.h + 8 || x < b.x - 4 || x > b.x + b.w + 4) return false;
  look = Object.keys(VIEWS)[Math.max(0, Math.min(2, Math.floor(((x - b.x) / b.w) * 3)))];
  try {
    localStorage.setItem('oneLap.view', look);
  } catch (err) {}
  tick(audio, { ui: true });
  return true;
}
const inside = (x, y, p) => Math.hypot(x - p[0], y - p[1]) < 28;

function press(x, y, stamp) {
  if (mode === 'load') return;
  if (audio.context && audio.context.state !== 'running') audio.unlock();
  if (choose(x, y)) return;
  const L = layout();
  if (x !== null && (mode === 'title' || mode === 'result') && inside(x, y, L.buzz)) {
    buzz.toggle();
    buzz.pulse('hit');
    tick(audio, { ui: true });
    return;
  }
  if (x !== null && mode === 'title' && inside(x, y, L.cal)) {
    cal = createCalibration(audio, { bpm: 100, beats: 12 });
    cal.beatsAt = cal.start();
    cal.n = 0;
    mode = 'cal';
    return;
  }
  if (mode === 'title') {
    tick(audio, { ui: true, strong: true });
    buzz.pulse('tap');
    newRun();
    return;
  }
  if (mode === 'result') {
    if (sec() - resultAt < 0.8) return;
    music.stop();
    newRun();
    return;
  }
  if (mode === 'cal') {
    if (cal.out) {
      mode = 'title';
      cal = null;
      return;
    }
    cal.tap({ timeStamp: stamp });
    cal.n++;
    buzz.pulse('tap');
    return;
  }
  if (game.state.phase === 'dead') return;
  const lag = stamp ? Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000)) : 0;
  jumped(game.tap(heard() - lag), true);
}

function demoStep(t) {
  const s = demo.state;
  if (s.phase === 'idle' || s.set >= 2 || s.phase === 'done') {
    demo.start(0, t + 1.2);
    demoDone = new Set();
    demoSet = 0;
  }
  for (const e of demo.advance(t)) onEvent(e, false);
  if (s.set !== demoSet) {
    demoSet = s.set;
    demoDone = new Set();
  }
  if (s.phase !== 'run') return;
  const k = Math.round(demo.phaseAt(t));
  if (k < 0 || demoDone.has(k) || t < demo.slotTime(k)) return;
  const bar = Math.floor(k / SLOTS);
  const slot = k % SLOTS;
  if (demo.duties(bar).includes(slot) || (bar >= s.offerBar && s.offers[0] === slot)) {
    demoDone.add(k);
    jumped(demo.tap(demo.slotTime(k)), false);
  }
}

function nextDue(t) {
  const s = game.state;
  const k = game.phaseAt(t);
  for (let q = Math.max(0, Math.floor(k)); q < k + SLOTS + 1; q++) {
    const bar = Math.floor(q / SLOTS);
    if (game.duties(bar).includes(q % SLOTS) || (bar >= s.offerBar && s.offers.includes(q % SLOTS))) if (q > k - 0.4) return q - k;
  }
  return 9;
}

function frame() {
  const now = sec();
  const dt = Math.min(0.05, now - lastFrame);
  lastFrame = now;
  stage.look(look, scene());
  const { W, H } = stage.v;
  const mid = W / 2;
  view.now = now;
  view.dt = dt;
  let t;
  if (mode === 'load' || mode === 'title' || mode === 'cal') {
    t = now;
    view.game = demo;
    demoStep(t);
  } else {
    t = heard();
    if (mode === 'play') {
      music.tick();
      for (const e of game.advance(t)) onEvent(e, true);
      if (restartAt && now >= restartAt) {
        stage.clearParts();
        begin(game.state.set, 4);
        t = heard();
      }
    } else music.tick();
  }
  view.t = t;
  const s = view.game.state;
  const d = slotDur(s.set);
  const k = view.game.phaseAt(t);
  if (s.phase === 'drop' || s.phase === 'done') {
    const loop = s.loops[s.set] || [];
    let a = -Infinity;
    for (let q = Math.floor(k); q > k - SLOTS; q--) if (loop.includes(((q % SLOTS) + SLOTS) % SLOTS)) {
      a = view.game.slotTime(q);
      break;
    }
    view.auto = a;
  } else view.auto = undefined;
  if (mode === 'play' && s.phase === 'run') {
    const bar = Math.floor(k / SLOTS);
    if (bar !== lastBar) {
      idleBars = s.grown === view.seen ? idleBars + 1 : 0;
      view.seen = s.grown;
      lastBar = bar;
    }
  }
  const beat = (((k / 2) % 1) + 1) % 1;
  view.kick = s.phase === 'dead' ? 0 : Math.pow(1 - beat, 3);
  view.party += ((s.phase === 'drop' ? 1 : 0) - view.party) * Math.min(1, dt * 7);
  view.mix = Math.min(1, view.mix + dt * 1.7);
  view.turn += dt * (0.05 + view.party * 0.9);
  view.shake = Math.max(0, view.shake - dt * 3.4);
  view.flash = Math.max(0, view.flash - dt * 3.2);
  stage.look(look, scene());
  stage.render(view);
  const { u, cx, cy, R, spin } = stage.v;

  for (const p of pops) {
    const q = (now - p.t) / 0.7;
    if (q > 1) continue;
    const size = p.size * Math.min(u, 1.4);
    const long = p.text.length > 3;
    const at = spin ? [cx - (long ? 0 : 52) * u, cy - R - (long ? 116 : 70 + q * 14) * u] : stage.spot(p.k, (p.h + q * 14) * u);
    const half = p.text.length * size * 0.42;
    stage.word(p.text, Math.max(half + 6, Math.min(W - half - 6, at[0])), at[1], size, p.color, { scale: Math.min(1, 0.5 + q * 5), alpha: Math.min(1, (1 - q) * 3) });
  }

  if (mode === 'load' || mode === 'title') {
    const big = Math.min(W * 0.24, H * 0.115);
    const y = Math.max(H * 0.16, 58 + big * 0.55);
    [...'한바퀴'].forEach((ch, i) => {
      const x = mid + [-1.18, 0.12, 1.12][i] * big;
      stage.word(ch, x, y + Math.sin(now * 2.6 + i) * big * 0.05, big, [PAPER, SUN, CORAL][i], { rot: [-0.09, 0.05, 0.1][i] });
    });
    stage.word('뛴 자리마다 가시가 노래해요', mid, Math.max(H * 0.25, y + big * 0.78), Math.min(W * 0.052, 21), PAPER);
    if (mode === 'title') {
      stage.word('탭해서 한 바퀴', mid, H * 0.865, Math.min(W * 0.08, 32), PAPER, { scale: 1 + view.kick * 0.05 });
      if (record >= 0) stage.word(`가장 적게 넘어진 기록 ${record}번`, mid, H * 0.925, Math.min(W * 0.045, 17), SUN);
      const L = layout();
      stage.icon('buzz', ...L.buzz, buzz.enabled);
      stage.icon('cal', ...L.cal, true);
    } else stage.word('토끼 깨우는 중', mid, H * 0.865, Math.min(W * 0.06, 24), PAPER, { alpha: 0.6 + 0.4 * Math.sin(now * 5) });
  }

  if (mode === 'play') {
    const w = Math.min(W * 0.05, 19);
    const side = look === 'c' ? W * 0.6 : mid;
    const top = Math.max(H * 0.17, 118);
    SETS.forEach((q, i) => {
      const x = mid + (i - 1.5) * W * 0.17;
      stage.word(q.name, x, 72, i === s.set ? w * 1.35 : w * 0.95, i === s.set ? SUN : PAPER, { alpha: i === s.set ? 1 : i < s.set ? 0.85 : 0.45 });
    });
    if (s.phase === 'dead') stage.word(reason, side, top, Math.min(W * 0.1, 40), PAPER, { rot: -0.04 });
    else if (banner && now - banner.t < banner.keep) {
      const q = now - banner.t;
      const z = Math.min(1, q * 6) * (1 + Math.max(0, 0.25 - q) * 1.4);
      stage.word(banner.text, side, top, Math.min(W * 0.19, H * 0.09, 76), banner.text === '활짝!' ? SUN : PAPER, { scale: z, rot: -0.05, alpha: Math.min(1, (banner.keep - q) * 4) });
    }
    if (s.phase === 'run' && (s.set === 0 || idleBars > 1)) {
      const due = nextDue(t);
      if (look === 'c') stage.hand(cx, cy + R * 0.52, due < 0.25);
      else stage.hand(mid, H * 0.83, due < 0.25);
      if (idleBars > 1) stage.word('꽃 아래에서 톡!', mid, H * 0.95, Math.min(W * 0.055, 21), PAPER);
    }
  }

  if (mode === 'result') {
    const q = now - resultAt;
    const st = game.state.stats;
    const row = LINES.find((l) => st.falls <= l[0]);
    const pct = st.jumps ? Math.round((st.perfect / st.jumps) * 100) : 0;
    const e = Math.min(1, q / 0.6);
    stage.word('한 바퀴 완주', mid, Math.max(H * 0.1, 78), Math.min(W * 0.115, 46), PAPER, { scale: Math.min(1, q * 4) });
    stage.word(row[2], mid, Math.max(H * 0.17, 116), Math.min(W * 0.075, 30), SUN, { alpha: e });
    stage.word(row[1], mid, Math.max(H * 0.222, 142), Math.min(W * 0.05, 19), PAPER, { alpha: e });
    const y = H * 0.8;
    const n = Math.min(W * 0.13, 50);
    stage.word(String(Math.round(st.falls * e)), W * 0.27, y, n, CORAL);
    stage.word('넘어진 횟수', W * 0.27, y + n * 0.85, n * 0.34, PAPER);
    stage.word(Math.round(pct * e) + '%', W * 0.73, y, n, SUN);
    stage.word('딱 맞춘 점프', W * 0.73, y + n * 0.85, n * 0.34, PAPER);
    game.state.loops.forEach((l, i) => stage.loopRing(l, mid + (i - 1.5) * W * 0.21, Math.max(H * 0.285, 172), W * 0.045, now, [PINK, SUN, CORAL, PAPER][i]));
    if (q > 0.8) stage.word('탭해서 다시 한 바퀴', mid, H * 0.945, Math.min(W * 0.065, 26), PAPER, { scale: 1 + 0.03 * Math.sin(now * 6) });
    stage.icon('buzz', ...layout().buzz, buzz.enabled);
  }

  if (mode === 'cal') {
    const b = cal.beatsAt;
    const h = audio.now();
    const i = b.findIndex((x) => x > h);
    const since = i === 0 ? 9 : h - (i < 0 ? b[b.length - 1] : b[i - 1]);
    if (!cal.out && cal.done) cal.out = cal.apply();
    stage.word(cal.out ? (cal.out.ok ? '맞췄어요' : '다시 해 볼까요') : '소리에 맞춰 톡톡', mid, H * 0.13, Math.min(W * 0.09, 36), PAPER);
    stage.word(cal.out ? (cal.out.ok ? `소리 늦음 ${Math.round(cal.out.offset * 1000)}ms 보정` : '소리가 들릴 때마다 탭하세요') : `${Math.min(cal.n, 12)} / 12`, mid, H * 0.2, Math.min(W * 0.055, 22), SUN, { scale: 1 + Math.max(0, 0.16 - since) });
    if (cal.out) stage.word('탭해서 돌아가기', mid, H * 0.9, Math.min(W * 0.06, 24), PAPER);
  }
  if (mode !== 'load') stage.tabs(layout().tabs, look);
  requestAnimationFrame(frame);
}

addEventListener('resize', () => stage.resize());
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  press(e.clientX, e.clientY, e.timeStamp);
});
for (const type of ['pointerup', 'touchend']) addEventListener(type, () => {
  if (audio.context && audio.context.state !== 'running') audio.unlock();
});
addEventListener('keydown', (e) => {
  if (e.repeat || !['Space', 'Enter', 'ArrowUp'].includes(e.code)) return;
  e.preventDefault();
  press(null, null, e.timeStamp);
});
addEventListener('contextmenu', (e) => e.preventDefault());

async function boot() {
  await document.fonts.load('40px Jua', '한바퀴').catch(() => {});
  stage.resize();
  requestAnimationFrame(frame);
  audio.attachUnlock(document, () => warm(audio));
  const bank = await bake();
  audio.prepare();
  music = createMusic(audio, bank);
  mode = 'title';
  globalThis.__oneLapProbe?.({ stage, look: () => look, game, audio, view, heard, press, mode: () => mode, startedAt: () => startedAt });
}
boot();

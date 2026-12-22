import { createAudio, createHaptics } from '../../shared-audio/js/index.js';
import { Match, TOTAL, DEFAULTS, KINDS } from './core.js';
import { Rival, LEVELS, plan } from './ai.js';
import { createStage } from './draw.js';
import { ART, loadArt, useArt } from './items.js';
import { createSound } from './sound.js';
import { SIDES } from './world.js';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);
stage.S.half = DEFAULTS.half;
const audio = createAudio({ theme: 'paper', musicDb: -7, sfxDb: -3, latencyKey: 'matchSky.latency' });
const sound = createSound(audio);
const buzz = createHaptics({ storageKey: 'matchSky.haptics' });
const query = new URLSearchParams(location.search);
const W = stage.S.W;
const ORDER = ['slow', 'calm', 'even', 'keen'];
const NAMES = ['졸린 이웃', '느긋한 이웃', '손 빠른 이웃', '번개 이웃'];
const COLORS = { mine: ['#ffd35a', '#fff3b8', '#ff8a4a'], theirs: ['#6ff0e6', '#e4fffb', '#4aa0ff'], dust: ['#fff3d8', '#e8c9a0', '#c99572'] };

const save = { level: 0, wins: 0, taught: false, thrown: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem('matchSky.save') || '{}')); } catch (e) {}
const store = () => { try { localStorage.setItem('matchSky.save', JSON.stringify(save)); } catch (e) {} };

let open = false;
let mode = 'title';
let match;
let bots;
let held = null;
let finger = { x: 0, y: 0 };
let last = performance.now();
let bank = 0;
let freeze = 0;
let endAt = 0;
let ghost = null;
let ghostAt = 0;
let tip = null;
let firstIncoming = true;
let alarmAt = [0, 0];
const cheer = [0, 0];
const clock = () => performance.now() / 1000;
let seed = Number(query.get('seed')) || Math.floor(Math.random() * 1e9);

function setup(kind) {
  match = new Match(seed++);
  stage.reset();
  held = null;
  ghost = null;
  freeze = 0;
  bank = 0;
  alarmAt = [0, 0];
  if (kind === 'title') bots = [new Rival(match, 0, LEVELS.even, seed), new Rival(match, 1, LEVELS.calm, seed + 9)];
  else {
    bots = [new Rival(match, 1, LEVELS[ORDER[save.level]], seed)];
    if (!save.taught) bots[0].wait = 7;
    if (query.get('auto')) bots.push(new Rival(match, 0, LEVELS[query.get('auto')] || LEVELS.even, seed + 77));
    ghostAt = clock() + (save.taught ? 6 : 0.7);
    firstIncoming = !save.taught;
  }
}

function play() {
  if (useArt()) stage.resize();
  mode = 'play';
  tip = null;
  setup('play');
  sound.start();
}

function react(e) {
  const quiet = mode === 'title';
  const pan = e.x === undefined ? 0 : (e.x - 3) / 5;
  const mine = e.side === 0;
  const tone = mine ? COLORS.mine : COLORS.theirs;
  if (e.type === 'move' && mine && !quiet) sound.slide();
  if (e.type === 'light' || e.type === 'grow') {
    if (!quiet) { e.type === 'light' ? sound.light(e.n, mine) : sound.grow(e.n, mine); if (mine) buzz.pulse(e.type === 'light' ? 14 : 10); }
    e.ids.forEach((id) => { const p = stage.spot(id); if (p) stage.burst(p.x, p.y, 4, tone, 90, 3); });
  }
  if (e.type === 'launch') {
    const x = stage.px(e.x);
    const y = stage.py(e.y);
    stage.ring(x, y, 40 + e.n * 8, tone[0]);
    stage.burst(x, y, 8 + e.n * 3, tone, 120 + e.n * 16);
    cheer[e.side] = clock() + 0.7;
    if (!quiet) {
      sound.launch(e.n, mine, pan);
      if (mine) {
        stage.shake(1.5 + e.n * 0.7);
        buzz.pulse(16 + Math.min(12, e.n) * 6);
        ghost = null;
        ghostAt = clock() + 5;
        if (e.w > e.n) stage.word(`두 배로 ${e.w}!`, Math.max(80, Math.min(W - 80, x)), y + 40, 28, '#ff9f73');
        else if (e.n >= 5) stage.word(e.n >= 8 ? `어마어마 ${e.n}` : `묵직해 ${e.n}`, Math.max(80, Math.min(W - 80, x)), y + 40, 22 + Math.min(12, e.n), '#ffe07a');
      } else if (firstIncoming) {
        firstIncoming = false;
        tip = { until: clock() + 4.5 };
      }
    }
  }
  if (e.type === 'clash' || e.type === 'join') {
    const x = stage.px(e.x);
    const y = stage.py(e.y);
    const hard = e.type === 'clash';
    stage.ring(x, y, 50 + e.n * 9, hard ? '#fff' : '#ffe9b0', 0.45);
    stage.burst(x, y, hard ? 26 : 10, [...COLORS.mine, ...COLORS.theirs], 230);
    if (!quiet) {
      sound.clash(hard ? e.n : e.n * 0.6 + 1, pan);
      if (hard) { stage.shake(4 + e.n * 0.6); freeze = 0.05 + Math.min(0.05, e.n * 0.004); buzz.pulse([18 + e.n * 2, 24, 26 + e.n * 3]); }
    }
  }
  if (e.type === 'turn' && !quiet) {
    sound.turn(e.dir < 0, pan);
    stage.word(e.dir < 0 ? '되받아쳤다!' : '밀린다!', Math.max(80, Math.min(W - 80, stage.px(e.x))), stage.py(e.y) - 54, 25, e.dir < 0 ? '#ffe07a' : '#a9fff6');
  }
  if (e.type === 'land') {
    const x = stage.px(e.x);
    const y = stage.py(e.y);
    e.placed.forEach((q, i) => stage.place(q.id, { fly: true, wait: i * 0.03 }));
    stage.burst(x, y, 6 + e.n * 2, COLORS.dust, 130);
    if (!quiet) {
      const kinds = e.placed.map((q) => match.find(e.side, q.id)).filter(Boolean).map((q) => q.it.k);
      sound.land(kinds, mine, pan);
      if (mine) { stage.shake(2 + e.n * 0.9); buzz.pulse(24 + Math.min(12, e.n) * 7); }
    }
  }
  if (e.type === 'squeeze' && !quiet) {
    sound.squeeze();
    sound.music.heat = e.raise;
    stage.shake(9);
    buzz.pulse([30, 40, 60]);
    stage.word(e.raise === 3 ? '하늘이 닫힌다' : '땅이 올라온다!', W / 2, stage.S.mid - 34, 27, '#fff', 1.6);
  }
  if (e.type === 'relief' && mine && !quiet) { sound.relief(); stage.word('살았다!', W / 2, stage.S.mid + stage.S.cell * 2.6, 30, '#ffe07a'); }
  if (e.type === 'over') {
    endAt = clock();
    if (quiet) return;
    mode = 'over';
    held = null;
    sound.stop();
    sound.finish(e.winner === 0);
    buzz.pulse(e.winner === 0 ? 'clear' : [90, 60, 140]);
    stage.shake(12);
    const y = stage.S.mid + (e.loser === 0 ? 1 : -1) * stage.S.cell * 3;
    for (let i = 0; i < 5; i++) stage.burst(40 + i * 78, y, 16, [...COLORS.mine, ...COLORS.theirs, '#fff'], 260, 5);
    Object.entries(match.thrown[0]).forEach(([k, n]) => { save.thrown[k] = (save.thrown[k] || 0) + n; });
    save.taught = true;
    match.level = save.level;
    if (e.winner === 0) { save.wins++; save.level = Math.min(3, save.level + 1); }
    store();
  }
}

function alarms() {
  for (const s of [0, 1]) {
    if (!match.spill[s] || mode !== 'play') { alarmAt[s] = 0; continue; }
    if (match.t < alarmAt[s]) continue;
    const left = match.o.grace - match.spill[s];
    sound.alarm(left, s === 0);
    if (s === 0) buzz.pulse([40, 50, 40]);
    alarmAt[s] = match.t + (left > 3 ? 0.8 : 0.42);
  }
  sound.music.danger = match.spill[0] > 0;
}

function drag() {
  if (!held || mode !== 'play') return;
  const to = stage.cellAt(finger.x, finger.y, match.raise);
  for (let i = 0; i < 12; i++) {
    const at = match.find(0, held);
    if (!at || at.it.locked) { held = null; return; }
    const dc = Math.sign(to.c - at.c);
    const dr = Math.sign(to.r - at.r);
    if (!dc && !dr) return;
    const first = Math.abs(to.c - at.c) >= Math.abs(to.r - at.r);
    const tries = first ? [[dc, 0], [0, dr]] : [[0, dr], [dc, 0]];
    if (!tries.some(([c, r]) => (c || r) && match.move(0, held, c, r))) return;
    ghost = null;
    ghostAt = clock() + 5;
  }
}

function press(e) {
  e.preventDefault();
  if (!open) return;
  finger = stage.toStage(e);
  if (mode === 'title') { play(); return; }
  if (mode === 'over') { if (clock() - endAt > 0.9) play(); return; }
  const at = stage.cellAt(finger.x, finger.y, match.raise);
  const col = match.sides[0][at.c];
  if (!col.length || at.r > col.length + 1 || at.r < -1) return;
  const it = col[Math.max(0, Math.min(col.length - 1, at.r))];
  if (it.locked) return;
  sound.pick();
  if (match.tap(0, it.id)) return;
  held = it.id;
  if (canvas.setPointerCapture) try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
}

const wake = () => { if (audio.state !== 'running') audio.unlock(); };
['pointerup', 'touchend', 'mousedown', 'keydown'].forEach((n) => document.addEventListener(n, wake, true));
canvas.addEventListener('pointerdown', press);
canvas.addEventListener('pointermove', (e) => {
  if (!held) return;
  const steps = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  (steps.length ? steps : [e]).forEach((q) => { finger = stage.toStage(q); drag(); });
});
['pointerup', 'pointercancel'].forEach((n) => addEventListener(n, () => { held = null; }));
addEventListener('resize', () => { stage.resize(); });
addEventListener('contextmenu', (e) => e.preventDefault());

function hints(now) {
  if (mode !== 'play') return;
  if (!ghost && !held && now > ghostAt && !match.over) {
    const p = plan(match, 0, { reach: 4, guard: 0 }, () => 0);
    if (p && p.hit) { const at = match.find(0, p.id); ghost = { ...p, from: { c: at.c, r: at.r }, t0: now }; } else ghostAt = now + 0.5;
  }
  if (ghost) {
    const at = match.find(0, ghost.id);
    if (!at || at.it.locked || at.c !== ghost.from.c || at.r !== ghost.from.r || held) { ghost = null; ghostAt = now + (save.taught ? 5 : 1.2); return; }
    const len = Math.max(1, ghost.path.length);
    const u = ((now - ghost.t0) % (1.1 + len * 0.22)) / (0.22 * len);
    let c = at.c;
    let r = at.r;
    const go = Math.max(0, Math.min(len, (u - 0.8) * len));
    ghost.path.forEach(([dc, dr], i) => { const f = Math.max(0, Math.min(1, go - i)); c += dc * f; r += dr * f; });
    const p = stage.home(0, c, r);
    stage.hand(p.x, p.y, u > 0.5);
    if (!save.taught) stage.banner([{ str: '셋을 붙여 던져!', y: 0, size: 30, color: '#fff' }], stage.S.mid + stage.S.cell * 1.2);
  } else if (tip && now < tip.until) {
    stage.banner([{ str: '날아오는 짐에 맞던져!', y: 0, size: 27, color: '#a9fff6' }], stage.S.mid + stage.S.cell * 1.5);
  }
}

function overlay(now) {
  const { mid } = stage.S;
  if (mode === 'title') {
    stage.veil(0.72, mid, 130);
    const bob = Math.sin(now * 2) * 3;
    stage.banner([
      { str: '맞하늘', y: -34 + bob, size: 74, color: '#fff3c4' },
      { str: '셋을 붙여 상대 마을로 던져라', y: 26, size: 21, color: '#fff', line: null },
    ], mid);
    stage.banner([{ str: '눌러서 시작', y: 66, size: 25, color: '#ffd35a' }], mid, 0.6 + 0.4 * Math.sin(now * 4));
  }
  if (mode === 'over') {
    const u = Math.min(1, (now - endAt) / 0.35);
    const won = match.over.winner === 0;
    stage.veil(0.78 * u, mid, 140);
    stage.banner([
      { str: won ? '이겼다!' : '우리 마을이 넘쳤다', y: -40, size: (won ? 66 : 38) * (1.4 - 0.4 * u), color: won ? '#ffe07a' : '#a9fff6' },
      { str: `나 ${match.over.n[0]}  ·  상대 ${match.over.n[1]}`, y: 14, size: 25, color: '#fff', line: null },
    ], mid, u);
    if (now - endAt > 0.9) stage.banner([{ str: won ? `다음은 ${NAMES[save.level]}` : '눌러서 다시', y: 60, size: 24, color: '#ffd35a' }], mid, 0.65 + 0.35 * Math.sin(now * 4));
  }
}

function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  const now = clock();
  if (freeze > 0) freeze -= dt;
  else if (!match.over) {
    bank += dt;
    while (bank >= 1 / 60) {
      bank -= 1 / 60;
      bots.forEach((b) => b.step(1 / 60));
      match.step(1 / 60);
    }
  }
  match.drain().forEach(react);
  alarms();
  if (mode === 'title' && match.over && now - endAt > 2) setup('title');
  if (mode === 'play') sound.pump();
  stage.render({ match, dt, now, held, finger, ghost, cheer, sun: mode === 'title' ? null : 1 });
  hints(now);
  overlay(now);
  requestAnimationFrame(frame);
}

setInterval(() => { if (mode === 'play') sound.pump(); }, 60);
Promise.all([loadArt('assets/items', KINDS), document.fonts.load('30px Jua').catch(() => {})]).then(() => {
  stage.resize();
  setup('title');
  canvas.style.visibility = 'visible';
  open = true;
  if (window.__matchSkyProbe) window.__matchSkyProbe({ get match() { return match; }, get mode() { return mode; }, stage, audio, sound, plan, save, TOTAL, SIDES, ART });
  requestAnimationFrame((t) => { last = t; frame(t); });
});

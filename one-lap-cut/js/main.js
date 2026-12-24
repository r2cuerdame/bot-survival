import { createAudio, createHaptics, createCalibration, tap as tick, hit, miss, clear, warm } from '../../shared-audio/js/index.js';
import { createGame, SLOT, AIR } from './core.js';
import { bake, createMusic } from './music.js';
import { createStage, PAPER, CORAL, SUN, INK, SOIL, OFF } from './draw.js';
import { createDraft, RULES } from './record/course.js';
import { createStage as createSlant } from './record/stage.js';
import { createCut } from './record/cut.js';
import { createShelf } from './record/shelf.js';
import { createListen } from './record/listen.js';
import { badge } from './record/badge.js';
import { titleOf } from './record/cover/cover.js';
import { openRecord, hideRecord } from './record/cover/main.js';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);
const slant = createSlant(canvas);
const ctx = canvas.getContext('2d');
const audio = createAudio({ theme: 'paper', musicDb: -3, sfxDb: -4, uiDb: -10, latencyKey: 'oneLapCut.latency' });
const buzz = createHaptics({ storageKey: 'oneLapCut.haptics' });
const game = createGame();
const demo = createGame();
const sec = () => performance.now() / 1000;
const DEMO = [[2, 5], [1, 4, 6], [3, 6, 9, 12]];
const HOP = 4;

let mode = 'load';
let music = null;
let offset = null;
let demoAt = 0;
let demoDone = new Set();
let restartAt = 0;
let resultAt = 0;
let startedAt = 0;
let taught = 0;
let cal = null;
let pops = [];
let banner = null;
let reason = '';
let lastFrame = sec();
const saved = Number(localStorage.getItem('oneLapCut.best') ?? 0);
let record = Number.isFinite(saved) ? saved : 0;
const shelf = createShelf();
let draft = null;
let course = null;
let zones = [];
let back = 'title';
let listener = null;
let cutter = null;

const view = { game: demo, t: 0, now: 0, dt: 0, sky: 0, prev: 0, mix: 1, turn: 0, party: 0, kick: 0, shake: 0, flash: 0, hurt: -1, smile: 0, auto: undefined };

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

function pop(text, color, size = 21) {
  pops = pops.filter((p) => p.long !== text.length > 3);
  pops.push({ text, color, size, long: text.length > 3, t: sec() });
}

function say(text, keep = 1.5, color = SUN) {
  banner = { text, t: sec(), keep, color };
}

function showRecord(own, from = mode) {
  back = from;
  mode = 'record';
  music.stop(0.2);
  canvas.hidden = true;
  openRecord(own ? shelf.desk : shelf.shelf, !own, {
    replacing: own && !!shelf.shelf,
    draft: (cover) => shelf.words(cover),
    register: (cover) => shelf.register(cover),
    listen() {
      hideRecord();
      canvas.hidden = false;
      listener.start(shelf.shelf, sec());
      mode = 'listen';
    },
    close() {
      hideRecord();
      canvas.hidden = false;
      mode = back;
    },
  });
}

function unlisten() {
  listener.stop();
  showRecord(false, back);
}

function readyCut(next, from = mode) {
  back = from;
  course = next;
  music.stop(0.2);
  cutter.load(course);
  mode = 'ready';
}

function runCut() {
  cutter.begin(sec());
  mode = 'cut';
}

function leaveCut() {
  if (mode === 'cut') cutter.stop();
  mode = back;
}

function begin(lead, first) {
  const t0 = audio.now() + 0.12 + lead * SLOT;
  view.game = game;
  view.hurt = -1;
  view.auto = undefined;
  view.party = 0;
  reason = '';
  if (first) game.start(t0);
  else game.retry(t0);
  music.start(game, t0, lead);
  mode = 'play';
  restartAt = 0;
}

function newRun() {
  startedAt = sec();
  taught = 0;
  banner = null;
  stage.clearParts();
  pops = [];
  sky(0);
  begin(8, true);
  draft = createDraft();
  course = null;
}

const skyFor = (bars) => ({ 1: 0, 2: 1, 4: 2 })[bars];

function onEvent(e, loud) {
  if (loud) draft.see(e);
  if (e.type === 'clear') {
    stage.sink(e.slot, sec());
    stage.burst(e.slot + OFF, 4, loud ? 14 : 8, SOIL, 0.7, 3);
    if (loud) {
      taught++;
      if (taught === 1) pop('땅이 됐다!', PAPER, 20);
    }
    return;
  }
  if (e.type === 'drop') {
    const slots = e.heaps;
    stage.bloomAll(slots, sec(), e.next - e.t - 0.4);
    for (const s of slots) stage.burst(s + OFF, 14, loud ? 14 : 7, undefined, 1.3);
    view.party = 1;
    sky(e.final ? 3 : skyFor(e.bars));
    if (loud) {
      view.flash = e.bars !== e.from || e.final ? 1 : 0.2 + 0.06 * Math.min(8, e.n);
      say(e.final ? '다 자랐다!' : e.bars !== e.from ? '행성이 커졌다!' : e.n >= 5 ? '우르르!' : e.n >= 3 ? '쿵!' : '톡!', 1.7);
      buzz.pulse('clear');
    }
    return;
  }
  if (e.type === 'dead') {
    const s = view.game.state;
    const due = e.t - AIR / 2;
    const close = s.taps.map((t) => t - due).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    reason = e.full ? '가시밭이 됐어' : close === undefined || Math.abs(close) > SLOT * 0.9 ? '여긴 뛰어야 해' : close < 0 ? '조금 빨랐어' : '조금 늦었어';
    view.hurt = e.slot;
    if (loud) pops = [];
    view.shake = 1;
    stage.burst(e.slot + OFF, 12, 12, [CORAL, PAPER, INK], 1.1);
    for (const s2 of e.lost) stage.burst(s2 + OFF, 2, 12, SOIL, 0.9, 2.6);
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
    view.took = resultAt - startedAt;
    sky(4);
    course = shelf.sketch({ rules: RULES, rounds: draft.rounds() });
    if (!record || view.took < record) {
      record = view.took;
      try {
        localStorage.setItem('oneLapCut.best', String(record));
      } catch (err) {}
    }
  }
}

function jumped(r, loud) {
  if (!r) return;
  const g = view.game;
  const here = g.state.s0 + g.phaseAt(r.t);
  stage.burst(here, 0, 5, [PAPER, '#58bd7e'], 0.45, 2.4);
  if (!loud) return;
  if (r.kind === 'free') {
    if (g.state.phase === 'drop') {
      music.lead(r.slot, audio.now());
      stage.burst(here + 0.3, 40, 12, undefined, 1.1);
    } else tick(audio, { strong: true });
    buzz.pulse('tap');
    return;
  }
  if (r.kind === 'plant') {
    tick(audio, { strong: true });
    music.sing(r.slot, audio.now(), 0.85);
    buzz.pulse('hit');
    if (r.crowd === 6) pop('땅이 버거워해!', CORAL, 19);
    if (r.crowd === 7) pop('한 칸 더면 가시밭!', CORAL, 19);
    return;
  }
  if (r.kind === 'clear') {
    hit(audio, { grade: r.grade, step: Math.min(12, g.state.cleared) });
    music.heap(r.slot, audio.now(), g.layer(r.slot) + 1);
    buzz.pulse(r.grade === 'perfect' ? 'perfect' : 'hit');
    view.smile = sec() + 0.35;
    if (r.grade === 'perfect') pop('딱!', PAPER, 21);
    return;
  }
  tick(audio);
  buzz.pulse('tap');
}

const layout = () => ({ buzz: [stage.v.W - 34, 36], cal: [34, 36] });
const scene = () => (mode === 'play' || mode === 'result' ? mode : 'title');
const inside = (x, y, p) => Math.hypot(x - p[0], y - p[1]) < 28;

function press(x, y, stamp) {
  if (mode === 'load' || mode === 'record') return;
  if (audio.context && audio.context.state !== 'running') audio.unlock();
  const zone = x !== null && zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
  if (zone) {
    tick(audio, { ui: true, strong: true });
    buzz.pulse('tap');
    zone.go();
    return;
  }
  if (mode === 'listen') return;
  if (mode === 'ready') {
    tick(audio, { ui: true, strong: true });
    buzz.pulse('tap');
    runCut();
    return;
  }
  if (mode === 'cut') {
    if (cutter.phase === 'dead') {
      if (cutter.since(sec()) > 0.6) runCut();
      return;
    }
    if (cutter.phase !== 'run') return;
    cutter.tap(heard() - (stamp ? Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000)) : 0), sec());
    return;
  }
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
    if (sec() - resultAt < 1.2) return;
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
  const at = heard() - lag;
  jumped(game.tap(at), true);
}

function demoStep(t) {
  const s = demo.state;
  if (s.phase === 'idle' || s.phase === 'dead' || s.phase === 'done' || (s.rounds.length >= DEMO.length && s.phase === 'run')) {
    demo.start(t + 1.2);
    sky(0);
  }
  for (const e of demo.advance(t)) onEvent(e, false);
  if (s.t0 !== demoAt) {
    demoAt = s.t0;
    demoDone = new Set();
  }
  if (s.phase !== 'run' || s.plan) return;
  const k = Math.round(demo.phaseAt(t));
  if (k < 0 || demoDone.has(k) || t < demo.slotTime(k)) return;
  const plan = DEMO[s.rounds.length] || [];
  if (demo.duty(k) || (k < demo.slots() && plan.includes(k))) {
    demoDone.add(k);
    jumped(demo.tap(demo.slotTime(k)), false);
  }
}

function due(t) {
  const k = game.phaseAt(t);
  for (let q = Math.ceil(k - 0.4); q < k + game.slots(); q++) if (q >= 0 && game.duty(q)) return q - k;
  return 99;
}

function coach(t, mid, W, H) {
  const s = game.state;
  const y = s.bars > 1 ? Math.max(H * 0.125, 78) : H * 0.93;
  const size = Math.min(W * 0.058, 23);
  const text = (x) => stage.word(x, mid, y, size, PAPER);
  if (s.rounds.length > 2 || s.phase !== 'run') return;
  const k = game.phaseAt(t);
  if (s.plan) return;
  if (!s.spikes.size) {
    if (k > -3) stage.hand(mid, H * 0.82, ((k % 4) + 4) % 4 < 0.6);
    text(s.rounds.length === 0 ? '아무 때나 톡! 가시가 돋아' : '많이 심고 다 넘으면 더 크게 자라');
    return;
  }
  const next = due(t);
  if (s.rounds.length === 0 && next < 3) {
    stage.hand(mid, H * 0.82, next < 0.25);
    text('내 가시다! 다시 톡!');
  } else text(s.rounds.length === 0 ? '한 바퀴 뒤에 돌아와' : '더 심을까, 다 넘을까?');
}

function titleRecords(mid, now) {
  const next = shelf.desk ? ['표지 만들기', CORAL, () => showRecord(true)] : shelf.draft ? ['레코드 만들기', CORAL, () => readyCut(shelf.draft)] : null;
  const both = shelf.shelf && next;
  const size = 15;
  if (shelf.shelf) zones.push({ ...badge(ctx, stage, '도감', mid - (both ? 54 : 0), 36, size, '#774069', shelf.shelf, now * 0.7), go: () => showRecord(false) });
  if (next) zones.push({ ...badge(ctx, stage, next[0], mid + (both ? 41 : 0), 36, size, next[1]), go: next[2] });
}

function resultRecord(mid, W, H, now) {
  if (!course) return;
  const y = (H * 1.745 + Math.min(W * 0.115, 46) * 0.85) / 2;
  const size = Math.min(W * 0.05, 20, H * 0.0235);
  const next = shelf.desk ? ['이름과 표지', shelf.desk, () => showRecord(true)] : course.proven ? ['도감 보기', shelf.shelf, () => showRecord(false)] : ['레코드 만들기', course, () => readyCut(course)];
  zones.push({ ...badge(ctx, stage, next[0], mid, y, size, CORAL, next[1], next[1].proven ? now * 0.7 : 0), go: next[2] });
}

function bar(share, W, y) {
  const w = Math.min(W - 150, 260);
  const x = (W - w) / 2;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 7, w + 6, 14, 7);
  ctx.fill();
  ctx.fillStyle = SUN;
  ctx.beginPath();
  ctx.roundRect(x, y - 4, Math.max(8, w * share), 8, 4);
  ctx.fill();
}

const leave = (go) => {
  slant.icon('back', 34, 36, true);
  zones.push({ x: 6, y: 8, w: 56, h: 56, go });
};

function readyFrame(W, H, now) {
  cutter.preview(now);
  const mid = W / 2;
  const s = Math.min(W * 0.055, 22, H * 0.034);
  slant.word('레코드 만들기', mid, Math.max(H * 0.16, 92), Math.min(W * 0.12, 48), SUN);
  slant.word('방금 만든 코스를 처음부터 끝까지', mid, H * 0.255, s, PAPER);
  slant.word('한 번에 넘으면 레코드가 돼요', mid, H * 0.255 + s * 1.45, s, PAPER);
  slant.word(`${clock(course.length)}, 가시 ${course.notes}개`, mid, H * 0.79, s, SUN);
  slant.word('빈 땅에서 뛰어도 실패예요', mid, H * 0.79 + s * 1.45, s * 0.9, PAPER);
  slant.word('탭해서 시작', mid, H * 0.89, Math.min(W * 0.075, 30), PAPER, { scale: 1 + 0.03 * Math.sin(now * 6) });
  leave(leaveCut);
}

function cutFrame(W, H, now) {
  const { k, rest } = cutter.frame(now);
  const mid = W / 2;
  const top = Math.max(H * 0.155, 92);
  const big = Math.min(W * 0.1, 40);
  const small = Math.min(W * 0.055, 22);
  bar(cutter.share, W, 36);
  leave(leaveCut);
  if (cutter.phase === 'dead') {
    slant.word(cutter.why, mid, top, big, PAPER, { rot: -0.04 });
    slant.word(`${Math.floor(cutter.share * 100)}%에서 끝! 레코드가 안 됐어요`, mid, top + big * 1.15, small * 0.92, SUN);
    if (cutter.since(now) > 0.6) slant.word('탭해서 처음부터', mid, H * 0.9, Math.min(W * 0.075, 30), PAPER, { scale: 1 + 0.03 * Math.sin(now * 6) });
    return;
  }
  if (cutter.phase === 'done') {
    const raw = cutter.collect();
    if (raw) course = shelf.certify(raw);
    slant.word('레코드 완성!', mid, top, Math.min(W * 0.14, 56), SUN, { rot: -0.04, scale: Math.min(1, cutter.since(now) * 4) });
    if (!course?.proven) return;
    slant.word('한 번에 끝까지 넘었어요', mid, top + big * 1.35, small, PAPER);
    if (cutter.since(now) > 0.8) zones.push({ ...badge(ctx, slant, '이름과 표지', mid, H * 0.88, Math.min(W * 0.065, 26), CORAL, course, now * 0.7), go: () => { cutter.stop(); showRecord(true, 'title'); } });
    return;
  }
  if (k < 0) {
    slant.word(k < -4 ? '한 번에 끝까지!' : String(Math.ceil(-k)), mid, top, big * (k < -4 ? 1 : 1.5), SUN);
    slant.word('가시에서만 톡!', mid, H * 0.93, small, PAPER);
  } else if (rest) slant.word('숨 고르기', mid, top, big, SUN);
}

function listenFrame(W, H, now) {
  const { share, over } = listener.frame(now);
  bar(share, W, 36);
  slant.word(titleOf(shelf.shelf.cover), W / 2, Math.max(H * 0.155, 92), Math.min(W * 0.1, 40), SUN);
  slant.word('다시 듣기', W / 2, Math.max(H * 0.155, 92) + Math.min(W * 0.1, 40) * 1.1, Math.min(W * 0.05, 20), PAPER);
  zones.push({ ...slant.pill('그만 듣기', W / 2, H * 0.91, Math.min(W * 0.055, 22), '#774069'), go: unlisten });
  leave(unlisten);
  if (over) unlisten();
}

const clock = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;

function frame() {
  const now = sec();
  const dt = Math.min(0.05, now - lastFrame);
  lastFrame = now;
  zones = [];
  const { W, H } = stage.v;
  if (['record', 'ready', 'cut', 'listen'].includes(mode)) {
    if (mode === 'ready') readyFrame(W, H, now);
    else if (mode === 'cut') cutFrame(W, H, now);
    else if (mode === 'listen') listenFrame(W, H, now);
    requestAnimationFrame(frame);
    return;
  }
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
    music.tick();
    if (mode === 'play') {
      for (const e of game.advance(t)) onEvent(e, true);
      if (restartAt && now >= restartAt) {
        begin(4, false);
        t = heard();
      }
    }
  }
  view.t = t;
  const s = view.game.state;
  const k = view.game.phaseAt(t);
  view.auto = undefined;
  if (s.phase === 'drop' || s.phase === 'done') view.auto = view.game.slotTime(Math.floor(k / HOP) * HOP);
  const beat = (((k / 2) % 1) + 1) % 1;
  view.kick = s.phase === 'dead' ? 0 : Math.pow(1 - beat, 3);
  view.party += ((s.phase === 'drop' ? 1 : 0) - view.party) * Math.min(1, dt * 7);
  view.mix = Math.min(1, view.mix + dt * 1.7);
  view.turn += dt * (0.05 + view.party * 0.9);
  view.shake = Math.max(0, view.shake - dt * 3.4);
  view.flash = Math.max(0, view.flash - dt * 3.2);
  stage.look(scene());
  stage.render(view);
  const { u, cx, cy, R } = stage.v;

  for (const p of pops) {
    const q = (now - p.t) / (p.long ? 1.1 : 0.7);
    if (q > 1) continue;
    const size = p.size * Math.min(u, 1.4);
    const half = p.text.length * size * 0.42;
    const x = cx - (p.long ? 0 : 50) * u;
    stage.word(p.text, Math.max(half + 6, Math.min(W - half - 6, x)), cy - R - stage.ground(stage.v.pos) - (p.long ? 118 : 72 + q * 14) * u, size, p.color, { scale: Math.min(1, 0.5 + q * 5), alpha: Math.min(1, (1 - q) * 3) });
  }

  if (mode === 'load' || mode === 'title') {
    const big = Math.min(W * 0.24, H * 0.115);
    const y = Math.max(H * 0.16, 58 + big * 0.55);
    [...'한바퀴'].forEach((ch, i) => {
      stage.word(ch, mid + [-1.18, 0.12, 1.12][i] * big, y + Math.sin(now * 2.6 + i) * big * 0.05, big, [PAPER, SUN, CORAL][i], { rot: [-0.09, 0.05, 0.1][i] });
    });
    stage.word('넘은 가시가 내 땅이 돼요', mid, Math.max(H * 0.25, y + big * 0.78), Math.min(W * 0.052, 21), PAPER);
    if (mode === 'title') {
      stage.word('탭해서 행성 키우기', mid, H * 0.875, Math.min(W * 0.075, 30), PAPER, { scale: 1 + view.kick * 0.05 });
      if (record) stage.word(`가장 빠른 기록 ${clock(record)}`, mid, H * 0.93, Math.min(W * 0.045, 17), SUN);
      const L = layout();
      stage.icon('buzz', ...L.buzz, buzz.enabled);
      stage.icon('cal', ...L.cal, true);
      titleRecords(mid, now);
    } else stage.word('토끼 깨우는 중', mid, H * 0.875, Math.min(W * 0.06, 24), PAPER, { alpha: 0.6 + 0.4 * Math.sin(now * 5) });
  }

  if (mode === 'play') {
    const top = Math.max(H * 0.155, 84);
    if (s.phase === 'run') stage.tally(s.spikes.size, s.cleared, 40);
    if (s.phase === 'dead') stage.word(reason, mid, top, Math.min(W * 0.1, 40), PAPER, { rot: -0.04 });
    else if (banner && now - banner.t < banner.keep) {
      const q = now - banner.t;
      const z = Math.min(1, q * 6) * (1 + Math.max(0, 0.25 - q) * 1.4);
      stage.word(banner.text, mid, top, Math.min((W * 0.92) / Math.max(4, banner.text.length), H * 0.09, 76), banner.color, { scale: z, rot: -0.05, alpha: Math.min(1, (banner.keep - q) * 4) });
    }
    coach(t, mid, W, H);
  }

  if (mode === 'result') {
    const q = now - resultAt;
    const st = s.stats;
    const e = Math.min(1, q / 0.6);
    stage.word('내 행성', mid, Math.max(H * 0.11, 78), Math.min(W * 0.15, 60), PAPER, { scale: Math.min(1, q * 4) });
    stage.word('울퉁불퉁한 만큼 네가 뛴 자리', mid, Math.max(H * 0.195, 124), Math.min(W * 0.052, 21), SUN, { alpha: e });
    const y = H * 0.8;
    const n = Math.min(W * 0.115, 46);
    [[clock(view.took * e), '걸린 시간', PAPER], [String(Math.round(st.best * e)), '한 번에 정리', SUN], [String(Math.round(st.falls * e)), '무너진 횟수', CORAL]].forEach(([big, small, color], i) => {
      const x = mid + (i - 1) * Math.min(W * 0.31, 150);
      stage.word(big, x, y, n, color);
      stage.word(small, x, y + n * 0.85, n * 0.36, PAPER);
    });
    if (q > 1.2) resultRecord(mid, W, H, now);
    if (q > 1.2) stage.word('탭해서 새 행성', mid, H * 0.945, Math.min(W * 0.065, 26), PAPER, { scale: 1 + 0.03 * Math.sin(now * 6) });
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
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  stage.resize();
  slant.resize();
});
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  press(e.clientX, e.clientY, e.timeStamp);
});
for (const type of ['pointerup', 'touchend']) addEventListener(type, () => {
  if (audio.context && audio.context.state !== 'running') audio.unlock();
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (mode === 'listen') unlisten();
    else if (mode === 'ready' || mode === 'cut') leaveCut();
    return;
  }
  if (mode === 'record' || e.repeat || !['Space', 'Enter', 'ArrowUp'].includes(e.code)) return;
  e.preventDefault();
  press(null, null, e.timeStamp);
});
addEventListener('contextmenu', (e) => e.preventDefault());

async function boot() {
  await Promise.all([document.fonts.load('40px Jua', '한바퀴'), document.fonts.load('40px Jua', '레코드도감'), document.fonts.load('40px Jua', '끝방')]).catch(() => {});
  stage.resize();
  slant.resize();
  requestAnimationFrame(frame);
  audio.attachUnlock(document, () => warm(audio));
  const bank = await bake();
  audio.prepare();
  music = createMusic(audio, bank);
  listener = createListen({ stage: slant, audio, music, heard });
  cutter = createCut({ stage: slant, audio, music, heard, buzz });
  mode = 'title';
  globalThis.__oneLapCutProbe?.({ stage, game, audio, music, view, heard, press, bank, mode: () => mode, zones: () => zones, shelf, listener, cutter, slant });
}
boot();

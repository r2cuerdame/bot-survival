import { createAudio, createHaptics, createCalibration, tap as tick, hit, miss, clear, warm } from '../../shared-audio/js/index.js';
import { createGame, SLOT, AIR, REACH, RINGS } from './core.js';
import { bake, createMusic } from './music.js';
import { createStage, PAPER, CORAL, SUN, INK, SOIL, OFF } from './draw.js';
import { createDraft, DUO_RULES, RULES } from './record/course.js';
import { createStage as createSlant } from './record/stage.js';
import { createCut, LAND_TIME, WHY } from './record/cut.js';
import { CHARGE_AIR, CHARGE_LEAD, duo, MIN_HOLD } from './record/mixed.js';
import { createShelf } from './record/shelf.js';
import { createListen } from './record/listen.js';
import { badge } from './record/badge.js';
import { titleOf } from './record/cover/cover.js';
import { openRecord, hideRecord } from './record/cover/main.js';

const canvas = document.getElementById('stage');
const mixedStart = document.getElementById('mixed-start');
const mixedCue = document.getElementById('mixed-cue');
const mixedKind = document.getElementById('mixed-kind');
const mixedAction = document.getElementById('mixed-action');
const stage = createStage(canvas);
const slant = createSlant(canvas);
const ctx = canvas.getContext('2d');
const audio = createAudio({ theme: 'paper', musicDb: -3, sfxDb: -4, uiDb: -10, latencyKey: 'oneLapCut.latency' });
const buzz = createHaptics({ storageKey: 'oneLapCut.haptics' });
const plain = createGame();
const pair = createGame(duo);
let game = plain;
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
let landing = null;
let cutInput = null;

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

function startCut(next, handoff = null) {
  course = next;
  if (!course) return;
  back = 'title';
  landing = handoff;
  music.stop(handoff ? 0.16 : 0.08);
  cutter.load(course);
  runCut(handoff ? LAND_TIME : undefined);
}

function runCut(lead) {
  cutInput = null;
  cutter.begin(sec(), lead);
  mode = 'cut';
}

function leaveCut() {
  cutInput = null;
  cutter.stop();
  landing = null;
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

function newRun(next = plain) {
  game = next;
  cutInput = null;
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
    stage.sink(e.slot, sec(), e.charge);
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
    reason = WHY[e.why] ? WHY[e.why] : e.full ? '가시밭이 됐어' : close === undefined || Math.abs(close) > SLOT * 0.9 ? '여긴 뛰어야 해' : close < 0 ? '조금 빨랐어' : '조금 늦었어';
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
    const took = sec() - startedAt;
    const mixed = game === pair;
    course = shelf.sketch({ rules: mixed ? DUO_RULES : RULES, rounds: draft.rounds(mixed) });
    if (mixed) return;
    if (!record || took < record) {
      record = took;
      try {
        localStorage.setItem('oneLapCut.best', String(record));
      } catch (err) {}
    }
  }
}

function jumped(r, loud) {
  if (!r || r.kind === 'hold') return;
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
    stage.plant(g.state.spikes.get(r.slot), sec());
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
const scene = () => (mode === 'play' ? mode : 'title');
const inside = (x, y, p) => Math.hypot(x - p[0], y - p[1]) < 28;

const inputAt = (stamp) => heard() - (stamp ? Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000)) : 0);

function press(x, y, stamp, input = null) {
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
  if (mode === 'cut') {
    if (cutter.phase === 'dead') {
      if (cutter.since(sec()) > 0.6) runCut();
      return;
    }
    if (cutter.phase !== 'run') return;
    if (cutter.mixed) {
      if (cutInput !== null) return;
      cutInput = input;
    }
    cutter.tap(inputAt(stamp), sec());
    return;
  }
  const L = layout();
  if (x !== null && mode === 'title' && inside(x, y, L.buzz)) {
    buzz.toggle();
    buzz.pulse('hit');
    tick(audio, { ui: true });
    return;
  }
  if (x !== null && mode === 'title' && inside(x, y, L.cal)) {
    cal = createCalibration(audio, { bpm: 100, beats: 12 });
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
  if (mode === 'cal') {
    if (cal.out) {
      mode = 'title';
      cal = null;
      return;
    }
    if (!cal.beatsAt) return;
    cal.tap({ timeStamp: stamp });
    cal.n++;
    buzz.pulse('tap');
    return;
  }
  if (game.state.phase === 'dead') return;
  const lag = stamp ? Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000)) : 0;
  const at = heard() - lag;
  if (game === pair) {
    if (cutInput !== null) return;
    cutInput = input;
  }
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
    if (k > (game === pair ? -0.5 : -3)) stage.hand(mid, H * 0.82, ((k % 4) + 4) % 4 < 0.6);
    text(game === pair && k <= -0.5 ? '준비!' : s.rounds.length === 0 ? '아무 때나 톡! 가시가 돋아' : '많이 심고 다 넘으면 더 크게 자라');
    return;
  }
  const next = due(t);
  if (s.rounds.length === 0 && next < 3) {
    stage.hand(mid, H * 0.82, next < 0.25);
    text('내 가시다! 다시 톡!');
  } else text(s.rounds.length === 0 ? '한 바퀴 뒤에 돌아와' : '더 심을까, 다 넘을까?');
}

function pairCue(t) {
  const s = game.state;
  const next = game.upcoming(t);
  const age = t - (s.taps?.at(-1) ?? -Infinity);
  const launched = s.air === CHARGE_AIR && age >= 0 && age < CHARGE_AIR;
  if (s.phase !== 'run' || (!next && !launched)) return null;
  if (!launched && next.wait > 6 * SLOT) return null;
  return { charge: launched || next.charge, wait: next?.wait ?? 0, held: s.heldAt === null ? null : t - s.heldAt, launched, lead: CHARGE_LEAD };
}

function pairCoach(t, mid, W, H) {
  const s = game.state;
  const text = (x) => stage.word(x, mid, H * 0.93, Math.min(W * 0.058, 23), PAPER);
  if (s.phase === 'drop') {
    if (!s.plan.final && s.plan.next - t < 2.6) text(s.rounds.length === 1 ? '다음은 금빛 쌍가시!' : '이번엔 둘 다 나와!');
    return;
  }
  if (s.phase !== 'run' || s.plan || s.bars === RINGS.at(-1)) return;
  const next = game.upcoming(t);
  if (!next || next.wait > 6 * SLOT) return;
  if (next.charge) stage.hand(mid, H * 0.82, s.heldAt !== null || (next.wait < CHARGE_LEAD && next.wait > 0.04));
  else stage.hand(mid, H * 0.82, next.wait < 0.25 * SLOT);
  text(next.charge ? '금빛 쌍가시는 꾹 눌렀다 떼기' : '둥근 가시는 짧게 톡!');
}

function titleRecords(mid, now) {
  const next = shelf.desk ? ['표지 만들기', CORAL, () => showRecord(true)] : shelf.draft ? ['완주 도전', CORAL, () => startCut(shelf.draft)] : null;
  const both = shelf.shelf && next;
  const size = 15;
  if (shelf.shelf) zones.push({ ...badge(ctx, stage, '도감', mid - (both ? 54 : 0), 36, size, '#774069', shelf.shelf, now * 0.7), go: () => showRecord(false) });
  if (next) zones.push({ ...badge(ctx, stage, next[0], mid + (both ? 41 : 0), 36, size, next[1]), go: next[2] });
}

function bar(share, W, y, failures = []) {
  const w = Math.min(W - 150, 260);
  const x = (W - w) / 2;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x - 3, y - 7, w + 6, 14, 7);
  ctx.fill();
  ctx.fillStyle = SUN;
  ctx.beginPath();
  ctx.roundRect(x, y - 4, Math.max(4, w * share), 8, 4);
  ctx.fill();

  const marks = new Path2D();
  for (const progress of failures) {
    const m = x + w * progress;
    marks.moveTo(m - 2.5, y - 2.5);
    marks.lineTo(m + 2.5, y + 2.5);
    marks.moveTo(m + 2.5, y - 2.5);
    marks.lineTo(m - 2.5, y + 2.5);
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 3;
  ctx.stroke(marks);
  ctx.strokeStyle = '#823b63';
  ctx.lineWidth = 1.5;
  ctx.stroke(marks);
  ctx.restore();
}

const leave = (go) => {
  slant.icon('back', 34, 36, true);
  zones.push({ x: 6, y: 8, w: 56, h: 56, go });
};

function capturePlanet() {
  const image = stage.capturePlanet(view);
  const { W, H, cx, cy, R, wide, pos, zoom, u } = stage.v;
  const ground = stage.ground(pos);
  const horizon = cy - R * (1 - wide);
  const y = horizon + (cy - R - ground - horizon) * zoom;
  const { sky, turn, party } = view;
  return { image, x: cx / W, y: y / H, u, backdrop: { sky, turn, party, x: cx / W, y: cy / H } };
}

function blendPlanet(camera, blend) {
  const { image, x, y } = landing;
  const { W, H } = slant.v;
  ctx.save();
  ctx.globalAlpha = 1 - blend;
  ctx.translate(camera.x, camera.y);
  ctx.scale(1 + blend * 0.15, 1 - blend * 0.82);
  ctx.drawImage(image, -x * W, -y * H, W, H);
  ctx.restore();
}

function release(input, stamp, cancelled = false) {
  if (cutInput !== input || cutInput === null) return;
  cutInput = null;
  if (mode === 'play') jumped(game.release(inputAt(stamp), cancelled), true);
  if (mode !== 'cut') return;
  cutter.release(inputAt(stamp), sec(), cancelled);
}

function showMixedCue(cue) {
  mixedCue.hidden = !cue;
  if (!cue) return;
  const { charge, wait, held, lead, launched } = cue;
  const aligned = Math.abs(wait) <= REACH;
  const ready = aligned && (!charge || held >= MIN_HOLD);
  const kind = charge ? '쌍가시, 누르고 떼기' : '둥근 가시, 톡';
  let action = ready ? '지금 톡!' : '박자에 톡';
  if (launched) {
    action = '높이 점프!';
  } else if (charge && held === null) {
    action = wait > lead ? '누를 준비' : wait >= MIN_HOLD - REACH ? '지금 꾹 누르기' : '누르기 늦었어요';
  } else if (charge) {
    action = held < MIN_HOLD ? '누르는 중' : ready ? '지금 떼기!' : wait > 0 ? '떼기 준비' : '떼기 늦었어요';
  }
  if (mixedKind.textContent !== kind) mixedKind.textContent = kind;
  if (mixedAction.textContent !== action) mixedAction.textContent = action;
  mixedCue.dataset.charge = charge;
  mixedCue.dataset.ready = ready;
  mixedCue.dataset.launched = launched;
  mixedCue.style.setProperty('--timing', `${Math.max(0, Math.min(100, (lead - wait) / (lead + REACH) * 100))}%`);
  mixedCue.style.setProperty('--window', `${REACH * 2 / (lead + REACH) * 100}%`);
}

function cutFrame(W, H, now) {
  const { blend, cue } = cutter.frame(now, landing, blendPlanet);
  showMixedCue(cue);
  if (blend === 1) landing = null;
  const mid = W / 2;
  const top = Math.max(H * 0.155, 92);
  const big = Math.min(W * 0.1, 40);
  const small = Math.min(W * 0.055, 22);
  if (blend > 0.7) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (blend - 0.7) / 0.3);
    bar(cutter.share, W, 36, shelf.misses(course));
    leave(leaveCut);
    ctx.restore();
  }
  if (cutter.mixed && cutter.phase === 'run' && blend === 1 && cutter.share < 0.16) slant.word('실수 없이 한 번에 넘으면 레코드!', mid, H * 0.9, small * 0.92, PAPER);
  if (cutter.phase === 'dead') {
    slant.word(cutter.why, mid, top, big, PAPER, { rot: -0.04 });
    slant.word(`${Math.floor(cutter.share * 100)}%에서 끝!`, mid, top + big * 1.15, small * 0.92, SUN);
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
  mixedStart.hidden = mode !== 'title';
  if (mode !== 'cut' && !(mode === 'play' && game === pair)) showMixedCue(null);
  if (['record', 'cut', 'listen'].includes(mode)) {
    if (mode === 'cut') cutFrame(W, H, now);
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
  let sinceBeat = Infinity;
  if (mode === 'cal') {
    if (!cal.beatsAt && audio.state === 'running') cal.beatsAt = cal.start();
    if (cal.beatsAt) {
      const h = audio.heardTime();
      const next = cal.beatsAt.findIndex((at) => at > h);
      const beat = next < 0 ? cal.beatsAt.at(-1) : cal.beatsAt[next - 1];
      if (beat !== undefined) sinceBeat = h - beat;
    }
  }
  view.beatJump = mode === 'cal' ? t - sinceBeat : undefined;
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
  const held = mode === 'play' && s.phase === 'run' ? s.heldAt : null;
  view.charge = held === null ? null : Math.max(0, Math.min(1, (t - held) / MIN_HOLD));
  const handoff = mode === 'play' && s.phase === 'done' && course;
  stage.look(scene());
  if (handoff) {
    startCut(course, capturePlanet());
    cutFrame(W, H, now);
    requestAnimationFrame(frame);
    return;
  }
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
    if (game === pair && s.rounds.length) pairCoach(t, mid, W, H);
    else coach(t, mid, W, H);
    if (game === pair) showMixedCue(pairCue(t));
  }

  if (mode === 'cal') {
    if (!cal.out && cal.done) cal.out = cal.apply();
    stage.word(cal.out ? (cal.out.ok ? '맞췄어요' : '다시 해 볼까요') : '소리에 맞춰 톡톡', mid, H * 0.13, Math.min(W * 0.09, 36), PAPER);
    stage.word(cal.out ? (cal.out.ok ? `소리 늦음 ${Math.round(cal.out.offset * 1000)}ms 보정` : '소리가 들릴 때마다 탭하세요') : `${Math.min(cal.n, 12)} / 12`, mid, H * 0.2, Math.min(W * 0.055, 22), SUN, { scale: 1 + Math.max(0, 0.16 - sinceBeat) });
    if (cal.out) stage.word('탭해서 돌아가기', mid, H * 0.9, Math.min(W * 0.06, 24), PAPER);
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  stage.resize();
  slant.resize();
});
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  press(e.clientX, e.clientY, e.timeStamp, e.pointerId);
});
addEventListener('pointerup', (e) => release(e.pointerId, e.timeStamp));
addEventListener('pointercancel', (e) => release(e.pointerId, e.timeStamp, true));
addEventListener('blur', () => release(cutInput, 0, true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) release(cutInput, 0, true);
});
mixedStart.addEventListener('click', () => {
  if (mode !== 'title') return;
  audio.unlock();
  tick(audio, { ui: true, strong: true });
  newRun(pair);
});
for (const type of ['pointerup', 'touchend']) addEventListener(type, () => {
  if (audio.context && audio.context.state !== 'running') audio.unlock();
});
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (mode === 'listen') unlisten();
    else if (mode === 'cut') leaveCut();
    return;
  }
  if (e.target === mixedStart || mode === 'record' || e.repeat || !['Space', 'Enter', 'ArrowUp'].includes(e.code)) return;
  e.preventDefault();
  press(null, null, e.timeStamp, e.code);
});
addEventListener('keyup', (e) => release(e.code, e.timeStamp));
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
  cutter = createCut({ stage: slant, audio, music, heard, buzz, onMiss: (share) => shelf.miss(course, share) });
  mode = 'title';
  globalThis.__oneLapCutProbe?.({ stage, get game() { return game; }, audio, music, view, heard, press, bank, mode: () => mode, zones: () => zones, shelf, listener, cutter, slant });
}
boot();

import { createAudio, createHaptics, createCalibration, tap as tick, hit, miss, clear, warm } from '../../shared-audio/js/index.js';
import { createGame, SLOT, AIR } from './core.js';
import { bake, createMusic } from './music.js';
import { createTake, press as fold, record as wrap, verify, load, perfect } from './take.js';
import { cleanWords, titleOf } from './cover/cover.js';
import { openRecord, hideRecord } from './cover/main.js';
import { createStage, PAPER, CORAL, SUN, INK, SOIL, OFF } from './draw.js';

const canvas = document.getElementById('stage');
const stage = createStage(canvas);
const audio = createAudio({ theme: 'paper', musicDb: -3, sfxDb: -4, uiDb: -10, latencyKey: 'oneLapIntegration.latency' });
const buzz = createHaptics({ storageKey: 'oneLapIntegration.haptics' });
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
let taught = 0;
let cal = null;
let pops = [];
let banner = null;
let reason = '';
let lastFrame = sec();
const SAVE = 'oneLapIntegration.v1';
const SPIN = 0.7;
let take = null;
let player = null;
let feed = [];
let back = 'title';
let zones = [];
let keep = load0();
let lowCamera = true;
let openedRecord = null;

const view = { game: demo, t: 0, now: 0, dt: 0, sky: 0, prev: 0, mix: 1, turn: 0, party: 0, kick: 0, shake: 0, flash: 0, hurt: -1, smile: 0, auto: undefined };

function load0() {
  try {
    const x = JSON.parse(localStorage.getItem(SAVE) || '{}');
    const one = (q) => {
      const rec = q ? load(JSON.stringify(q)) : null;
      return rec && { ...rec, cover: rec.proven ? cleanWords(q.cover) : cleanWords() };
    };
    const shelf = one(x.shelf);
    return { shelf: shelf?.proven && hasName(shelf.cover) ? shelf : null, desk: one(x.desk) };
  } catch (e) {
    return { shelf: null, desk: null };
  }
}

function hasName(words) {
  return Object.values(words).filter(Boolean).length >= 2;
}

function store(next = keep) {
  const slim = (r) => r && {
    rules: r.rules, title: titleOf(cleanWords(r.cover)) || null, cover: r.cover,
    rings: r.rings, take: r.take, fail: r.fail ?? null,
  };
  try {
    localStorage.setItem(SAVE, JSON.stringify({ shelf: slim(next.shelf), desk: slim(next.desk) }));
    keep = next;
    return true;
  } catch {
    return false;
  }
}

function showPass() {
  mode = 'pass';
  resultAt = sec();
  show(keep.desk);
  sky(4);
}

function showRecord(rec, registered = false) {
  mode = 'record';
  openedRecord = rec;
  canvas.hidden = true;
  openRecord(rec, registered, {
    draft(cover) {
      keep.desk.cover = cover;
      store();
    },
    replacing: !registered && Boolean(keep.shelf),
    register(cover) {
      if (openedRecord !== keep.desk || !openedRecord.proven || !verify(openedRecord) || !hasName(cover)) return false;
      return store({ shelf: { ...openedRecord, cover }, desk: null });
    },
    listen() {
      closeRecord();
      listen(keep.shelf, 'record');
    },
    close: closeRecord,
  });
}

function closeRecord() {
  hideRecord();
  canvas.hidden = false;
  const previous = openedRecord;
  openedRecord = null;
  stage.resize();
  if (keep.desk?.proven && mode === 'record' && keep.desk === previous) showPass();
  else toTitle();
}

const crackOf = (rec) => {
  if (!rec || rec.proven || rec.fail === null || rec.fail === undefined) return null;
  const { parts } = createTake(rec.rings).state.map;
  const m = parts.find((q) => rec.fail >= q.k && rec.fail < q.k + q.len) || parts[0];
  return (rec.fail - m.k) / (m.bars * 8);
};

function show(rec) {
  view.still = { rec, spin: 0, crack: crackOf(rec) };
}

function toDesk() {
  music.stop();
  mode = 'desk';
  resultAt = sec();
  stage.clearParts();
  pops = [];
  banner = null;
  view.party = 0;
  show(keep.desk);
  sky(4);
}

function toTitle() {
  music.stop();
  mode = 'title';
  view.still = null;
  stage.clearParts();
  pops = [];
  banner = null;
  demo.state.phase = 'idle';
  sky(0);
}

function cut(lead) {
  view.still = null;
  take = createTake(keep.desk.rings);
  const t0 = audio.now() + 0.12 + lead * SLOT;
  view.game = take;
  view.hurt = -1;
  view.party = 0;
  reason = '';
  banner = null;
  pops = [];
  stage.clearParts();
  take.start(t0);
  music.start(take, t0, lead, 'rec');
  mode = 'rec';
  sky(1);
}

function listen(rec, returnTo = mode) {
  back = returnTo;
  music.stop(0.05);
  view.still = null;
  player = createTake(rec.rings);
  player.state.show = rec.proven ? 'full' : 'raw';
  player.rec = rec;
  const t0 = audio.now() + 0.35;
  player.start(t0);
  feed = [...(rec.proven ? rec.take : perfect(rec.rings))];
  view.game = player;
  view.party = 0;
  pops = [];
  banner = null;
  stage.clearParts();
  music.start(player, t0, 0, rec.proven ? 'full' : 'raw');
  mode = 'listen';
  sky(rec.proven ? 3 : 4);
}

function unlisten() {
  music.stop();
  player = null;
  if (back === 'pass') showPass();
  else if (back === 'record') showRecord(keep.shelf, true);
  else if (back === 'desk') toDesk();
  else toTitle();
}

function onTake(e) {
  const at = (k) => take.state.s0 + k - (take.state.t0 - take.state.origin) / SLOT;
  if (e.type === 'clear') {
    stage.sink(e.slot, sec());
    stage.burst(at(e.k) + OFF, 4, 8, [SUN, PAPER], 0.6, 3);
    return;
  }
  if (e.type === 'scratch') {
    view.shake = 0.6;
    music.scrape(audio.now());
    buzz.pulse('miss');
    pop(e.kind === 'graze' ? '스쳤다!' : '흠집!', CORAL, 22);
    return;
  }
  if (e.type === 'drop') {
    view.party = 1;
    view.flash = e.final ? 1 : 0.6;
    say(e.final ? '다 새겼다!' : '쌓인다!', 1.7);
    buzz.pulse('clear');
    sky(e.final ? 3 : skyFor(e.bars) || 2);
    return;
  }
  if (e.type === 'dead') {
    const due = take.state.origin + e.k * SLOT;
    const near = take.state.taps.map((t) => t - due).sort((a, b) => Math.abs(a) - Math.abs(b))[0];
    reason = e.why === 'scratch' ? '흠집이 생겼어' : near === undefined || Math.abs(near) > SLOT * 0.9 ? '여긴 뛰어야 해' : near < 0 ? '조금 빨랐어' : '조금 늦었어';
    view.hurt = e.slot;
    view.shake = 1;
    pops = [];
    stage.burst(at(e.k) + OFF, 12, 14, [CORAL, PAPER, INK], 1.1);
    music.stop(0.08);
    miss(audio);
    buzz.pulse('miss');
    keep.desk.fail = Math.max(0, e.k);
    keep.desk.take = null;
    store();
    restartAt = sec() + 0.6;
    return;
  }
  if (e.type === 'done') {
    const rec = wrap(keep.desk.rings, [...take.state.log]);
    rec.fail = null;
    rec.proven = verify(rec);
    if (!rec.proven) {
      toDesk();
      return;
    }
    keep.desk = rec;
    store();
    clear(audio, { stars: 3, at: audio.now() + 0.1 });
    showPass();
  }
}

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

function begin(lead, first) {
  const t0 = audio.now() + 0.12 + lead * SLOT;
  view.game = game;
  view.still = null;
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
  taught = 0;
  banner = null;
  stage.clearParts();
  pops = [];
  sky(0);
  begin(8, true);
}

const skyFor = (bars) => ({ 1: 0, 2: 1, 4: 2 })[bars];

function onEvent(e, loud) {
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
      view.pressed = sec() + 0.25;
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
    clear(audio, { stars: 2, at: audio.now() + 0.25 });
    keep.desk = { ...wrap(fold(game.state.rings)), fail: null, proven: false };
    store();
    toDesk();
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
  if (r.kind === 'packed') {
    tick(audio);
    pop('이 마디는 꽉 찼어', SUN, 19);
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

function cutJump(r) {
  if (!r) return;
  stage.burst(stage.v.pos, 0, 5, [PAPER, SUN], 0.45, 2.4);
  if (r.kind === 'free') {
    tick(audio, { strong: true });
    buzz.pulse('tap');
  } else if (r.kind === 'clear') {
    hit(audio, { grade: r.grade, step: Math.min(12, Math.floor((12 * take.state.cleared) / take.total)) });
    music.pressed(r.ring, r.k, r.deg, audio.now());
    buzz.pulse(r.grade === 'perfect' ? 'perfect' : 'hit');
    view.smile = sec() + 0.35;
    if (r.grade === 'perfect') pop('딱!', PAPER, 21);
  } else tick(audio);
}

const layout = () => ({ buzz: [stage.v.W - 34, 36], cal: [34, 36] });
const scene = () => ({ play: 'play', rec: 'play', listen: 'disc', desk: 'disc', pass: 'disc' })[mode] || 'title';
const inside = (x, y, p) => Math.hypot(x - p[0], y - p[1]) < 28;

function press(x, y, stamp) {
  if (mode === 'load' || mode === 'record') return;
  if (audio.context && audio.context.state !== 'running') audio.unlock();
  const L = layout();
  if (x !== null && mode === 'title' && inside(x, y, L.buzz)) {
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
  if (x !== null) for (const z of zones) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
    tick(audio, { ui: true, strong: true });
    buzz.pulse('tap');
    z.go();
    return;
  }
  if (mode === 'listen') {
    unlisten();
    return;
  }
  if (mode === 'desk') {
    if (x === null) cut(8);
    return;
  }
  if (mode === 'pass') {
    if (x === null && sec() - resultAt > 0.6) showRecord(keep.desk);
    return;
  }
  if (mode === 'title') {
    tick(audio, { ui: true, strong: true });
    buzz.pulse('tap');
    newRun();
    return;
  }
  if (mode === 'rec' && take.state.phase === 'dead') {
    if (restartAt && sec() >= restartAt) cut(4);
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
  const lag = stamp ? Math.min(0.1, Math.max(0, (performance.now() - stamp) / 1000)) : 0;
  if (mode === 'rec') cutJump(take.tap(heard() - lag));
  else if (mode === 'play' && game.state.phase !== 'dead') jumped(game.tap(heard() - lag), true);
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

function cutCoach(t, mid, W, H) {
  const s = take.state;
  const k = take.whole(t);
  if (s.phase !== 'run' || k > 7) return;
  stage.word(k < 0 ? '내가 만든 코스야, 한 번에!' : '가시마다 톡!', mid, H * 0.93, Math.min(W * 0.058, 23), PAPER);
}

function frame() {
  const now = sec();
  const dt = Math.min(0.05, now - lastFrame);
  lastFrame = now;
  if (mode === 'record') {
    requestAnimationFrame(frame);
    return;
  }
  const { W, H } = stage.v;
  const mid = W / 2;
  view.now = now;
  view.dt = dt;
  let t;
  if (mode === 'load' || mode === 'title' || mode === 'cal') {
    t = now;
    view.game = demo;
    demoStep(t);
  } else if (mode === 'desk' || mode === 'pass') {
    t = now;
    view.still.spin += dt * SPIN;
  } else {
    t = heard();
    music.tick();
    if (mode === 'rec') for (const e of take.advance(t)) {
      onTake(e);
      if (mode !== 'rec') break;
    }
    if (mode === 'listen') {
      while (feed.length && player.state.origin + feed[0] / 1000 <= t) player.tap(player.state.origin + feed.shift() / 1000);
      player.advance(t);
      view.party = player.state.phase === 'drop' ? 1 : view.party;
      if (player.state.phase === 'done' && t > player.state.plan.next + 1.6) unlisten();
    }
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
  zones = [];
  stage.look(scene(), lowCamera);
  stage.render(view);
  const { u, cx, cy, R } = stage.v;

  for (const p of pops) {
    const q = (now - p.t) / (p.long ? 1.1 : 0.7);
    if (q > 1) continue;
    const size = p.size * Math.min(u, 1.4);
    const half = p.text.length * size * 0.42;
    const anchor = stage.v.low;
    const x = (anchor?.x ?? cx) - (p.long ? 0 : 50) * u;
    const y = (anchor?.y ?? cy - R - stage.ground(stage.v.pos)) - (p.long ? 118 : 72 + q * 14) * u;
    stage.word(p.text, Math.max(half + 6, Math.min(W - half - 6, x)), y, size, p.color, { scale: Math.min(1, 0.5 + q * 5), alpha: Math.min(1, (1 - q) * 3) });
  }

  if (mode === 'load' || mode === 'title') {
    const big = Math.min(W * 0.24, H * 0.115);
    const y = Math.max(H * 0.16, 58 + big * 0.55);
    [...'한바퀴'].forEach((ch, i) => {
      stage.word(ch, mid + [-1.18, 0.12, 1.12][i] * big, y + Math.sin(now * 2.6 + i) * big * 0.05, big, [PAPER, SUN, CORAL][i], { rot: [-0.09, 0.05, 0.1][i] });
    });
    stage.word('뛴 자리가 레코드가 돼요', mid, Math.max(H * 0.25, y + big * 0.78), Math.min(W * 0.052, 21), PAPER);
    if (mode === 'title') {
      const own = [
        keep.shelf && { rec: keep.shelf, label: '도감', plank: true, go: () => showRecord(keep.shelf, true) },
        keep.desk && { rec: keep.desk, label: keep.desk.proven ? '표지 만들기' : '시험판', plank: false, go: () => keep.desk.proven ? showPass() : toDesk() },
      ].filter(Boolean);
      zones.push({ ...stage.pill(lowCamera ? '보기  낮게' : '보기  위에서', mid, H * 0.335, 17, '#774069'), go: () => { lowCamera = !lowCamera; } });
      stage.word('탭해서 새 판 만들기', mid, H * (own.length ? 0.785 : 0.875), Math.min(W * 0.075, 30), PAPER, { scale: 1 + view.kick * 0.05 });
      const r0 = Math.min(W * 0.1, H * 0.062);
      own.forEach((o, i) => {
        const x = mid + (i - (own.length - 1) / 2) * r0 * 3.8;
        zones.push({ ...stage.mini(o.rec, x, H * 0.875, r0, o.rec.proven ? now * SPIN : 0, { plank: o.plank, crack: crackOf(o.rec) }), go: o.go });
        stage.word(o.label, x, H * 0.97, 16, PAPER);
      });
      const L = layout();
      stage.icon('buzz', ...L.buzz, buzz.enabled);
      stage.icon('cal', ...L.cal, true);
    } else stage.word('토끼 깨우는 중', mid, H * 0.875, Math.min(W * 0.06, 24), PAPER, { alpha: 0.6 + 0.4 * Math.sin(now * 5) });
  }

  if (mode === 'desk') {
    const rec = keep.desk;
    const q = now - resultAt;
    const size = Math.min(W * 0.11, 44, H * 0.075);
    const fell = rec.fail !== null;
    stage.word(rec.proven ? '완성 레코드' : fell ? '아직 시험판' : '내 코스 완성!', mid, Math.max(H * 0.13, 82), size, PAPER, { scale: Math.min(1, 0.4 + q * 4) });
    stage.word(rec.proven ? '판을 톡 누르면 들려요' : fell ? '한 번에 다 넘으면 레코드가 돼요' : '커질 때 뛴 자리가 되풀이돼요', mid, Math.max(H * 0.13, 82) + size * 1.05, Math.min(W * 0.05, 20), SUN);
    zones.push({ x: cx - R, y: cy - R, w: R * 2, h: R * 2, go: () => listen(rec) });
    stage.word('판을 톡, 들어 보기', mid, Math.min(H * 0.755, cy + R + 28), Math.min(W * 0.046, 18), PAPER);
    zones.push({ ...stage.pill(fell ? '다시 녹음' : '한 번에 녹음', mid, H * 0.86, Math.min(W * 0.075, 30), CORAL), go: () => cut(8) });
    stage.icon('back', 34, 36, true);
    zones.push({ x: 6, y: 8, w: 56, h: 56, go: toTitle });
  }

  if (mode === 'pass') {
    const q = now - resultAt;
    const size = Math.min(W * 0.125, 50, H * 0.08);
    stage.word('레코드 완성!', mid, Math.max(H * 0.13, 80), size, SUN, { scale: Math.min(1, q * 4), rot: -0.03 });
    stage.word('흠집 하나 없는 판', mid, Math.max(H * 0.13, 80) + size * 1.05, Math.min(W * 0.052, 21), PAPER);
    zones.push({ x: cx - R, y: cy - R, w: R * 2, h: R * 2, go: () => listen(keep.desk) });
    stage.word('판을 톡, 들어 보기', mid, Math.min(H * 0.755, cy + R + 28), Math.min(W * 0.046, 18), PAPER);
    if (q > 0.6) {
      zones.push({ ...stage.pill('이름과 표지 만들기', mid, H * 0.86, Math.min(W * 0.065, 26), CORAL), go: () => showRecord(keep.desk) });
    }
    stage.icon('back', 34, 36, true);
    zones.push({ x: 6, y: 8, w: 56, h: 56, go: toTitle });
  }

  if (mode === 'listen') {
    const ok = player.rec.proven;
    stage.word(ok ? '완성 레코드' : '시험판', mid, Math.max(H * 0.13, 82), Math.min(W * 0.1, 40), ok ? SUN : PAPER);
    stage.word('탭해서 그만 듣기', mid, H * 0.9, Math.min(W * 0.052, 21), PAPER);
  }

  if (mode === 'rec') {
    const st = take.state;
    stage.word('흠집 없이 완주', mid, 38, Math.min(W * 0.045, 18), PAPER);
    const top = Math.max(H * 0.155, 84);
    if (st.phase === 'dead') {
      stage.word(reason, mid, top, Math.min(W * 0.1, 40), PAPER, { rot: -0.04 });
      stage.word(`${Math.floor(100 * take.progress(st.deadAt))}%까지 새겼어`, mid, top + Math.min(W * 0.1, 40) * 1.05, Math.min(W * 0.055, 22), SUN);
      if (now >= restartAt) {
        stage.word('탭해서 다시', mid, H * 0.875, Math.min(W * 0.08, 32), PAPER, { scale: 1 + 0.04 * Math.sin(now * 6) });
        stage.icon('back', 34, 36, true);
        zones.push({ x: 6, y: 8, w: 56, h: 56, go: toDesk });
      }
    } else if (banner && now - banner.t < banner.keep) {
      const q = now - banner.t;
      stage.word(banner.text, mid, top, Math.min((W * 0.92) / Math.max(4, banner.text.length), H * 0.09, 76), banner.color, { scale: Math.min(1, q * 6) * (1 + Math.max(0, 0.25 - q) * 1.4), rot: -0.05, alpha: Math.min(1, (banner.keep - q) * 4) });
    }
    cutCoach(t, mid, W, H);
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

addEventListener('resize', () => stage.resize());
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  press(e.clientX, e.clientY, e.timeStamp);
});
for (const type of ['pointerup', 'touchend']) addEventListener(type, () => {
  if (audio.context && audio.context.state !== 'running') audio.unlock();
});
addEventListener('keydown', (e) => {
  if (mode === 'record' || e.repeat || !['Space', 'Enter', 'ArrowUp'].includes(e.code)) return;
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
  globalThis.__oneLapIntegrationProbe?.({ stage, game, audio, music, view, heard, press, bank, mode: () => mode, take: () => take, keep: () => keep, zones: () => zones });
}
boot();

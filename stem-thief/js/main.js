import { SPB, STRIKES, Sim, coverAt, safeBeats } from './core.js';
import { STAGES, TREASURE } from './stages.js';
import { Hud, trophy } from './hud.js';
import { Sound } from './audio.js';
import { World } from './world.js';

const $ = (id) => document.getElementById(id);
const josa = (word, a, b) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? a : b);
const STORE = 'stem-thief.v2';
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
};
const save = { open: 1, best: {}, plays: 0, muted: false, buzz: true, ...load() };
if (new URLSearchParams(location.search).has('qa')) save.open = STAGES.length;
const keep = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(save));
  } catch {
    return;
  }
};

const sim = new Sim(0);
const world = new World($('stage'));
const hud = new Hud($('hud'));
const sound = new Sound();
sound.setMuted(save.muted);

let mode = 'title';
let stage = Math.min(save.open, STAGES.length) - 1;
let paused = false;
let stick = null;
let hold = 0;
let slow = 0;
let last = performance.now();
let lastTick = -1;
let idleBeat = 0;
let taught = {};
const keys = new Set();

const buzz = (ms) => {
  if (save.buzz && navigator.vibrate) navigator.vibrate(ms);
};

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  world.resize(w, h);
  hud.resize(w, h);
}

function show(name) {
  for (const id of ['title', 'caught', 'home', 'pause']) $(id).classList.toggle('on', id === name);
  $('menu').classList.toggle('on', mode === 'play' && !name);
}

function choose(i) {
  const same = world.stage === i;
  stage = i;
  sim.reset(i);
  if (!same) world.load(sim);
  STAGES.forEach((s, n) => {
    const b = $('stages').children[n];
    b.classList.toggle('on', n === i);
    b.disabled = n >= save.open;
    b.classList.toggle('done', Boolean(save.best[n]));
  });
  $('place').textContent = STAGES[i].name;
  $('note').textContent = STAGES[i].note;
}

function begin() {
  sound.unlock();
  sound.press();
  buzz(12);
  choose(stage);
  sim.beat = 0;
  mode = 'play';
  paused = false;
  stick = null;
  hold = 0;
  taught = {};
  lastTick = -1;
  save.plays += 1;
  keep();
  show(null);
  sound.start(0);
  hud.say(stage === 0 ? '손가락을 끌어서 걷기' : `${STAGES[stage].name}: ${STAGES[stage].note}`, 3);
}

function caught(id) {
  mode = 'caught';
  hold = 0.55;
  world.shake = 1;
  sound.caught();
  buzz([40, 40, 90]);
  const byEar = sim.heardCount > 0 && sim.guards[id].mode === 'search';
  $('why').textContent = sim.alarmed ? `발소리를 ${STRIKES}번 들켰다.` : byEar ? '발소리를 듣고 찾아왔다.' : '손전등 불빛에 잡혔다.';
  $('tip').textContent = byEar || sim.alarmed ? '바닥 불이 꺼지면 그 자리에 멈춰라.' : '기둥 뒤에 서면 불빛이 닿지 않는다.';
  const got = sim.items.filter((i) => i.taken).map((i) => TREASURE[i.kind].name);
  $('lost').textContent = got.length ? `가방 속 ${josa(got.join(', '), '을', '를')} 빼앗겼다` : '가방은 아직 비어 있었다';
  setTimeout(() => mode === 'caught' && show('caught'), 650);
}

function escaped() {
  mode = 'home';
  const n = sim.items.filter((i) => i.taken).length;
  const t = Math.round(sim.time * 10) / 10;
  const old = save.best[stage];
  const fresh = !old || n > old.n || (n === old.n && t < old.t);
  if (fresh) save.best[stage] = { n, t };
  const last = stage === STAGES.length - 1;
  save.open = Math.max(save.open, Math.min(STAGES.length, stage + 2));
  keep();
  sound.escaped();
  buzz([24, 60, 24]);
  world.burst(sim.player.x, 1, sim.player.z, 0xffe2a0, 24, 3.5);
  const best = save.best[stage];
  $('count').textContent = n;
  $('total').textContent = `/ ${sim.items.length}`;
  $('time').textContent = `${t.toFixed(1)}초`;
  $('heard').textContent = sim.heardCount ? `${sim.heardCount}번` : '없음';
  $('best').textContent = `${best.n}개, ${best.t.toFixed(1)}초`;
  $('fresh').hidden = !fresh;
  $('cleared').textContent = `${STAGES[stage].name} 탈출`;
  const left = sim.items.filter((i) => !i.taken).map((i) => TREASURE[i.kind].name);
  $('line').textContent = left.length ? `${josa(left.join(', '), '은', '는')} 두고 나왔다.` : last ? '저택에 남은 것이 없다.' : '하나도 남기지 않았다.';
  $('next').hidden = last;
  $('again').className = last ? 'ticket' : 'plain';
  setTimeout(() => mode === 'home' && show('home'), 700);
}

function title() {
  mode = 'title';
  paused = false;
  sound.stop();
  choose(stage);
  show('title');
}

function setPause(on) {
  if (mode !== 'play' || paused === on) return;
  paused = on;
  stick = null;
  keys.clear();
  if (on) sound.stop();
  else {
    sound.unlock();
    sound.start(sim.beat);
  }
  labels();
  show(on ? 'pause' : null);
}

function labels() {
  $('mute').textContent = save.muted ? '소리 꺼짐' : '소리 켜짐';
  $('buzz').textContent = save.buzz ? '진동 켜짐' : '진동 꺼짐';
}

function events() {
  for (const e of sim.take()) {
    if (e.type === 'step') {
      sound.step(e.masked, sim.weight);
      if (!e.masked) {
        buzz(14);
        if (!taught.freeze) {
          taught.freeze = 1;
          hud.say('불이 꺼졌을 때는 발소리가 들린다', 3.4);
        }
      }
    } else if (e.type === 'pull') sound.pull();
    else if (e.type === 'horn') {
      sound.horn();
      buzz(24);
      const h = sim.horns.find((q) => q.id === e.horn);
      world.burst(h.x, 1.6, h.z, 0x4fe3dc, 20, 3);
      hud.say('축음기가 울린다. 지금은 마음껏 걷기', 3);
    } else if (e.type === 'shut') {
      sound.windDown((sim.until - sim.beat) * SPB / sim.tempo);
      hud.say('경비가 축음기를 끄고 있다. 곧 조용해진다', 2.6);
    } else if (e.type === 'silent') {
      buzz(18);
      hud.say('축음기 하나가 영영 멈췄다', 2.6);
    } else if (e.type === 'stolen') {
      const { name, weight, tint } = TREASURE[e.kind];
      sound.stolen(e.main, weight);
      buzz(20 + weight * 14);
      slow = 0.42;
      world.shake = 0.35 + weight * 0.12;
      const m = world.items[sim.items.findIndex((i) => i.id === e.id)];
      world.burst(m.group.position.x, m.top, m.group.position.z, tint, 22, 3.4);
      if (e.main && sim.rushBeat >= 0) {
        sound.rush();
        world.shake = 1;
        hud.say('곡이 빨라진다. 입구로 달아나기', 4);
      } else hud.say(`${josa(name, '을', '를')} 챙겼다. ${e.main ? '입구가 열렸다' : `안전한 박이 ${e.safe}박으로 줄었다`}`, 4);
    } else if (e.type === 'perk') sound.perk();
    else if (e.type === 'heard') {
      sound.heard();
      if (e.count < STRIKES) hud.say(e.count === 1 ? '발소리를 들켰다. 세 번이면 끝' : '한 번 더 들키면 끝', 3);
    }
    else if (e.type === 'glimpse') sound.perk();
    else if (e.type === 'caught') caught(e.guard);
    else if (e.type === 'escaped') escaped();
  }
}

function teach() {
  const tell = (key, when, text, seconds = 3.8) => {
    if (taught[key] || !when) return;
    taught[key] = 1;
    hud.say(text, seconds);
  };
  if (stage === 0) {
    tell('floor', sim.time > 3.2, '바닥이 빛나면 걷고, 꺼지면 멈추기');
    tell('horn', sim.time > 7.6 && sim.horns.every((h) => h.state === 'ready'), '축음기 옆에 멈추면 태엽이 감긴다');
    tell('goal', sim.time > 13 && !sim.open() && sim.until < 0, '가장 밝은 보물을 챙겨 입구로');
  }
  if (stage === 1) tell('heavy', sim.time > 3.6, '무거운 보물은 안전한 박을 깎는다');
  if (stage === 2) tell('rush', sim.time > 3.6, '왕관을 집기 전에 나갈 길부터 보기');
}

function input() {
  if (stick) return { x: stick.x, y: stick.y };
  const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
  const n = Math.hypot(x, y) || 1;
  return { x: x / n, y: y / n };
}

function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  const real = Math.min(0.25, (t - last) / 1000);
  last = t;
  const now = t / 1000;
  if (!paused) {
    if (mode === 'play') {
      let rest = real;
      const dir = input();
      if (slow > 0) slow -= real;
      while (rest > 0 && sim.state === 'play') {
        const d = Math.min(1 / 60, rest);
        sim.step(d, slow > 0 ? { x: dir.x * 0.4, y: dir.y * 0.4 } : dir);
        rest -= d;
      }
      events();
      teach();
      const half = Math.floor(sim.beat * 2);
      if (half !== lastTick) {
        lastTick = half;
        if (mode === 'play' && !sim.cover.loud) sound.tick(half);
      }
      sound.sync(sim.beat);
    } else {
      if (mode !== 'caught') sim.beat += real / SPB;
      idleBeat += real;
      if (hold > 0) hold -= real;
      sound.sync(sim.beat);
    }
    const loud = mode === 'play' ? coverAt(sim.track(), sim.beat + (sound.lag() * sim.tempo) / SPB).loud : true;
    sound.mix(sim, loud, mode);
    world.frame(sim, dt, now, mode);
    hud.draw(sim, world, dt, now, mode, stick);
    if (mode === 'home') trophy($('disc'), sim.items, now);
  }
  requestAnimationFrame(frame);
}

const pad = $('pad');
pad.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || stick) return;
  sound.unlock();
  stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 };
  try {
    pad.setPointerCapture(e.pointerId);
  } catch {
    return;
  }
});
pad.addEventListener('pointermove', (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const dx = e.clientX - stick.ox;
  const dy = e.clientY - stick.oy;
  const d = Math.hypot(dx, dy);
  if (d > 44) {
    stick.ox += dx * (1 - 44 / d);
    stick.oy += dy * (1 - 44 / d);
  }
  const m = Math.min(1, d / 26);
  stick.x = d > 5 ? (dx / d) * m : 0;
  stick.y = d > 5 ? (dy / d) * m : 0;
});
const release = (e) => {
  if (stick && e.pointerId === stick.id) stick = null;
};
pad.addEventListener('pointerup', release);
pad.addEventListener('pointercancel', release);

const press = (id, fn) => $(id).addEventListener('click', fn);
press('start', begin);
press('again', begin);
press('retry', begin);
press('restart', begin);
press('next', () => {
  stage += 1;
  begin();
});
for (const id of ['leave', 'shop']) press(id, title);
STAGES.forEach((s, i) => $('stages').children[i].addEventListener('click', () => {
  sound.unlock();
  sound.press();
  choose(i);
}));
press('menu', () => setPause(true));
press('resume', () => setPause(false));
press('mute', () => {
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  keep();
  labels();
});
press('buzz', () => {
  save.buzz = !save.buzz;
  keep();
  labels();
  buzz(20);
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (mode === 'play') {
    if (e.code === 'Escape') setPause(!paused);
    else keys.add(e.code);
    if (e.code.startsWith('Arrow')) e.preventDefault();
  } else if ((e.code === 'Enter' || e.code === 'Space') && hold <= 0) {
    e.preventDefault();
    begin();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    setPause(true);
    if (mode !== 'play') sound.stop();
  } else if (mode === 'home') sound.start(sim.beat);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

window.stemThief = {
  sim,
  world,
  get mode() {
    return mode;
  },
  sound,
};

resize();
choose(stage);
labels();
show('title');
const faces = ['400 20px Limelight', '700 20px Hahmlet'].map((f) => document.fonts.load(f, 'STEM 바닥'));
Promise.all(faces).catch(() => {}).finally(() => {
  document.body.classList.add('ready');
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
});

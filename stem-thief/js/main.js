import { ITEMS, LOOT, SPB, STAGES, STRIKES, Sim, TOTAL, musicAt, useItems } from './core.js';
import { Hud, STICK, haul } from './hud.js';
import { Sound } from './audio.js';
import { COLORS, World } from './world.js';

const $ = (id) => document.getElementById(id);
const NAME = { candlestick: '은촛대', glasses: '유리잔', clock: '괘종시계', musicbox: '오르골' };
const TRAIT = { candlestick: '뛸 때만 달그락거린다', glasses: '뛰면 크게 쨍그랑거린다', clock: '멈춰도 똑딱거린다', musicbox: '가끔 혼자 크게 울린다' };
const josa = (word, a, b) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? a : b);
const STORE = 'stem-thief-stages.v1';
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
};
const save = { best: STAGES.map(() => null), stage: 0, muted: false, buzz: true, ...load() };
const keep = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(save));
  } catch {
    return;
  }
};

const items = await fetch('audio/items/items.json').then((r) => r.json());
useItems(items);
const sim = new Sim(save.stage);
const world = new World($('stage'));
world.load(sim.level);
const hud = new Hud($('hud'));
const sound = new Sound(items);
sound.setMuted(save.muted);

let mode = 'title';
let paused = false;
let stick = null;
let hold = 0;
let slow = 0;
let last = performance.now();
let lastTick = -1;
let taught = {};
let later = '';
const keys = new Set();

const buzz = (ms) => {
  if (save.buzz && typeof navigator.vibrate === 'function' && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(ms);
};

sound.buzz = buzz;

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

function begin(stage = save.stage) {
  sound.unlock();
  sound.press();
  buzz(12);
  sim.reset(stage);
  world.load(sim.level);
  sound.boxStop();
  sim.beat = 0;
  mode = 'play';
  paused = false;
  stick = null;
  hold = 0;
  taught = {};
  later = '';
  lastTick = -1;
  sound.lastTick = -1;
  save.stage = stage;
  keep();
  show(null);
  sound.start(0);
  hud.say('살짝 끌면 걷기, 끝까지 끌면 뛰기', 3.6);
}

function caught(id) {
  mode = 'caught';
  hold = 0.55;
  world.shake = 1;
  sound.boxStop();
  sound.caught();
  buzz([40, 40, 90]);
  const why = {
    sound: ['소리를 듣고 찾아왔다.', '동그라미가 경비에게 닿으면 들린다.'],
    light: ['손전등 불빛에 잡혔다.', '기둥과 벽 뒤에는 불빛이 닿지 않는다.'],
    strikes: [`소리를 ${STRIKES}번 들켰다.`, sim.level.music ? '음악이 울릴 때 뛰고, 멎으면 멈춰라.' : '무거워질수록 걷고, 멀어진 뒤에 뛰어라.'],
  }[sim.caughtHow];
  $('why').textContent = why[0];
  $('tip').textContent = why[1];
  $('lost').textContent = sim.stolen.length ? `${sim.stolen.map((s) => NAME[s]).join(', ')}도 빼앗겼다` : '가방은 아직 비어 있었다';
  setTimeout(() => mode === 'caught' && show('caught'), 650);
}

function escaped() {
  mode = 'home';
  const n = sim.stolen.length;
  const t = Math.round(sim.time * 10) / 10;
  const old = save.best[sim.level.index];
  const fresh = !old || sim.value > old.value || (sim.value === old.value && t < old.time);
  if (fresh) {
    save.best[sim.level.index] = { value: sim.value, time: t };
    keep();
  }
  sound.boxStop();
  sim.box = 'rest';
  sound.escaped();
  buzz([24, 60, 24]);
  world.burst(sim.player.x, 1, sim.player.z, 0xffe2a0, 24, 3.5);
  $('count').textContent = sim.value;
  $('total').textContent = `/ ${TOTAL}`;
  $('spot').textContent = `${sim.level.name}에서 훔친 값`;
  $('pieces').textContent = sim.stolen.map((s) => `${NAME[s]} ${ITEMS[s].value}`).join(' + ');
  $('time').textContent = `${t.toFixed(1)}초`;
  $('heard').textContent = sim.heardCount ? `${sim.heardCount}번` : '없음';
  $('best').textContent = `값 ${save.best[sim.level.index].value}, ${save.best[sim.level.index].time.toFixed(1)}초`;
  $('fresh').hidden = !fresh;
  const left = LOOT.filter((s) => !sim.stolen.includes(s)).map((s) => NAME[s]);
  $('line').textContent = n === LOOT.length ? `${sim.level.name}의 물건을 모두 훔쳤다.` : `${left.map((s, i) => (i < left.length - 1 ? josa(s, '과', '와') : josa(s, '이', '가'))).join(' ')} 아직 남아 있다.`;
  const next = sim.level.index + 1 < STAGES.length;
  $('next').textContent = next ? `다음은 ${STAGES[sim.level.index + 1].name}` : `${STAGES[0].name}으로 돌아가기`;
  setTimeout(() => mode === 'home' && show('home'), 700);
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
  buzz(0);
  if (!on && sim.box !== 'rest') sound.boxStart(sim);
  labels();
  show(on ? 'pause' : null);
}

function labels() {
  $('mute').textContent = save.muted ? '소리 꺼짐' : '소리 켜짐';
  $('buzz').textContent = save.buzz ? '진동 켜짐' : '진동 꺼짐';
}

function events() {
  for (const e of sim.take()) {
    if (e.type === 'step') sound.step(e.gait, sim, e.masked);
    else if (e.type === 'pull') sound.pull();
    else if (e.type === 'stolen') {
      sound.stolen(e.count);
      buzz(30);
      slow = 0.3;
      world.shake = 0.5;
      const m = world.stands[e.item];
      world.burst(m.group.position.x, 1, m.group.position.z, COLORS[e.item], 22, 3.4);
      hud.say(`${josa(NAME[e.item], '은', '는')} ${TRAIT[e.item]}`, 4);
      later = e.count === 1 ? '이제 나가도 되고, 더 훔쳐도 된다' : sim.level.music && ITEMS[e.item].voice ? '악기 하나가 멎었다. 음악이 짧아진다' : '';
    } else if (e.type === 'box') {
      if (e.phase === 'wind') {
        sound.boxStart(sim);
        hud.say('오르골이 곧 울린다. 경비에게서 떨어지기', 3);
      } else if (e.phase === 'ring') {
        if (!sound.box.length) sound.boxStart(sim);
      } else sound.boxStop();
    } else if (e.type === 'perk') {
      sound.perk();
      if (!taught.perk) {
        taught.perk = 1;
        hud.say('경비가 소리를 들었다. 멈추거나 멀어지기', 3.4);
      }
    } else if (e.type === 'heard' || e.type === 'wake') {
      sound.heard();
      buzz([20, 40, 20]);
      if (e.type === 'wake') hud.say('자던 경비가 깼다', 3);
      else hud.say(`들켰다. 등 ${STRIKES}개가 다 켜지면 끝난다`, 3.4);
    } else if (e.type === 'glimpse') sound.perk();
    else if (e.type === 'caught') caught(e.guard);
    else if (e.type === 'escaped') escaped();
  }
}

function teach() {
  if (later && hud.hint.t <= 0) {
    hud.say(later, 3.6);
    later = '';
  }
  if (sim.time > 3.8 && !taught.ring) {
    taught.ring = 1;
    hud.say(sim.level.music ? '음악이 울릴 때 뛰고, 멎으면 멈추기' : '동그라미가 내 소리. 경비에게 닿으면 들린다', 4.4);
  }
  if (sim.time > 9 && !taught.steal && !sim.stolen.length) {
    taught.steal = 1;
    hud.say(sim.level.music ? '멎은 홀에서는 걸음도 크게 울린다' : '빛나는 물건 옆에 멈추면 훔친다', 3.6);
  }
}

function input() {
  if (stick) return { x: stick.x, y: stick.y, fast: stick.fast };
  const x = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  const y = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
  const n = Math.hypot(x, y) || 1;
  return { x: x / n, y: y / n, fast: keys.has('ShiftLeft') || keys.has('ShiftRight') };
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
        sim.step(d, slow > 0 ? { ...dir, fast: false } : dir);
        rest -= d;
      }
      events();
      teach();
      const half = Math.floor(sim.beat * 2);
      if (half !== lastTick) {
        lastTick = half;
        if (mode === 'play' && sim.level.music && !sim.music.loud) sound.tick(half);
      }
      sound.sync(sim.beat);
    } else {
      if (mode !== 'caught') sim.beat += real / SPB;
      sim.music = musicAt(mode === 'home' ? [] : sim.stolen, sim.beat);
      if (hold > 0) hold -= real;
      sound.sync(sim.beat);
    }
    const loud = musicAt(mode === 'home' ? [] : sim.stolen, sim.beat + sound.lag() / SPB).loud;
    sound.mix(sim, loud, mode);
    if (mode === 'play') sound.carry(sim);
    world.frame(sim, dt, now, mode);
    hud.draw(sim, world, dt, now, mode, stick);
    if (mode === 'home') haul($('disc'), sim.stolen, now);
  }
  requestAnimationFrame(frame);
}

const pad = $('pad');
pad.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused || stick) return;
  sound.unlock();
  stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0, x: 0, y: 0, fast: false };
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
  const far = STICK.max + 6;
  if (d > far) {
    stick.ox += dx * (1 - far / d);
    stick.oy += dy * (1 - far / d);
  }
  stick.dx = e.clientX - stick.ox;
  stick.dy = e.clientY - stick.oy;
  stick.x = d > 6 ? dx / d : 0;
  stick.y = d > 6 ? dy / d : 0;
  stick.fast = d > (stick.fast ? STICK.soft - 3 : STICK.soft + 3);
});
const release = (e) => {
  if (stick && e.pointerId === stick.id) stick = null;
};
pad.addEventListener('pointerup', release);
pad.addEventListener('pointercancel', release);

const press = (id, fn) => $(id).addEventListener('click', fn);
STAGES.forEach((s, i) => {
  const b = $(`stage${i + 1}`);
  b.textContent = `${i + 1}. ${s.name}`;
  b.addEventListener('click', () => begin(i));
});
press('again', () => begin());
press('retry', () => begin());
press('restart', () => begin());
press('next', () => begin((save.stage + 1) % STAGES.length));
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
  get mode() {
    return mode;
  },
  sound,
};

resize();
labels();
show('title');
const faces = ['400 20px Limelight', '700 20px Hahmlet'].map((f) => document.fonts.load(f, 'STEM 소리'));
Promise.all(faces).catch(() => {}).finally(() => {
  document.body.classList.add('ready');
  world.warm(sim);
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
});

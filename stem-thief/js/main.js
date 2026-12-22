import { LOOT, SPB, SPOTS, STRIKES, Sim, coverAt } from './core.js';
import { Hud, NAME, record } from './hud.js';
import { Sound } from './audio.js';
import { COLORS, World } from './world.js';

const $ = (id) => document.getElementById(id);
const josa = (word, a, b) => word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? a : b);
const STORE = 'stem-thief.loot3';
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
};
const save = { best: 0, time: 0, plays: 0, muted: false, buzz: true, ...load() };
const keep = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify(save));
  } catch {
    return;
  }
};

const sim = new Sim();
const world = new World($('stage'));
const hud = new Hud($('hud'));
const sound = new Sound();
sound.setMuted(save.muted);

let mode = 'title';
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

function begin() {
  sound.unlock();
  sound.press();
  buzz(12);
  sim.reset();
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
  hud.say('손가락을 끌어서 걷기', 3);
}

function caught(id) {
  mode = 'caught';
  hold = 0.55;
  world.shake = 1;
  sound.caught();
  buzz([40, 40, 90]);
  const byEar = sim.heardCount > 0 && sim.guards[id].mode === 'search';
  $('why').textContent = sim.alarmed ? `발소리를 ${STRIKES}번 들켰다.` : byEar ? '발소리를 듣고 찾아왔다.' : '손전등 불빛에 잡혔다.';
  $('tip').textContent = (byEar || sim.alarmed) && sim.lastLeak ? '주황 원이 경비에 닿지 않게 걸어라.' : byEar || sim.alarmed ? '바닥 불이 꺼지면 그 자리에 멈춰라.' : '기둥 뒤에 서면 불빛이 닿지 않는다.';
  $('lost').textContent = sim.stolen.length ? `가방 속 ${sim.stolen.map((s) => NAME[s]).join(', ')}도 빼앗겼다` : '가방은 아직 비어 있었다';
  setTimeout(() => mode === 'caught' && show('caught'), 650);
}

function escaped() {
  mode = 'home';
  const n = sim.stolen.length;
  const t = Math.round(sim.time * 10) / 10;
  const fresh = n > save.best || (n === save.best && (!save.time || t < save.time));
  if (fresh) {
    save.best = n;
    save.time = t;
    keep();
  }
  sound.escaped();
  buzz([24, 60, 24]);
  world.burst(sim.player.x, 1, sim.player.z, 0xffe2a0, 24, 3.5);
  $('count').textContent = n;
  $('time').textContent = `${t.toFixed(1)}초`;
  $('heard').textContent = sim.heardCount ? `${sim.heardCount}번` : '없음';
  $('best').textContent = `${save.best}개, ${save.time.toFixed(1)}초`;
  $('fresh').hidden = !fresh;
  const left = LOOT.filter((s) => !sim.stolen.includes(s)).map((s) => NAME[s]);
  $('line').textContent = n === 3 ? '세 물건이 모두 가방에 들어왔다.' : `${left.map((s, i) => (i < left.length - 1 ? josa(s, '과', '와') : josa(s, '이', '가'))).join(' ')} 아직 저택에 남아 있다.`;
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
      sound.step(e.masked, sim.stolen);
      if (!e.masked) {
        buzz(14);
        if (!taught.freeze) {
          taught.freeze = 1;
          hud.say('불이 꺼졌을 때는 발소리가 들린다', 3.4);
        }
      }
    } else if (e.type === 'pull') sound.pull();
    else if (e.type === 'stolen') {
      sound.stolen(e.count);
      buzz(sound.grab(e.item) || 30);
      slow = 0.42;
      world.shake = 0.6;
      world.burst(SPOTS[e.item].x, 1.2, SPOTS[e.item].z, COLORS[e.item], 22, 3.4);
      hud.say(`${josa(NAME[e.item], '을', '를')} 훔쳤다. ${e.count === 1 ? '들어온 문이 열렸다' : '발소리 원이 커졌다'}`, 3.2);
      taught.stolenAt ??= sim.time;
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
  if (sim.time > 3.2 && !taught.floor) {
    taught.floor = 1;
    hud.say('바닥이 빛나면 걷고, 꺼지면 멈추기', 4);
  }
  if (sim.time > 9 && !taught.steal && !sim.stolen.length) {
    taught.steal = 1;
    hud.say('빛나는 물건 옆에 서면 훔친다', 3.6);
  }
  if (sim.time > taught.stolenAt + 3.2 && !taught.leak) {
    taught.leak = 1;
    hud.say('음악 속에서도 주황 원 안에는 들린다', 4);
  }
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
    const loud = mode === 'play' ? coverAt(sim.music, sim.beat + sound.lag() / SPB).loud : true;
    sound.mix(loud, mode);
    world.frame(sim, dt, now, mode);
    hud.draw(sim, world, dt, now, mode, stick);
    if (mode === 'home') record($('disc'), sim.stolen, sim.beat);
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
  world,
};

resize();
labels();
show('title');
const faces = ['400 20px Limelight', '700 20px Hahmlet'].map((f) => document.fonts.load(f, 'STEM 바닥'));
Promise.all(faces).catch(() => {}).finally(() => {
  document.body.classList.add('ready');
  world.warm(sim);
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
  });
});

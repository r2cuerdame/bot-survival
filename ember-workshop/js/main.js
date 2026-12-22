import { createAudio, createHaptics, tap, hit, miss, combo, clear, warm as warmSounds } from '../../shared-audio/js/index.js';
import { W, createGame } from './game.js';
import { C, paintRoom, drawWorld, drawParticles, drawHud, drawKey } from './draw.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const canvas = $('room');
const ctx = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FONT = '"Ember Do Hyeon", system-ui, sans-serif';

const audio = createAudio({ theme: 'steel' });
const buzz = createHaptics({ storageKey: 'emberWorkshop.sound' });
let soundOn = buzz.enabled;
let hearth = null;

const v = { t: 0, warm: 0, room: null, guideA: 0, font: FONT, toScreen: null };
const cam = { z: 1, x: W / 2, y: 0 };
const particles = [];
let shake = 0;
let freeze = 0;
let flash = 0;
let scale = 1;
let H = 640;
let restarts = 0;
let lastPointer = null;

const STATUS = {
  ready: '적을 눌러 때리세요.',
  fight: '분홍 원이 생기면 바닥을 눌러 피하세요.',
  gather: '떨어진 재료를 주워 화로에 올리세요.',
  fuse: '화로를 두드려 두 재료를 합치세요.',
  key: '열쇠를 집어 문을 여세요.',
  unlock: '문이 열리고 있어요.',
  leave: '열린 문으로 나가세요.',
  clear: '문을 열고 나왔어요.',
  out: '불씨가 꺼졌어요.',
};

function burst(x, y, n, o) {
  for (let i = 0; i < n; i++) {
    const a = o.up ? -Math.PI / 2 + (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2;
    const s = o.speed * (0.4 + Math.random() * 0.8);
    const life = o.life * (0.6 + Math.random() * 0.6);
    particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.g ?? 420, life, max: life, rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 14, size: o.size * (0.6 + Math.random() * 0.8), kind: o.kind || 'dot', color: o.colors[i % o.colors.length],
    });
  }
}

const ring = (x, y, size, color, life = 0.45, flat = 1) => particles.push({ kind: 'ring', x, y, size, color, life, max: life, flat, vx: 0, vy: 0, g: 0, rot: 0, vr: 0 });
const pan = (x) => ((x - W / 2) / W) * 1.2;
const EMBERS = [C.ember, C.hot, C.emberLo];
const IRONS = [C.iron, C.ironHi, C.ironLo];

const on = {
  begin() {
    $('title').classList.add('gone');
  },
  press({ type, x, y }) {
    if (type === 'floor') ring(x, y, 16, C.bone, 0.3, 0.7);
    tap(audio, { ui: true });
    buzz.pulse('tap');
  },
  hit({ x, y, part, left }) {
    burst(x, y, 9, part === 'shell' ? { speed: 190, life: 0.45, size: 5, kind: 'chip', colors: IRONS } : { speed: 210, life: 0.5, size: 4.5, colors: EMBERS });
    ring(x, y, 34, C.bone, 0.24);
    shake = 4;
    freeze = 0.045;
    hit(audio, { grade: 'great', step: (part === 'shell' ? 6 : 9) - left, pan: pan(x) });
    buzz.pulse('hit');
  },
  block({ x, y }) {
    burst(x, y, 5, { speed: 160, life: 0.3, size: 3, colors: [C.bone, C.danger] });
    miss(audio, { pan: pan(x) });
  },
  shell({ x, y }) {
    burst(x, y, 26, { speed: 300, life: 0.8, size: 7, kind: 'chip', colors: IRONS });
    ring(x, y, 90, C.ironHi, 0.5);
    shake = 10;
    freeze = 0.1;
    combo(audio, 25);
    buzz.pulse('combo');
  },
  defeat({ x, y }) {
    burst(x, y, 40, { speed: 330, life: 0.9, size: 6, colors: EMBERS });
    burst(x, y, 10, { speed: 220, life: 0.8, size: 7, kind: 'chip', colors: IRONS });
    ring(x, y, 130, C.hot, 0.6);
    shake = 13;
    freeze = 0.13;
    combo(audio, 50);
    buzz.pulse('combo');
  },
  wind() {
    tap(audio, { strong: true, theme: 'stone' });
  },
  slam({ x, y }) {
    burst(x, y, 14, { speed: 190, life: 0.5, size: 5, up: true, kind: 'chip', colors: [C.floorHi, C.floorLo] });
    ring(x, y, 70, C.bone, 0.4, 0.8);
    shake = 9;
    tap(audio, { strong: true, theme: 'stone', pan: pan(x) });
  },
  hurt({ x, y }) {
    burst(x, y - 40, 14, { speed: 200, life: 0.6, size: 4, colors: EMBERS });
    flash = 0.35;
    shake = 12;
    miss(audio);
    buzz.pulse('miss');
  },
  out() {
    setTimeout(() => finish('out'), 750);
  },
  land({ x, y, name }) {
    ring(x, y + 8, 30, name === 'iron' ? C.ironHi : C.ember, 0.35, 0.5);
    tap(audio, { strong: name === 'iron', pan: pan(x) });
  },
  take({ x, y, name }) {
    burst(x, y - 10, 10, { speed: 120, life: 0.45, size: 3.5, g: -60, colors: name === 'iron' ? IRONS : EMBERS });
    ring(x, y - 6, 40, C.bone, 0.32);
    hit(audio, { grade: 'perfect', step: name === 'key' ? 7 : 4 });
    buzz.pulse('perfect');
  },
  place({ x, y, name }) {
    burst(x, y, 12, { speed: 150, life: 0.5, size: 4, up: true, colors: name === 'iron' ? IRONS : EMBERS });
    ring(x, y, 34, name === 'iron' ? C.ironHi : C.hot, 0.35, 0.7);
    shake = 3;
    hit(audio, { grade: 'great', step: name === 'iron' ? 1 : 3 });
    buzz.pulse('hit');
  },
  need() {
    miss(audio);
    buzz.pulse('miss');
  },
  forge({ strikes, x, y }) {
    burst(x, y - 4, 14 + strikes * 4, { speed: 210 + strikes * 26, life: 0.7, size: 3.6, up: true, colors: EMBERS });
    ring(x, y - 3, 44 + strikes * 6, C.hot, 0.3, 0.7);
    shake = 4 + strikes;
    freeze = 0.06;
    hit(audio, { grade: 'perfect', step: strikes + 1, combo: strikes, pan: pan(x) });
    buzz.pulse('perfect');
  },
  keyborn({ x, y }) {
    burst(x, y - 8, 46, { speed: 300, life: 1.1, size: 4.5, up: true, colors: [C.hot, C.ember, C.bone] });
    ring(x, y - 6, 130, C.hot, 0.7, 0.8);
    flash = -0.55;
    freeze = 0.14;
    combo(audio, 50);
    buzz.pulse('combo');
  },
  turn({ x, y }) {
    burst(x, y, 16, { speed: 170, life: 0.5, size: 3.5, colors: EMBERS });
    tap(audio, { strong: true });
    hit(audio, { grade: 'perfect', step: 6 });
  },
  rise({ x, y }) {
    burst(x, y, 24, { speed: 160, life: 0.8, size: 5, up: true, kind: 'chip', colors: [C.floorHi, C.wallHi] });
    shake = 9;
    combo(audio, 100);
  },
  open() {
    shake = 4;
    tap(audio, { strong: true, theme: 'stone' });
  },
  clear() {
    clear(audio, { stars: game.hero.hp });
    buzz.pulse('clear');
    finish('clear');
  },
  phase() {
    say();
  },
};

const game = createGame(H, (name, data) => on[name] && on[name](data || {}));
const say = () => {
  $('status').textContent = STATUS[game.phase];
};

function finish(kind) {
  if (game.phase !== kind) return;
  const won = kind === 'clear';
  $('result').dataset.kind = kind;
  $('result-title').textContent = won ? '문을 열고 나왔어요' : '불씨가 꺼졌어요';
  $('result-time').textContent = won ? `${Math.max(1, Math.round(game.clock))}초` : '';
  $('result-note').textContent = won ? `불씨 ${game.hero.hp}개를 지켰어요` : '분홍 원이 생기면 바닥을 눌러 피하세요';
  $('again').textContent = won ? '다시 하기' : '다시 불붙이기';
  const k = $('result-key');
  k.hidden = !won;
  if (won) {
    const c = k.getContext('2d');
    c.setTransform(3, 0, 0, 3, 0, 0);
    c.clearRect(0, 0, 160, 90);
    drawKey(c, 78, 45, 1.7, 0, -0.14, 0);
  }
  $('result').hidden = false;
  say();
}

function restart() {
  restarts += 1;
  particles.length = 0;
  shake = 0;
  freeze = 0;
  flash = 0;
  v.warm = 0;
  game.reset();
  snapCam();
  $('result').hidden = true;
  $('title').classList.remove('gone');
  say();
}

function fit() {
  const vw = innerWidth;
  const vh = innerHeight;
  const w = Math.min(vw, vh * (W / 600));
  const h = Math.min(vh, w * (860 / W));
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  stage.style.setProperty('--u', `${w / W}px`);
  const dpr = Math.min(devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  scale = canvas.width / W;
  const next = Math.round((h / w) * W);
  if (next !== H || !v.room) {
    H = next;
    game.resize(H);
    snapCam();
  }
  v.room = paintRoom(game.L, scale);
}

function camGoal() {
  const L = game.L;
  if (calm.matches) return { z: 1, x: W / 2, y: H / 2 };
  if (game.phase === 'fuse') return { z: 1.62, x: L.forge.x - 10, y: L.forge.y + 26 };
  if (game.phase === 'unlock') return { z: 1.22, x: L.gate.x, y: L.wall };
  if (game.phase === 'clear') return { z: 1.5, x: L.gate.x, y: L.wall - 30 };
  return { z: 1, x: W / 2, y: H / 2 };
}

function settle(k) {
  const q = camGoal();
  cam.z += (q.z - cam.z) * k;
  cam.x += (q.x - cam.x) * k;
  cam.y += (q.y - cam.y) * k;
  const hw = W / 2 / cam.z;
  const hh = H / 2 / cam.z;
  cam.x = Math.max(hw, Math.min(W - hw, cam.x));
  cam.y = Math.max(hh, Math.min(H - hh, cam.y));
}

const snapCam = () => settle(1);
v.toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + H / 2, z: cam.z });

function toWorld(e) {
  const b = canvas.getBoundingClientRect();
  const u = W / b.width;
  return { x: ((e.clientX - b.left) * u - W / 2) / cam.z + cam.x, y: ((e.clientY - b.top) * u - H / 2) / cam.z + cam.y };
}

let thumb = null;
canvas.addEventListener('pointerdown', (e) => {
  if (thumb !== null) return;
  thumb = e.pointerId;
  lastPointer = e.pointerType;
  const p = toWorld(e);
  game.press(p.x, p.y);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== thumb) return;
  const p = toWorld(e);
  game.drag(p.x, p.y);
});
const lift = (e) => {
  if (e.pointerId === thumb) thumb = null;
};
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
addEventListener('contextmenu', (e) => e.preventDefault());

$('again').addEventListener('click', () => {
  tap(audio, { ui: true, strong: true });
  restart();
});

function paintSound() {
  $('sound').setAttribute('aria-pressed', String(soundOn));
  $('sound').setAttribute('aria-label', soundOn ? '소리와 진동 끄기' : '소리와 진동 켜기');
}

const applySound = () => ['sfx', 'ui', 'music'].forEach((b) => audio.setVolume(b, soundOn ? { sfx: -2, ui: -12, music: 0 }[b] : -Infinity));

$('sound').addEventListener('click', () => {
  soundOn = buzz.setEnabled(!soundOn);
  applySound();
  paintSound();
});

audio.attachUnlock(document, () => {
  warmSounds(audio);
  applySound();
  const ac = audio.context;
  const len = ac.sampleRate * 3;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let low = 0;
  for (let i = 0; i < len; i++) {
    low += (Math.random() * 2 - 1 - low) * 0.03;
    d[i] = low * 1.6 * Math.min(1, i / 4000, (len - i) / 4000) + (Math.random() > 0.9997 ? (Math.random() - 0.5) * 0.9 : 0);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  hearth = ac.createGain();
  hearth.gain.value = 0.05;
  src.connect(hearth).connect(audio.bus('music'));
  src.start();
});

function render() {
  const jx = calm.matches ? 0 : (Math.random() - 0.5) * shake;
  const jy = calm.matches ? 0 : (Math.random() - 0.5) * shake;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2 + jx, H / 2 + jy);
  ctx.scale(cam.z, cam.z);
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, game, v);
  drawParticles(ctx, particles);
  ctx.restore();
  if (flash) {
    ctx.fillStyle = flash > 0 ? `rgba(255,47,122,${flash})` : `rgba(255,240,190,${-flash})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawHud(ctx, game, v);
}

const STEP = 1 / 120;
let last = performance.now();
let debt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  v.t += dt;
  if (freeze > 0) freeze -= dt;
  else {
    debt += dt;
    while (debt >= STEP) {
      game.update(STEP);
      debt -= STEP;
    }
  }
  shake = Math.max(0, shake - dt * 34);
  flash = Math.abs(flash) < 0.02 ? 0 : flash * Math.exp(-7 * dt);
  const warmGoal = game.key.state !== 'none' ? 0.9 : game.fuse.join > 0 ? 0.5 + game.fuse.strikes * 0.08 : game.ember.state === 'socket' ? 0.35 : 0;
  v.warm += (warmGoal - v.warm) * (1 - Math.exp(-4 * dt));
  if (hearth) hearth.gain.value = 0.05 + v.warm * 0.3;
  const guide = game.guide();
  const show = guide && (game.phase === 'ready' || guide.urgent || game.idle > 1.1);
  v.guideA += ((show ? 1 : 0) - v.guideA) * (1 - Math.exp(-(show ? 12 : 22) * dt));
  if (!guide) v.guideA = 0;
  settle(1 - Math.exp(-5.5 * dt));
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
    else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.rot += p.vr * dt;
    }
  }
  render();
  requestAnimationFrame(frame);
}

const point = (p) => {
  const b = canvas.getBoundingClientRect();
  const s = v.toScreen(p.x, p.y);
  return { x: Math.round(b.left + (s.x * b.width) / W), y: Math.round(b.top + (s.y * b.width) / W) };
};

Object.defineProperty(window, 'emberWorkshop', {
  value: Object.freeze({
    snapshot() {
      const g = game;
      const e = g.enemy;
      return {
        phase: g.phase,
        clock: g.clock,
        restarts,
        pointer: lastPointer,
        hero: { hp: g.hero.hp, held: [...g.hero.held], x: g.hero.x, y: g.hero.y },
        enemy: { alive: e.alive, state: e.state, shell: e.shell, core: e.core, x: e.x, y: e.y },
        iron: g.iron.state,
        ember: g.ember.state,
        strikes: g.fuse.strikes,
        joined: g.fuse.join,
        key: g.key.state,
        gate: g.gate.state,
        at: {
          enemy: point({ x: e.x, y: e.y - 14 }),
          safe: e.safe && point(e.safe),
          iron: point(g.iron),
          ember: point(g.ember),
          forge: point(g.L.forge),
          gate: point({ x: g.L.gate.x, y: g.L.gate.y - 44 }),
          floor: point({ x: 180, y: g.L.bounds.y1 - 8 }),
        },
      };
    },
  }),
});

addEventListener('resize', fit);
paintSound();
say();
const boot = () => {
  fit();
  stage.classList.add('lit');
  requestAnimationFrame((n) => {
    last = n;
    frame(n);
  });
};
document.fonts.load(`20px ${FONT}`, '잿불').then(boot, boot);

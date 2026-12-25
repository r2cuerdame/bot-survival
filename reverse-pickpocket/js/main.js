import { Game, ITEMS } from './core.js';
import { Sound } from './sound.js';
import { View, wonText } from './view.js';

const STEP = 1 / 120, KEY = 'reverse-pickpocket-best';
const fixed = new URLSearchParams(location.search).get('seed');
const view = new View(document.getElementById('stage')), sound = new Sound();
const app = { scene: 'title', game: null, held: false, age: 0, looks: 0, best: 0, record: false, runs: 0, view, sound };
let last = 0, rest = 0, clock = 0, rub = 0, finger = null;

try { app.best = +localStorage.getItem(KEY) || 0; } catch {}

const fresh = () => new Game(fixed === null ? (Math.random() * 2 ** 32) >>> 0 : +fixed + app.runs);
app.game = fresh();

function start() {
  app.game = fresh();
  app.runs += 1;
  app.scene = 'play';
  app.age = 0;
  app.looks = 0;
  app.record = false;
  rest = 0;
  view.notes = [];
}

function finish() {
  const { game } = app;
  app.scene = 'over';
  app.age = 0;
  app.held = false;
  if (game.state === 'clear' && (!app.best || game.time < app.best)) {
    app.record = app.best > 0;
    app.best = game.time;
    try { localStorage.setItem(KEY, String(game.time)); } catch {}
  }
}

function press() {
  sound.unlock();
  if (app.scene === 'title' || (app.scene === 'over' && app.age > 0.35)) start();
  if (app.scene === 'play') app.held = true;
}

function release() {
  app.held = false;
}

addEventListener('pointerdown', (e) => {
  if (finger !== null && finger !== e.pointerId) return;
  finger = e.pointerId;
  e.preventDefault();
  press();
}, { passive: false });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
  if (e.pointerId !== finger) return;
  finger = null;
  release();
  if (type === 'pointerup') sound.unlock();
});
addEventListener('touchend', () => sound.unlock());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) press(); });
addEventListener('keyup', (e) => { if (e.code === 'Space') release(); });
addEventListener('blur', () => { finger = null; release(); });
addEventListener('resize', () => view.resize());

function react(name) {
  const { game } = app, { px, slot, s } = view.g;
  if (name === 'nose') app.looks += 1;
  if (name === 'drop' || name === 'close') {
    const item = ITEMS[game.index - 1];
    view.note(`+${wonText(item.won)}`, px - 20 * s, slot - 96 * s, '#ffcf4a', 27);
    if (name === 'close') view.note('아슬아슬!', px - 20 * s, slot - 134 * s, '#ff9a80', 32);
  }
  if (name === 'slip') view.note('도로 나왔다', px - 10 * s, slot - 70 * s, '#dff1ee', 21);
  sound.play(name);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (document.hidden) return;
  clock += dt;
  app.age += dt;
  if (app.scene === 'play') {
    rest += dt;
    while (rest >= STEP && app.game.state === 'play') {
      app.game.step(STEP, app.held);
      rest -= STEP;
    }
    for (const name of app.game.events.splice(0)) react(name);
    if (app.game.fill > 0 && (rub -= dt) <= 0) {
      sound.play('rub', app.game.fill);
      rub = 0.11;
    }
    if (app.game.state !== 'play') finish();
  }
  view.draw(app.game, app.scene, dt, clock, app);
}

window.__sk = app;
document.fonts.load('20px Jua').finally(() => requestAnimationFrame(frame));

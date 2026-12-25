import { Game, RULE } from './core.js';
import { COLORS } from './birds.js';
import { Sound } from './sound.js';
import { AGAIN, View } from './view.js';

const STEP = 1 / 120, KEY = 'crow-pluck-best', FEATHER = ['#17131f', '#322949', '#5b4a78'];
const fixed = new URLSearchParams(location.search).get('seed');
const view = new View(document.getElementById('stage')), sound = new Sound();
const app = { scene: 'title', game: null, age: 0, best: 0, record: false, runs: 0, demo: 0, view, sound };
let last = 0, rest = 0, clock = 0, hold = 0;

try { app.best = +localStorage.getItem(KEY) || 0; } catch {}

const fresh = () => new Game(fixed === null ? (Math.random() * 2 ** 32) >>> 0 : +fixed + app.runs);
app.game = fresh();

function start() {
  app.game = fresh();
  app.runs += 1;
  app.scene = 'play';
  app.age = 0;
  app.record = false;
  rest = 0;
  hold = 0;
  view.flying = [];
  view.notes = [];
}

function finish() {
  app.scene = 'over';
  app.age = 0;
  if (app.game.launched > app.best) {
    app.record = app.best > 0;
    app.best = app.game.launched;
    try { localStorage.setItem(KEY, String(app.best)); } catch {}
  }
}

addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  if (app.scene === 'title' || (app.scene === 'over' && app.age > AGAIN)) return start();
  if (app.scene === 'play') { app.game.pluck(view.toWire(e.clientX)); drain(); }
}, { passive: false });
for (const type of ['pointerup', 'touchend']) addEventListener(type, () => sound.unlock());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => view.resize());

function react({ name, x = 0, kind, hit, gone }, quiet = false) {
  const { game } = app, { s } = view.g, px = view.toX(x), py = view.wireY(x, game);
  if (name === 'pluck') { if (!quiet) sound.pluck(x); view.rings.push({ x: px, y: view.g.y, age: 0, color: '#ffffff' }); return; }
  if (name === 'meet') { view.rings.push({ x: px, y: py, age: 0, color: hit ? '#ffffff' : '#ffd84d', hit }); view.burst(x, game, hit ? 10 : 5, COLORS, hit ? 190 : 90); }
  if (name === 'launch') {
    view.toss(kind, x, game, kind === 'big' ? 640 : 700 + Math.random() * 90);
    view.burst(x, game, 14, FEATHER, 210);
    view.shake = 1;
    hold = 0.05;
    view.note(gone > 1 ? '한 방에 둘!' : '까악!', px, py - 74 * s, gone > 1 ? '#ffd84d' : '#ffffff', gone > 1 ? 40 : 32);
  }
  if (name === 'jolt') { view.note('한 번 더!', px, py - 84 * s, '#ffd84d', 28); view.burst(x, game, 8, FEATHER, 130); }
  if (name === 'peck') view.note('콕! 너무 가까워', Math.max(110 * s, Math.min(view.g.W - 110 * s, px)), py - 74 * s, '#ffab2e', 25);
  if (name === 'oops') { view.toss('tit', x, game, 210); view.note('앗, 자던 새!', Math.max(90 * s, Math.min(view.g.W - 90 * s, px)), py - 70 * s, '#ffb9b0', 30); view.shake = 0.7; }
  if (name === 'leave') view.toss('tit', x, game, 210);
  if (name === 'steal') {
    view.flying.push({ kind: 'thief', color: COLORS[Math.max(0, Math.round((x - 12) / 24)) % 5], x: px, y: py, vx: -70 * s, vy: -230 * s, spin: 0, a: 0, age: 0 });
    view.note('전구를 뺏겼다', Math.max(100 * s, Math.min(view.g.W - 100 * s, px)), py - 80 * s, '#ff9a80', 28);
  }
  if (!quiet) sound.play(name, gone);
}

function rehearse(dt) {
  const { game } = app, before = app.demo;
  app.demo += dt;
  if (before < 1.4 && app.demo >= 1.4) { game.pluck(64); game.pluck(160); }
  game.step(Math.min(dt, 1 / 30));
  if (app.demo > 2.9) { app.game = fresh(); app.demo = 0; }
  for (const e of game.events.splice(0)) react(e, true);
}

function drain() {
  for (const e of app.game.events.splice(0)) react(e);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (document.hidden) return;
  clock += dt;
  app.age += dt;
  if (app.scene === 'play') {
    if (hold > 0) hold -= dt;
    else rest += dt;
    while (rest >= STEP && app.game.state === 'play') { app.game.step(STEP); rest -= STEP; }
    drain();
    if (app.game.state !== 'play') finish();
  }
  if (app.scene === 'title') rehearse(dt);
  view.draw(app.game, app.scene, dt, clock, app);
}

window.__sk = app;
window.__rule = RULE;
document.fonts.load('20px Jua').finally(() => requestAnimationFrame(frame));

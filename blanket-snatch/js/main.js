import { Game, RULE, swipe } from './core.js';
import { Sound } from './sound.js';
import { AGAIN, View } from './view.js';

const STEP = 1 / 120, KEY = 'blanket-snatch-best';
const fixed = new URLSearchParams(location.search).get('seed');
const view = new View(document.getElementById('stage')), sound = new Sound();
const app = { scene: 'title', game: null, age: 0, best: 0, record: false, runs: 0, demo: 0, view, sound };
let last = 0, rest = 0, clock = 0, tick = 0, hand = null;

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
  view.reset(app.game);
}

function finish() {
  app.scene = 'over';
  app.age = 0;
  hand = null;
  if (app.game.night > app.best) {
    app.record = app.best > 0;
    app.best = app.game.night;
    try { localStorage.setItem(KEY, String(app.best)); } catch {}
  }
}

function drain(quiet = false) {
  for (const e of app.game.events.splice(0)) {
    view.react(e, app.game);
    if (!quiet) sound.play(e.name, e.share);
  }
}

addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  if (app.scene === 'title' || (app.scene === 'over' && app.age > AGAIN)) return start();
  if (app.scene !== 'play' || hand) return;
  hand = { id: e.pointerId, y: e.clientY, t: e.timeStamp, v: 0 };
  app.game.grab();
}, { passive: false });
addEventListener('pointermove', (e) => {
  if (!hand || hand.id !== e.pointerId) return;
  const d = view.toUnit(e.clientY - hand.y);
  hand.v = swipe(d, (e.timeStamp - hand.t) / 1000, hand.v, tick);
  hand.y = e.clientY;
  hand.t = e.timeStamp;
  if (app.scene === 'play') { app.game.pull(d, hand.v); drain(); }
}, { passive: false });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => {
  sound.unlock();
  if (!hand || hand.id !== e.pointerId) return;
  hand = null;
  app.game.release();
  drain();
});
addEventListener('touchend', () => sound.unlock());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => view.resize());

function rehearse(dt) {
  const { game } = app;
  app.demo += dt;
  game.left = 20;
  game.step(Math.min(dt, 1 / 30));
  const cat = game.cats[0];
  if (app.pose === undefined && game.light(cat, 0.06) > 0.95) { app.pose = 0; game.grab(); }
  if (app.pose !== undefined) {
    app.pose += dt;
    if (app.pose < 0.1) game.pull(dt * 950, 1500);
    else if (game.tug) game.release();
    if (app.pose > 1) app.pose = undefined;
  }
  if (game.pulled > 190) { app.game = fresh(); view.reset(app.game); app.pose = undefined; }
  drain(true);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  tick = dt;
  if (document.hidden) return;
  clock += dt;
  app.age += dt;
  if (app.scene === 'play') {
    rest += dt;
    while (rest >= STEP) {
      const before = app.game.cats.map((c) => c.phase);
      app.game.step(STEP);
      rest -= STEP;
      if (app.game.state === 'play') app.game.cats.forEach((c, i) => { if (c.phase < before[i] && !c.free) sound.breathe(c); });
    }
    drain();
    if (app.game.state === 'over' || app.game.state === 'clear') finish();
  }
  if (app.scene === 'title') rehearse(dt);
  view.draw(app.game, app.scene, dt, clock, app);
}

window.__sk = app;
window.__rule = RULE;
view.reset(app.game);
document.fonts.load('20px Jua').finally(() => requestAnimationFrame(frame));

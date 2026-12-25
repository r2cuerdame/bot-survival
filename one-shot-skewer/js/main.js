import { Game, RULE } from './core.js';
import { Sound } from './sound.js';
import { AGAIN, View } from './view.js';

const STEP = 1 / 120, KEY = 'one-shot-skewer-best', JUICE = { meat: ['#ffa650', '#ffd9a0', '#e8792f'], leek: ['#a6d873', '#f3f7dc', '#4fae4a'] };
const fixed = new URLSearchParams(location.search).get('seed');
const view = new View(document.getElementById('stage')), sound = new Sound();
const app = { scene: 'title', game: null, age: 0, best: 0, record: false, runs: 0, shots: 0, aim: null, view, sound };
let last = 0, rest = 0, clock = 0, hold = 0, finger = null, demo = 0;

try { app.best = +localStorage.getItem(KEY) || 0; } catch {}

const fresh = () => new Game(fixed === null ? (Math.random() * 2 ** 32) >>> 0 : +fixed + app.runs);
app.game = fresh();

function start() {
  app.game = fresh();
  app.runs += 1;
  app.scene = 'play';
  app.age = 0;
  app.shots = 0;
  app.record = false;
  app.aim = null;
  finger = null;
  rest = hold = 0;
  view.clear();
}

function finish() {
  app.scene = 'over';
  app.age = 0;
  app.aim = null;
  finger = null;
  if (app.game.money > app.best) {
    app.record = app.best > 0;
    app.best = app.game.money;
    try { localStorage.setItem(KEY, String(app.best)); } catch {}
  }
}

const line = (e) => Math.max(14, Math.min(RULE.wide - 14, view.toLine(e.clientX)));

addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  if (app.scene === 'title' || (app.scene === 'over' && app.age > AGAIN)) return start();
  if (app.scene === 'play' && finger === null) { finger = e.pointerId; app.aim = line(e); }
}, { passive: false });
addEventListener('pointermove', (e) => { if (e.pointerId === finger) app.aim = line(e); });
addEventListener('pointerup', (e) => {
  sound.unlock();
  if (e.pointerId !== finger) return;
  finger = null;
  app.aim = null;
  if (app.scene === 'play' && app.game.fire(line(e))) { app.shots += 1; drain(); }
});
addEventListener('pointercancel', (e) => { if (e.pointerId === finger) { finger = null; app.aim = null; } });
addEventListener('touchend', () => sound.unlock());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => view.resize());

function react(e, quiet = false) {
  const { s } = view.g, x = view.toX(e.x ?? 0);
  if (e.name === 'stab') {
    view.burst(x, view.laneY(e.lane), 7, JUICE[e.kind], 190);
    if (e.n >= 3) view.shake = Math.max(view.shake, 0.12 * e.n);
    if (!quiet) hold = 0.016 * e.n;
  }
  if (e.name === 'sell') {
    view.serve(e.got, e.x);
    view.pop = 1;
    view.note(e.n === 5 ? '다섯 개! +8,000' : `${e.n}개 +${e.won.toLocaleString('en-US')}`, x, view.laneY(4) - 18 * s, e.n > 3 ? '#ffd34d' : '#ffffff', 22 + e.n * 4);
    if (e.n > 3) view.burst(x, view.laneY(2), 16, ['#ffd34d', '#ffffff', '#ff8a4a'], 330);
  }
  if (e.name === 'miss') { view.scatter(e.got, e.x); view.note(e.n ? '하나는 못 팔아' : '허탕!', x, view.laneY(3), '#ffe0c0', 27); }
  if (e.name === 'snap') { view.scatter([...e.got, e.kind], e.x); view.note(`뚝! ${e.kind === 'meat' ? '닭 다음 또 닭' : '파 다음 또 파'}`, x, view.laneY(e.lane) - 30 * s, '#ff9a80', 31); view.shake = 1; }
  if (e.name === 'cat') { const lane = app.game.lanes[e.lane]; view.scatter(e.got, e.x); view.steal(e.lane, e.at, lane.dir); view.note('고양이가 채 갔다!', x, view.laneY(e.lane) - 34 * s, '#ffe45c', 31); view.shake = 0.8; }
  if (!quiet) sound.play(e.name, e.n);
}

function drain(quiet) {
  for (const e of app.game.events.splice(0)) react(e, quiet);
}

function rehearse(dt) {
  const { game } = app;
  demo += dt;
  game.time = RULE.time;
  if (app.aim === null && demo > 0.8 && !game.shot) { const best = game.spot(0.5, 3); if (best.n >= 4 || (best.n >= 3 && demo > 2)) { app.aim = best.x; demo = 0; } }
  else if (app.aim !== null && demo >= 0.5) { game.fire(app.aim); app.aim = null; demo = 0; }
  game.step(Math.min(dt, 1 / 30));
  if (game.state !== 'play' || game.money > 9000) { app.game = fresh(); app.aim = null; }
  drain(true);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (document.hidden) return;
  clock += dt;
  app.age += dt;
  if (app.scene === 'play') {
    const { game } = app, before = Math.ceil(game.time);
    if (hold > 0) hold -= dt;
    else rest += dt;
    while (rest >= STEP && hold <= 0 && game.state === 'play') { game.step(STEP); rest -= STEP; drain(); }
    if (before <= 10 && Math.ceil(game.time) < before) sound.play('tick');
    if (game.state !== 'play') finish();
  }
  if (app.scene === 'title') rehearse(dt);
  view.draw(app.game, app.scene, dt, clock, app);
}

window.__sk = app;
window.__rule = RULE;
document.fonts.load('20px Jua').finally(() => requestAnimationFrame(frame));

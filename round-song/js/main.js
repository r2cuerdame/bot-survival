import { APEX, BAR, answer, createRun } from './core.js';
import { STAGES } from './stages.js';
import { Clock, Sound } from './audio.js';
import { Scene } from './scene.js';

const $ = (id) => document.getElementById(id);
const scene = new Scene($('view'));
const LAG = 0.03;
const DEMO = 11;
const SAVE = 'round-song';
let cleared = [];
try {
  cleared = JSON.parse(localStorage.getItem(SAVE)) || [];
} catch {
  cleared = [];
}
const game = { mode: 'title', stage: STAGES[1], run: null, t: 0, sound: null, clock: null, echoes: [], tries: 0, frames: [] };
let since = 0;
let before = 0;
let demo = [];

const buzz = (p) => navigator.vibrate?.(p);

function setMode(mode) {
  game.mode = mode;
  since = performance.now();
  document.body.dataset.mode = mode;
}

function rewind() {
  game.run = createRun(game.stage, 0);
  demo = answer(game.stage);
  perform(DEMO);
}

function perform(t) {
  while (demo.length && demo[0] <= t) {
    game.run.advance(demo[0]);
    game.run.tap(demo.shift());
  }
  game.run.advance(t);
}

function home() {
  game.sound?.stop();
  game.stage = STAGES[1];
  rewind();
  setMode('title');
  const open = STAGES.find((s) => !cleared.includes(s.id)) || STAGES[0];
  $('start').dataset.stage = open.id;
  $('picks').replaceChildren(...STAGES.map((s) => {
    const b = document.createElement('button');
    b.textContent = s.id;
    b.dataset.stage = s.id;
    b.setAttribute('aria-label', `${s.id}판 ${s.name}`);
    b.classList.toggle('done', cleared.includes(s.id));
    b.classList.toggle('now', s === open);
    return b;
  }));
}

function begin(id, wait) {
  if (!game.sound) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    game.sound = new Sound(ctx);
    game.clock = new Clock(ctx);
  }
  const { ctx } = game.sound;
  if (ctx.state !== 'running') ctx.resume();
  game.stage = STAGES[id - 1];
  game.run = createRun(game.stage, -wait);
  game.zero = ctx.currentTime + 0.12 + (wait * 60) / game.stage.bpm;
  game.sound.begin(game.stage, game.zero);
  game.sound.fill(ctx.currentTime + 0.2, -wait * 2);
  game.echoes = [];
  game.t = -wait;
  $('label').textContent = `${id}판 ${game.stage.name}`;
  $('hint').textContent = game.stage.rule;
  $('bar').style.transform = 'scaleX(0)';
  setMode('play');
}

function pick(id) {
  game.tries = 1;
  begin(id, BAR * 2);
}

function retry() {
  game.tries += 1;
  begin(game.stage.id, BAR);
}

const REASONS = {
  'me/log': '통나무에 걸렸다. 흰 세모 위에서 탭',
  'me/spike': '가시에 찔렸다. 가시 밑에서는 뛰지 않기',
  'echo/log': '그림자가 걸렸다.\n아래 줄 통나무도 내가 지나갈 때 탭',
  'echo/spike': '그림자가 찔렸다.\n아래 줄에 가시가 있어도 뛰지 않기',
};

function onEvent(type, item) {
  if (type === 'doom' && game.mode === 'play') {
    game.sound.warn();
    buzz(25);
  }
  if (type === 'fail') {
    game.sound.bonk(item.lane);
    buzz([70, 40, 30]);
    scene.shake = 9;
    const me = item.lane === 'me';
    scene.burst(me ? scene.meX : scene.shX, me ? scene.topY - 30 : scene.lowY - 30, ['#ff3b4e', '#fff3d6', '#ffd45c'], 16, 1.5);
    $('head').textContent = `${Math.min(99, Math.floor((Math.max(0, game.run.fail.t) / game.run.end) * 100))}%`;
    $('why').textContent = REASONS[`${item.lane}/${item.kind}`];
    $('hint').textContent = '아무 데나 탭하면 바로 다시';
    setMode('fail');
  }
  if (type === 'clear') {
    const { id } = game.stage;
    if (!cleared.includes(id)) cleared.push(id);
    try {
      localStorage.setItem(SAVE, JSON.stringify(cleared));
    } catch {}
    const goal = answer(game.stage);
    const gap = goal.map((c) => Math.min(...game.run.jumps.map((j) => Math.abs(j - c))));
    const ms = Math.round((gap.reduce((a, b) => a + b, 0) / gap.length) * (60000 / game.stage.bpm));
    $('head').textContent = id === 1 ? '그림자가 깼다!' : id === 3 ? '합창 완성!' : '둘이 불렀다!';
    $('why').textContent = `${game.tries}번째 도전에 완주. 박자 오차 평균 ${ms}ms`;
    $('next').hidden = id === STAGES.length;
    for (let i = 0; i < 5; i += 1) scene.burst(scene.w * (0.1 + i * 0.2), scene.topY, ['#fff3d6', '#2356e8', '#12a08a', '#ff5a6b'], 12, 3.2, 1.4);
    buzz([20, 40, 20, 40, 60]);
    setMode('clear');
  }
}

function tapAt(ms) {
  const { run } = game;
  const beat = (game.clock.at(ms) - game.zero) * (game.stage.bpm / 60);
  if (beat < -0.6) return;
  const start = run.tap(beat);
  if (start === null) return;
  game.sound.tap(start);
  buzz(8);
  scene.burst(scene.meX, scene.topY, ['#ffdf9a', '#fff3d6'], 6, 0.6);
  scene.ring(scene.meX, scene.lowY, '#ff8a5c', 0.5);
  if (game.stage.echo) game.echoes.push(start + BAR);
}

function press(e) {
  if (e.target.closest?.('button')) return;
  e.preventDefault();
  const now = performance.now();
  if (game.mode === 'play' && game.clock.offset !== null) {
    const at = e.timeStamp > now - 150 && e.timeStamp <= now ? e.timeStamp : now;
    tapAt(at);
  } else if ((game.mode === 'fail' || game.mode === 'paused') && now - since > 320) retry();
}

function frame(ms) {
  const dt = Math.min(0.05, (ms - before) / 1000 || 0.016);
  if (before && game.mode === 'play') game.frames.push(ms - before);
  before = ms;
  const { stage } = game;
  let { run } = game;
  if (game.mode === 'title') {
    game.t = (((ms - since) / 1000) * stage.bpm) / 60 + DEMO;
    if (game.t > stage.bars.length * BAR + 3) {
      since = ms;
      game.t = DEMO;
      rewind();
    }
    perform(game.t);
  } else if (game.mode === 'play') {
    game.clock.update(performance.now());
    if (game.clock.offset !== null) {
      const heard = Math.max(game.clock.at(ms), 0);
      game.t = Math.max(game.t, (heard - game.zero) * (stage.bpm / 60));
      game.sound.fill(game.sound.ctx.currentTime + 0.25);
      while (game.echoes.length && game.echoes[0] <= game.t) {
        game.echoes.shift();
        scene.ring(scene.shX, scene.lowY - 40 * scene.k, '#ffd45c', 0.9);
      }
      run.advance(game.t - (LAG * stage.bpm) / 60, onEvent);
      $('bar').style.transform = `scaleX(${Math.min(1, Math.max(0, game.t / run.end))})`;
    }
  } else if (game.mode === 'clear') {
    game.t += (dt * stage.bpm) / 60;
  }
  run = game.run;
  const t = run.fail ? run.fail.t : game.t;
  scene.draw(run, t, { dt, ms, count: game.mode === 'play', awake: game.mode === 'clear', party: game.mode === 'clear' });
  requestAnimationFrame(frame);
}

addEventListener('pointerdown', press, { passive: false });
addEventListener('keydown', (e) => {
  if (e.repeat || (e.code !== 'Space' && e.code !== 'ArrowUp')) return;
  if (game.mode === 'title' || game.mode === 'clear') return;
  press(e);
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => scene.resize());
document.addEventListener('visibilitychange', () => {
  const { sound } = game;
  if (!sound) return;
  if (document.hidden) {
    if (game.mode === 'play') {
      sound.stop(0.02);
      $('head').textContent = '잠깐 쉼';
      $('why').textContent = '';
      $('hint').textContent = '탭하면 처음부터 다시';
      setMode('paused');
    }
    sound.ctx.suspend();
  } else {
    game.clock.offset = null;
    sound.ctx.resume();
  }
});
$('start').addEventListener('click', (e) => pick(+e.currentTarget.dataset.stage));
$('picks').addEventListener('click', (e) => e.target.dataset.stage && pick(+e.target.dataset.stage));
$('again').addEventListener('click', () => pick(game.stage.id));
$('next').addEventListener('click', () => pick(game.stage.id + 1));
$('home').addEventListener('click', home);

window.roundSong = Object.assign(game, { scene, answer: () => answer(game.stage), APEX });
home();
await Promise.all([document.fonts.load('20px Display', '돌림노래'), document.fonts.load('16px Body', '박자')]).catch(() => {});
document.body.classList.add('ready');
requestAnimationFrame(frame);

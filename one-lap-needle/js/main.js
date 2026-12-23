import { createAudio, warm } from '../../shared-audio/js/index.js';
import { bake, createMusic } from '../../one-lap-grow/js/music.js';
import { SLOT } from '../../one-lap-grow/js/core.js';
import { NOTES, split, slotAt, tapTime, noteTime, reader, CYCLE, PLAY } from './course.js';
import { createStage } from './draw.js';

const LEAD = 8;
const PICK = 'b';
const stage = createStage(document.getElementById('stage'));
const audio = createAudio({ theme: 'paper', musicDb: -3, sfxDb: -4, uiDb: -10, latencyKey: 'oneLapNeedle.latency' });
const ask = new URLSearchParams(location.search);
const sec = () => performance.now() / 1000;
const speaker = document.getElementById('sound');
const keys = [...document.querySelectorAll('[data-view]')];
const view = { c: -LEAD, view: ['a', 'b', 'c'].includes(ask.get('view')) ? ask.get('view') : PICK, arm: ask.get('arm') === 'right' ? 'right' : 'left', now: 0, dt: 0, kick: 0, still: false };

let t0 = sec() + LEAD * SLOT;
let gap = 0;
let music = null;
let score = null;
let mode = 'silent';
let last = sec();
let seen = -1;
let rung = -1;

const live = () => audio.context && audio.context.state === 'running';

function clock() {
  const p = sec();
  if (!live()) return p + gap;
  const raw = audio.now() - audio.latency() - p;
  if (Math.abs(raw - gap) > 0.06) {
    t0 += raw - gap;
    gap = raw;
    if (mode === 'on') play();
  } else gap += (raw - gap) * 0.08;
  return p + gap;
}

function play() {
  if (!music || !live()) return;
  music.stop(0.05);
  score = reader(t0);
  const from = t0 + Math.ceil(slotAt(audio.now() + 0.08, t0)) * SLOT;
  music.start(score, from, 0);
  rung = Math.ceil(slotAt(from, t0)) - 1;
  mode = 'on';
}

function show(name) {
  if (name === view.view) return;
  if (name === 'a' || view.view === 'a') stage.cut(sec());
  view.view = name;
  mark();
}

function mark() {
  for (const b of keys) b.setAttribute('aria-pressed', String(b.dataset.view === view.view));
  speaker.setAttribute('aria-pressed', String(mode === 'on'));
  speaker.textContent = mode === 'on' ? '소리 끄기' : '소리 켜기';
}

function ring() {
  if (mode !== 'on') return;
  const c = slotAt(audio.now() + 0.14, t0);
  const { cycle } = split(c);
  for (const n of NOTES) {
    const k = cycle * CYCLE + n.k;
    if (k <= rung || k > c) continue;
    rung = k;
    music.heap(n.slot, tapTime(n, cycle, t0), 1);
  }
}

function frame() {
  const now = sec();
  view.dt = Math.min(0.05, now - last);
  view.now = last = now;
  const t = clock();
  view.c = slotAt(t, t0);
  if (mode === 'wait' && music && live()) {
    play();
    mark();
  }
  if (mode === 'on') {
    music.tick();
    ring();
  }
  const beat = (((view.c / 2) % 1) + 1) % 1;
  view.kick = Math.pow(1 - beat, 3);
  const { cycle, m } = split(view.c);
  for (const n of NOTES) {
    const k = cycle * CYCLE + n.k;
    if (k <= seen || t < noteTime(n, cycle, t0)) continue;
    seen = k;
    if (m < PLAY + 2) stage.burst();
  }
  stage.render(view);
  requestAnimationFrame(frame);
}

for (const b of keys) b.addEventListener('click', () => show(b.dataset.view));
speaker.addEventListener('click', () => {
  if (mode === 'on') {
    mode = 'silent';
    music.stop();
  } else {
    audio.unlock();
    mode = 'wait';
  }
  mark();
});
addEventListener('keydown', (e) => {
  const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (i >= 0) show('abc'[i]);
});
addEventListener('resize', () => stage.resize());
addEventListener('contextmenu', (e) => e.preventDefault());

async function boot() {
  await document.fonts.load('40px Jua', '홈').catch(() => {});
  stage.resize();
  mark();
  requestAnimationFrame(frame);
  audio.attachUnlock(document, () => warm(audio));
  const bank = await bake();
  audio.prepare();
  music = createMusic(audio, bank);
  globalThis.__oneLapNeedleProbe?.({ stage, audio, music, view, clock, show, start: () => t0, mode: () => mode });
}
boot();

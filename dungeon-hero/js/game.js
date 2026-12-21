import { parseLevel, stepEx, isWin, DIRS } from './core.js';
import { solveBFS } from './solver.js';
import { LEVELS } from './levels.js';
import { generate } from './gen.js';
import { fireSound, haptic, EVENT_SOUND } from './sound.js';

const ELEM_NAME = { F: '불', W: '물', L: '풀' };
const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const assetOk = new Map();
let manifest = new Set();

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`dh.${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`dh.${k}`, JSON.stringify(v)); } catch {} },
};

let pack = LEVELS.slice();
let genSeed = store.get('genSeed', 20261222);
let index = Math.min(store.get('index', 0), pack.length - 1);
let lv;
let state;
let history = [];
let movesUsed = 0;
let hintUsed = false;
let busy = false;
let queued = null;
let cell = 48;
let ents = new Map();
let heroEl;

function probeAsset(key) {
  if (!manifest.has(key) || assetOk.has(key)) return;
  assetOk.set(key, false);
  const img = new Image();
  img.onload = () => { assetOk.set(key, true); document.querySelectorAll(`[data-key="${key}"]`).forEach(applySkin); };
  img.src = `assets/${key}.webp`;
}

function applySkin(el) {
  const key = el.dataset.key;
  probeAsset(key);
  if (assetOk.get(key)) {
    el.classList.add('skinned');
    el.style.backgroundImage = `url(assets/${key}.webp)`;
  }
}

function place(el, p) {
  const x = p % lv.w;
  const y = (p / lv.w) | 0;
  el.style.transform = `translate(${x * cell}px, ${y * cell}px)`;
}

function makeEnt(cls, key, p, label) {
  const el = document.createElement('div');
  el.className = `ent ${cls}`;
  el.dataset.key = key;
  if (label) el.innerHTML = `<span>${label}</span>`;
  place(el, p);
  applySkin(el);
  boardEl.appendChild(el);
  return el;
}

function runeEl(r) {
  return makeEnt(`rune e${r.e}`, `rune_${r.e.toLowerCase()}${r.lv}`, r.p, r.lv);
}

function layout() {
  const maxW = Math.min(window.innerWidth, 480) * 0.92;
  const maxH = window.innerHeight - 250;
  cell = Math.max(28, Math.floor(Math.min(maxW / lv.w, maxH / lv.h)));
  boardEl.style.width = `${cell * lv.w}px`;
  boardEl.style.height = `${cell * lv.h}px`;
  boardEl.style.setProperty('--cell', `${cell}px`);
}

function build() {
  boardEl.innerHTML = '';
  ents = new Map();
  layout();
  for (let p = 0; p < lv.w * lv.h; p++) {
    const key = lv.wall[p] ? 'wall' : p === lv.exit ? 'exit' : lv.prism[p] ? 'prism' : 'floor';
    makeEnt(`tile ${key}`, key, p);
  }
  lv.mons.forEach((m, i) => {
    if ((state.alive >> i) & 1) ents.set(`m${m.p}`, makeEnt(`mon e${m.e}`, `mon_${m.e}${m.lv}`, m.p, m.lv));
  });
  for (const r of state.runes) ents.set(`r${r.p}`, runeEl(r));
  heroEl = makeEnt('hero', 'hero', state.hp);
  syncHero();
  hud();
}

function syncHero() {
  heroEl.classList.remove('eF', 'eW', 'eL');
  if (state.he) heroEl.classList.add(`e${state.he}`);
  heroEl.innerHTML = `<span>${state.hl || ''}</span>`;
  place(heroEl, state.hp);
}

function hud() {
  const left = lv.par - movesUsed;
  $('moves').textContent = left;
  $('moves').classList.toggle('low', left <= 3);
  $('lvname').textContent = `${lv.id.startsWith('g') ? '∞' : index + 1}. ${lv.name}`;
  const held = $('held');
  held.className = `held ${state.he ? `e${state.he}` : ''}`;
  held.textContent = state.he ? `${ELEM_NAME[state.he]} ${state.hl}` : '빈손';
  let n = 0;
  for (let i = 0; i < lv.mons.length; i++) if ((state.alive >> i) & 1) n++;
  $('mons').textContent = n;
  $('hint').disabled = hintUsed;
}

function loadLevel(i) {
  index = i;
  store.set('index', i);
  lv = parseLevel(pack[i]);
  state = lv.start;
  history = [];
  movesUsed = 0;
  hintUsed = false;
  $('overlay').hidden = true;
  build();
}

function animateEvents(events, prev) {
  for (const ev of events) {
    if (ev.t === 'push') {
      const el = ents.get(`r${ev.from}`);
      ents.delete(`r${ev.from}`);
      if (el) { place(el, ev.to); ents.set(`r${ev.to}`, el); }
    } else if (ev.t === 'merge') {
      const from = prev.hp + (ev.at - prev.hp) / 2;
      for (const k of [`r${from}`, `r${ev.at}`]) {
        const el = ents.get(k);
        if (el) { ents.delete(k); place(el, ev.at); el.classList.add('vanish'); setTimeout(() => el.remove(), 220); }
      }
    } else if (ev.t === 'absorb') {
      const el = ents.get(`r${ev.at}`);
      if (el) { ents.delete(`r${ev.at}`); el.classList.add('vanish'); setTimeout(() => el.remove(), 220); }
    } else if (ev.t === 'defeat') {
      const el = ents.get(`m${ev.at}`);
      if (el) { ents.delete(`m${ev.at}`); el.classList.add('die'); setTimeout(() => el.remove(), 320); }
      heroEl.classList.add('strike');
      setTimeout(() => heroEl.classList.remove('strike'), 200);
      haptic('defeat');
    }
    if (EVENT_SOUND[ev.t]) fireSound(EVENT_SOUND[ev.t], ev);
  }
  for (const r of state.runes) {
    const k = `r${r.p}`;
    let el = ents.get(k);
    const fresh = !el;
    if (fresh) { el = runeEl(r); ents.set(k, el); }
    el.className = `ent rune e${r.e}${fresh ? ' pop' : ''}`;
    el.dataset.key = `rune_${r.e.toLowerCase()}${r.lv}`;
    el.innerHTML = `<span>${r.lv}</span>`;
    applySkin(el);
  }
}

function bump(dir, res) {
  const [dx, dy] = DIRS[dir];
  heroEl.style.setProperty('--bx', `${dx * cell * 0.18}px`);
  heroEl.style.setProperty('--by', `${dy * cell * 0.18}px`);
  heroEl.classList.remove('bump');
  void heroEl.offsetWidth;
  heroEl.classList.add('bump');
  haptic('bump');
  if (res.reason === 'weak') toast(`공격력 ${res.pow} / 필요 ${res.need}`);
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1100);
}

function move(dir) {
  if (busy) { queued = dir; return; }
  if (!$('overlay').hidden) return;
  if (movesUsed >= lv.par) { endCheck(); return; }
  const res = stepEx(lv, state, dir);
  if (!res.ok) { bump(dir, res); return; }
  const prev = state;
  history.push({ state, movesUsed });
  state = res.state;
  movesUsed++;
  busy = true;
  animateEvents(res.events, prev);
  syncHero();
  hud();
  setTimeout(() => {
    busy = false;
    endCheck();
    if (queued) { const q = queued; queued = null; move(q); }
  }, 130);
}

function endCheck() {
  if (isWin(lv, state)) {
    fireSound('S7', { level: lv.id, moves: movesUsed });
    haptic('clear');
    const best = store.get('cleared', {});
    best[lv.id] = true;
    store.set('cleared', best);
    showOverlay('클리어!', `${movesUsed} / ${lv.par} 수`, true);
  } else if (movesUsed >= lv.par) {
    showOverlay('턴이 다 떨어졌다', '되돌리기나 다시 하기', false);
  }
}

function showOverlay(title, sub, win) {
  $('ovTitle').textContent = title;
  $('ovSub').textContent = sub;
  $('ovNext').hidden = !win;
  $('ovUndo').hidden = win;
  $('overlay').hidden = false;
}

function undo() {
  const h = history.pop();
  if (!h) return;
  state = h.state;
  movesUsed = h.movesUsed;
  $('overlay').hidden = true;
  build();
}

function hint() {
  if (hintUsed) return;
  const sub = { ...lv, start: state };
  const r = solveBFS(sub, { maxStates: 200000, sigCap: 1 });
  if (!r.solvable || r.min > lv.par - movesUsed) { toast('여기서는 길이 없다 — 되돌려 보자'); return; }
  hintUsed = true;
  hud();
  const arrow = { U: '↑', D: '↓', L: '←', R: '→' }[r.path[0]];
  toast(`다음 수 ${arrow}`);
}

function nextLevel() {
  if (index + 1 < pack.length) { loadLevel(index + 1); return; }
  const g = generate(genSeed, 1, { minPar: 10, maxPar: 28, maxTries: 600 });
  genSeed += g.tried + 1;
  store.set('genSeed', genSeed);
  if (!g.levels.length) { toast('생성 실패 — 다시 눌러 보자'); return; }
  pack.push(g.levels[0]);
  loadLevel(pack.length - 1);
}

const KEYMAP = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.key]) { e.preventDefault(); move(KEYMAP[e.key]); }
  else if (e.key === 'z' || e.key === 'Backspace') undo();
  else if (e.key === 'r') loadLevel(index);
fetch('assets/manifest.json')
  .then((r) => (r.ok ? r.json() : []))
  .then((keys) => { manifest = new Set(keys); document.querySelectorAll('.ent').forEach(applySkin); })
  .catch(() => {});
});

let touch = null;
const stage = $('stage');
stage.addEventListener('pointerdown', (e) => { touch = { x: e.clientX, y: e.clientY }; });
stage.addEventListener('pointerup', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x;
  const dy = e.clientY - touch.y;
  touch = null;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < 24) return;
  if (ax >= ay * 1.3) move(dx > 0 ? 'R' : 'L');
  else if (ay >= ax * 1.3) move(dy > 0 ? 'D' : 'U');
});
stage.addEventListener('pointercancel', () => { touch = null; });
stage.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

$('undo').onclick = undo;
$('reset').onclick = () => loadLevel(index);
fetch('assets/manifest.json')
  .then((r) => (r.ok ? r.json() : []))
  .then((keys) => { manifest = new Set(keys); document.querySelectorAll('.ent').forEach(applySkin); })
  .catch(() => {});
$('hint').onclick = hint;
$('prev').onclick = () => index > 0 && loadLevel(index - 1);
$('next').onclick = nextLevel;
$('ovNext').onclick = nextLevel;
$('ovUndo').onclick = undo;
$('ovReset').onclick = () => loadLevel(index);
fetch('assets/manifest.json')
  .then((r) => (r.ok ? r.json() : []))
  .then((keys) => { manifest = new Set(keys); document.querySelectorAll('.ent').forEach(applySkin); })
  .catch(() => {});
window.addEventListener('resize', () => build());

window.DungeonHero = { move, undo, get state() { return state; }, get level() { return lv; }, get moves() { return movesUsed; }, loadLevel, nextLevel, LEVELS };
loadLevel(index);
fetch('assets/manifest.json')
  .then((r) => (r.ok ? r.json() : []))
  .then((keys) => { manifest = new Set(keys); document.querySelectorAll('.ent').forEach(applySkin); })
  .catch(() => {});

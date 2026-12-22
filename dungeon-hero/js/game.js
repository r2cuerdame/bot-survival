import { parseLevel, stepEx, isWin, DIRS, REVIVE_TURNS } from './core.js';
import { solveBFS } from './solver.js';
import { LEVELS } from './levels.js';
import { generate } from './gen.js';
import { fireSound, haptic, EVENT_SOUND } from './sound.js';

const ELEM_NAME = { F: '불', W: '물', L: '풀' };
const CLEAR_LINES = [
  '다음 방도 맡겨 둬.',
  '검은 한 번 쓰면 끝. 그러니까 잘 골라야지.',
  '뼈다귀는 상자 밑이 제일 조용하더라.',
  '불은 풀을, 풀은 물을, 물은 불을. 외웠어?',
  '프리즘을 지나면 손에 든 것도 바뀌어.',
  '같은 검 둘이면 하나로. 더 세게.',
];
const $ = (id) => document.getElementById(id);
const boardEl = $('board');
const fxEl = $('fx');
const assetFile = new Map();
const assetOk = new Map();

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
let heroFace = 1;
let lastHeld = 'F';

function probeAsset(key) {
  const file = assetFile.get(key);
  if (!file || assetOk.has(key)) return;
  assetOk.set(key, false);
  const img = new Image();
  img.onload = () => { assetOk.set(key, true); document.querySelectorAll(`[data-key="${key}"]`).forEach(applySkin); };
  img.src = `assets/${file}`;
}

function applySkin(el) {
  const key = el.dataset.key;
  if (!key) return;
  probeAsset(key);
  if (assetOk.get(key)) {
    el.classList.add('skinned');
    el.style.backgroundImage = `url(assets/${assetFile.get(key)})`;
    el.style.setProperty('--img', `url(assets/${assetFile.get(key)})`);
  } else {
    el.classList.remove('skinned');
    el.style.backgroundImage = '';
    el.style.removeProperty('--img');
  }
}

function xy(p) { return [p % lv.w, (p / lv.w) | 0]; }

function place(el, p) {
  const [x, y] = xy(p);
  el.style.transform = `translate(${x * cell}px, ${y * cell}px)`;
  el.style.zIndex = String(10 + y);
}

function makeEnt(cls, key, p, label) {
  const el = document.createElement('div');
  el.className = `ent ${cls}`;
  el.dataset.key = key;
  if (label !== undefined && label !== null) el.innerHTML = `<span>${label}</span>`;
  place(el, p);
  applySkin(el);
  boardEl.appendChild(el);
  return el;
}

function runeEl(r) {
  return makeEnt(`rune e${r.e}`, `rune_${r.e.toLowerCase()}${r.lv}`, r.p, r.lv);
}

function monEl(m) {
  const el = makeEnt(`mon e${m.e}${m.sk ? ' skel' : ''}`, `mon_${m.e}${m.lv}`, m.p, m.lv);
  if (m.sk) el.insertAdjacentHTML('beforeend', `<i class="lvb">${m.lv}</i>`);
  return el;
}

function layout() {
  const app = $('app');
  const maxW = Math.min(app.clientWidth, 480) - 48;
  const maxH = $('stage').clientHeight - 28;
  cell = Math.max(28, Math.floor(Math.min(maxW / lv.w, maxH / lv.h)));
  boardEl.style.width = `${cell * lv.w}px`;
  boardEl.style.height = `${cell * lv.h}px`;
  document.documentElement.style.setProperty('--cell', `${cell}px`);
}

function tileKey(p) {
  return lv.wall[p] ? 'wall' : p === lv.exit ? 'exit' : lv.prism[p] ? 'prism' : 'floor';
}

function build() {
  boardEl.innerHTML = '';
  ents = new Map();
  layout();
  for (let p = 0; p < lv.w * lv.h; p++) {
    const key = tileKey(p);
    const el = makeEnt(`tile ${key}`, key, p);
    el.style.zIndex = key === 'wall' ? String(9 + xy(p)[1]) : '1';
    if (key === 'floor') el.style.setProperty('--shade', String(((p * 37) % 7) / 40));
    if (key === 'wall' && !lv.wall[p + lv.w] && p + lv.w < lv.w * lv.h) el.classList.add('face');
  }
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
    const p = y * lv.w + x;
    if (lv.wall[p] && (x * 7 + y * 3) % 11 === 0 && y < lv.h - 1 && !lv.wall[p + lv.w]) {
      const t = document.createElement('div');
      t.className = 'torch';
      t.style.transform = `translate(${x * cell}px, ${y * cell}px)`;
      boardEl.appendChild(t);
    }
  }
  lv.mons.forEach((m, i) => {
    if ((state.alive >> i) & 1) ents.set(`m${m.p}`, monEl(m));
  });
  for (const b of state.bones) ents.set(`b${lv.mons[b.i].p}`, bonesEl(b));
  for (const r of state.runes) ents.set(`r${r.p}`, runeEl(r));
  for (const c of state.crates) ents.set(`c${c}`, makeEnt('crate', 'crate', c));
  heroEl = makeEnt('hero', 'hero', state.hp);
  heroEl.innerHTML = '<b class="hb"></b><em class="held-w"></em><span></span>';
  syncHero();
  hud();
}

function bonesEl(b) {
  const p = lv.mons[b.i].p;
  const el = makeEnt('bones', 'bones', p);
  el.innerHTML = `<i class="cd">${REVIVE_TURNS - b.t}</i>`;
  return el;
}

function syncHero() {
  heroEl.classList.remove('eF', 'eW', 'eL');
  const key = state.he ? `hero_${state.he.toLowerCase()}` : 'hero';
  if (assetFile.has(key)) heroEl.dataset.key = key;
  else heroEl.dataset.key = 'hero';
  applySkin(heroEl);
  if (state.he) { heroEl.classList.add(`e${state.he}`); lastHeld = state.he; }
  const w = heroEl.querySelector('.held-w');
  const span = heroEl.querySelector('span');
  span.textContent = state.hl || '';
  if (state.he) {
    const k = `rune_${state.he.toLowerCase()}${state.hl}`;
    w.dataset.key = k;
    w.hidden = false;
    applySkin(w);
  } else {
    w.hidden = true;
  }
  heroEl.style.setProperty('--face', String(heroFace));
  place(heroEl, state.hp);
  heroEl.style.zIndex = String(11 + xy(state.hp)[1]);
  const [cx, cy] = cellCenter(state.hp);
  boardEl.style.setProperty('--lx', `${cx}px`);
  boardEl.style.setProperty('--ly', `${cy - cell * 0.3}px`);
}

function hud() {
  const left = lv.par - movesUsed;
  $('moves').textContent = left;
  $('moves').classList.toggle('low', left <= 3);
  $('candle').style.setProperty('--life', String(Math.max(0, left) / lv.par));
  $('lvnum').textContent = lv.id.startsWith('g') ? '∞' : String(index + 1).padStart(2, '0');
  $('lvname').textContent = lv.name;
  const held = $('held');
  held.className = `slot ${state.he ? `e${state.he}` : 'empty'}`;
  const k = state.he ? `rune_${state.he.toLowerCase()}${state.hl}` : '';
  held.dataset.key = k;
  held.innerHTML = state.he ? `<span>${ELEM_NAME[state.he]} ${state.hl}</span>` : '<span>빈손</span>';
  if (k) applySkin(held); else { held.classList.remove('skinned'); held.style.backgroundImage = ''; }
  let n = 0;
  for (let i = 0; i < lv.mons.length; i++) if ((state.alive >> i) & 1) n++;
  $('mons').textContent = n;
  $('monsBox').classList.toggle('done', n === 0);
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
  heroFace = 1;
  $('overlay').hidden = true;
  $('cutin').hidden = true;
  build();
  boardEl.classList.remove('enter');
  void boardEl.offsetWidth;
  boardEl.classList.add('enter');
  const def = pack[i];
  const seen = store.get('tips', {});
  if (def.tip && !seen[def.id]) {
    seen[def.id] = 1;
    store.set('tips', seen);
    showTip(def);
  }
}

function showTip(def) {
  $('tipText').textContent = def.tip;
  $('tipArt').innerHTML = '';
  const keys = /해골/.test(def.tip) ? ['mon_K1', 'bones', 'crate'] : ['crate'];
  for (const k of keys) {
    const d = document.createElement('div');
    d.className = 'tipimg';
    d.dataset.key = k;
    applySkin(d);
    $('tipArt').appendChild(d);
  }
  $('tip').hidden = false;
}

function cellCenter(p) {
  const [x, y] = xy(p);
  return [(x + 0.5) * cell, (y + 0.5) * cell];
}

function burst(p, cls, n = 8) {
  const [cx, cy] = cellCenter(p);
  for (let i = 0; i < n; i++) {
    const d = document.createElement('i');
    d.className = `pt ${cls}`;
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    const r = cell * (0.45 + Math.random() * 0.35);
    d.style.left = `${cx}px`;
    d.style.top = `${cy}px`;
    d.style.setProperty('--dx', `${Math.cos(a) * r}px`);
    d.style.setProperty('--dy', `${Math.sin(a) * r}px`);
    fxEl.appendChild(d);
    setTimeout(() => d.remove(), 600);
  }
}

function fxAt(p, cls, ms = 450) {
  const [cx, cy] = cellCenter(p);
  const d = document.createElement('i');
  d.className = `fx1 ${cls}`;
  d.style.left = `${cx}px`;
  d.style.top = `${cy}px`;
  fxEl.appendChild(d);
  setTimeout(() => d.remove(), ms);
}

function float(p, text, cls = '') {
  const [cx, cy] = cellCenter(p);
  const d = document.createElement('b');
  d.className = `float ${cls}`;
  d.textContent = text;
  d.style.left = `${cx}px`;
  d.style.top = `${cy - cell * 0.3}px`;
  fxEl.appendChild(d);
  setTimeout(() => d.remove(), 800);
}

function shake(px = 6) {
  const s = $('stage');
  s.style.setProperty('--sh', `${px}px`);
  s.classList.remove('shake');
  void s.offsetWidth;
  s.classList.add('shake');
}

function animateEvents(events, prev) {
  for (const ev of events) {
    if (ev.t === 'push') {
      const el = ents.get(`r${ev.from}`);
      ents.delete(`r${ev.from}`);
      if (el) { place(el, ev.to); ents.set(`r${ev.to}`, el); }
    } else if (ev.t === 'shove') {
      const el = ents.get(`c${ev.from}`);
      ents.delete(`c${ev.from}`);
      if (el) { place(el, ev.to); ents.set(`c${ev.to}`, el); el.classList.remove('thud'); void el.offsetWidth; el.classList.add('thud'); }
      burst(ev.to, 'dust', 5);
    } else if (ev.t === 'crush') {
      const m = ents.get(`m${ev.at}`) || ents.get(`b${ev.at}`);
      if (m) { ents.delete(`m${ev.at}`); ents.delete(`b${ev.at}`); m.classList.add('flat'); setTimeout(() => m.remove(), 380); }
      setTimeout(() => { burst(ev.at, 'bone', 10); fxAt(ev.at, 'ring'); float(ev.at, 'CRUSH!', 'crush'); }, 90);
      shake(9);
      haptic('defeat');
    } else if (ev.t === 'merge') {
      const from = prev.hp + (ev.at - prev.hp) / 2;
      for (const k of [`r${from}`, `r${ev.at}`]) {
        const el = ents.get(k);
        if (el) { ents.delete(k); place(el, ev.at); el.classList.add('vanish'); setTimeout(() => el.remove(), 220); }
      }
      setTimeout(() => { fxAt(ev.at, `flash e${ev.e}`); burst(ev.at, `spark e${ev.e}`, 10); float(ev.at, `LV ${ev.lv}`, `e${ev.e}`); }, 110);
    } else if (ev.t === 'absorb') {
      const el = ents.get(`r${ev.at}`);
      if (el) { ents.delete(`r${ev.at}`); el.classList.add('vanish'); setTimeout(() => el.remove(), 220); }
      fxAt(ev.at, `flash e${ev.e}`);
    } else if (ev.t === 'convert') {
      fxAt(ev.at, 'prismfx', 520);
    } else if (ev.t === 'defeat') {
      const el = ents.get(`m${ev.at}`);
      if (el) { ents.delete(`m${ev.at}`); el.classList.add('die'); setTimeout(() => el.remove(), 340); }
      fxAt(ev.at, `slash e${prev.he}`, 380);
      burst(ev.at, `spark e${prev.he}`, 9);
      float(ev.at, ev.pow > ev.lv ? `${ev.pow} > ${ev.lv}` : `${ev.pow} = ${ev.lv}`, `e${prev.he}`);
      heroEl.classList.remove('strike'); void heroEl.offsetWidth; heroEl.classList.add('strike');
      shake(ev.sk ? 5 : 7);
      haptic('defeat');
      if (ev.sk) {
        const m = lv.mons[ev.mi];
        setTimeout(() => {
          const b = bonesEl({ i: ev.mi, t: 0 });
          ents.set(`b${m.p}`, b);
        }, 180);
      }
    } else if (ev.t === 'rattle') {
      const el = ents.get(`b${ev.at}`);
      if (el) {
        el.querySelector('.cd').textContent = ev.left;
        el.classList.remove('rattle'); void el.offsetWidth; el.classList.add('rattle');
        el.classList.toggle('last', ev.left <= 1);
      }
    } else if (ev.t === 'revive') {
      const b = ents.get(`b${ev.at}`);
      if (b) { ents.delete(`b${ev.at}`); b.remove(); }
      const mi = lv.monAt[ev.at];
      const el = monEl(lv.mons[mi]);
      el.classList.add('rise');
      ents.set(`m${ev.at}`, el);
      fxAt(ev.at, 'revivefx', 600);
      float(ev.at, '부활!', 'revive');
      shake(4);
      haptic('bump');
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
  if (res.reason === 'weak') {
    toast(res.pow ? `공격력 ${res.pow} — ${res.need} 이상 필요` : '빈손으로는 못 이긴다 — 검을 쥐자');
    const el = ents.get(`m${res.at}`);
    if (el) { el.classList.remove('taunt'); void el.offsetWidth; el.classList.add('taunt'); }
  } else if (res.reason === 'crate') toast('상자가 꿈쩍도 안 한다');
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1300);
}

function move(dir) {
  if (busy) { queued = dir; return; }
  if (!$('overlay').hidden || !$('cutin').hidden || !$('tip').hidden || !$('title').hidden) return;
  if (movesUsed >= lv.par) { endCheck(); return; }
  if (dir === 'L') heroFace = -1;
  if (dir === 'R') heroFace = 1;
  const res = stepEx(lv, state, dir);
  if (!res.ok) { heroEl.style.setProperty('--face', String(heroFace)); bump(dir, res); return; }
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
  }, 140);
}

function endCheck() {
  if (isWin(lv, state)) {
    fireSound('S7', { level: lv.id, moves: movesUsed });
    haptic('clear');
    const best = store.get('cleared', {});
    best[lv.id] = true;
    store.set('cleared', best);
    showCutin();
  } else if (movesUsed >= lv.par) {
    showOverlay('턴이 다 떨어졌다', '되돌리기나 다시 하기');
  }
}

function showCutin() {
  const c = $('cutin');
  const k = `hero_${(state.he || lastHeld).toLowerCase()}`;
  const art = $('cutArt');
  art.dataset.key = assetFile.has(k) ? k : 'hero';
  applySkin(art);
  $('cutNum').textContent = lv.id.startsWith('g') ? '∞' : `STAGE ${String(index + 1).padStart(2, '0')}`;
  $('cutLine').textContent = `「${CLEAR_LINES[(index * 5 + movesUsed) % CLEAR_LINES.length]}」`;
  $('cutSub').textContent = `${movesUsed} / ${lv.par} 턴`;
  c.hidden = false;
  c.classList.remove('play');
  void c.offsetWidth;
  c.classList.add('play');
}

function showOverlay(title, sub) {
  $('ovTitle').textContent = title;
  $('ovSub').textContent = sub;
  $('overlay').hidden = false;
}

function undo() {
  const h = history.pop();
  if (!h) return;
  state = h.state;
  movesUsed = h.movesUsed;
  $('overlay').hidden = true;
  $('cutin').hidden = true;
  build();
}

function hint() {
  if (hintUsed) return;
  const sub = { ...lv, start: state };
  const r = solveBFS(sub, { maxStates: 200000, sigCap: 1 });
  if (!r.solvable || r.min > lv.par - movesUsed) { toast('여기서는 길이 없다 — 되돌려 보자'); return; }
  hintUsed = true;
  hud();
  const d = r.path[0];
  const arrow = { U: '↑', D: '↓', L: '←', R: '→' }[d];
  const [dx, dy] = DIRS[d];
  const [x, y] = xy(state.hp);
  const tp = (y + dy) * lv.w + (x + dx);
  fxAt(tp, 'hintfx', 1600);
  toast(`다음 수 ${arrow}`);
}

function nextLevel() {
  if (index + 1 < pack.length) { loadLevel(index + 1); return; }
  const g = generate(genSeed, 1, { minPar: 10, maxPar: 28, maxTries: 600, skelRate: 0.4 });
  genSeed += g.tried + 1;
  store.set('genSeed', genSeed);
  if (!g.levels.length) { toast('생성 실패 — 다시 눌러 보자'); return; }
  pack.push(g.levels[0]);
  loadLevel(pack.length - 1);
}

const KEYMAP = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };
window.addEventListener('keydown', (e) => {
  if (!$('title').hidden) { if (e.key === 'Enter' || e.key === ' ' || KEYMAP[e.key]) { e.preventDefault(); startGame(); } return; }
  if (!$('tip').hidden) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('tip').hidden = true; } return; }
  if (!$('cutin').hidden) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextLevel(); } else if (e.key === 'z' || e.key === 'Backspace') undo(); return; }
  if (KEYMAP[e.key]) { e.preventDefault(); move(KEYMAP[e.key]); }
  else if (e.key === 'z' || e.key === 'Backspace') undo();
  else if (e.key === 'r') loadLevel(index);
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

function startGame() {
  $('title').hidden = true;
  loadLevel(index);
}

$('undo').onclick = undo;
$('reset').onclick = () => loadLevel(index);
$('hint').onclick = hint;
$('prev').onclick = () => index > 0 && loadLevel(index - 1);
$('next').onclick = nextLevel;
$('ovUndo').onclick = undo;
$('ovReset').onclick = () => loadLevel(index);
$('cutNext').onclick = nextLevel;
$('cutUndo').onclick = undo;
$('tipOk').onclick = () => { $('tip').hidden = true; };
$('title').onclick = startGame;
window.addEventListener('resize', () => lv && build());

function loadManifest() {
  return fetch('assets/manifest.json')
    .then((r) => (r.ok ? r.json() : []))
    .then((keys) => {
      for (const k of keys) {
        const m = /^(.*)\.(svg|png|webp)$/.exec(k);
        if (m) assetFile.set(m[1], k); else assetFile.set(k, `${k}.webp`);
      }
      document.querySelectorAll('[data-key]').forEach(applySkin);
    })
    .catch(() => {});
}

window.DungeonHero = {
  move, undo, startGame, loadLevel, nextLevel, LEVELS,
  get state() { return state; }, get level() { return lv; }, get moves() { return movesUsed; },
  skipIntro() { $('title').hidden = true; $('tip').hidden = true; },
};
loadManifest().then(() => {
  document.querySelectorAll('#title [data-key]').forEach(applySkin);
  if (new URLSearchParams(location.search).has('play')) startGame();
});
lv = parseLevel(pack[index]);
state = lv.start;

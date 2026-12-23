import { mix, oval, Paper, seedOf } from './paper.js';
import { BY_ID, WORDS } from './words.js';
import { drawCover, drawLayer, LAYERS, paletteOf, SLOTS, titleOf } from './cover.js';

const KEY = 'one-lap-cover/1';
const NAMES = { border: '테두리', center: '가운데', background: '배경' };
const ICON = {
  border: '<path fill="currentColor" fill-rule="evenodd" d="M0 0H15V15H0ZM4 4V11H11V4Z"/>',
  center: '<path fill="none" stroke="currentColor" d="M.5.5H14.5V14.5H.5Z"/><circle fill="currentColor" cx="7.5" cy="7.5" r="4"/>',
  background: '<path fill="currentColor" fill-rule="evenodd" d="M0 0H15V15H0ZM7.5 3.5A4 4 0 0 0 7.5 11.5A4 4 0 0 0 7.5 3.5Z"/>',
};
const $ = (q) => document.querySelector(q);
const main = $('main'), cover = $('.cover'), stage = $('.stage'), done = $('.done');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const load = () => {
  const clean = { border: null, center: null, background: null };
  try {
    const old = JSON.parse(localStorage.getItem(KEY)) ?? {};
    for (const k of SLOTS) if (Object.hasOwn(BY_ID, old.words?.[k])) clean[k] = old.words[k];
    return { words: clean, finished: !!old.finished };
  } catch { return { words: clean, finished: false }; }
};
const state = load();
const count = () => SLOTS.filter((k) => state.words[k]).length;
if (count() < 2) state.finished = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

let held = null, near = null, ghost = null, press = null, side = 0;

const slots = Object.fromEntries(SLOTS.map((k) => {
  const el = document.createElement('div');
  el.className = 'slot';
  el.dataset.slot = k;
  el.innerHTML = `<button type="button" class="place"><b></b><span><svg viewBox="0 0 15 15">${ICON[k]}</svg>${NAMES[k]}</span></button><button type="button" class="off"><i><svg viewBox="0 0 10 10"><path d="M1 1L9 9M9 1L1 9" stroke="#fdfaf1" stroke-width="2"/></svg></i></button>`;
  $('.slots').append(el);
  return [k, el];
}));
const chips = WORDS.map((w) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'word';
  b.textContent = w.text;
  b.dataset.word = w.id;
  $('.tray').append(b);
  return b;
});

const paint = (layers = LAYERS) => {
  for (const l of layers) {
    const c = cover.querySelector(`[data-layer=${l}]`);
    if (c.width !== side) c.width = c.height = side;
    drawLayer(c.getContext('2d'), side, l, state.words);
  }
};
const FROM = { background: 'scale(1.1) rotate(1.5deg)', border: 'scale(1.16)', center: 'translateY(-7%) scale(1.22) rotate(-5deg)', title: 'scale(1.09) rotate(2deg)' };
const stick = (layers) => {
  if (calm) return;
  for (const l of layers) cover.querySelector(`[data-layer=${l}]`).animate(
    [{ transform: FROM[l], opacity: 0.2 }, { transform: 'scale(.985)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }],
    { duration: l === 'title' ? 260 : 230, easing: 'cubic-bezier(.3,.7,.4,1)' });
};

const show = () => {
  const w = state.words, lifted = !!held;
  for (const k of SLOTS) {
    const el = slots[k], word = BY_ID[w[k]], [place, off] = el.querySelectorAll('button');
    el.classList.toggle('filled', !!word);
    el.classList.toggle('held', held?.from === k);
    el.classList.toggle('near', near === k);
    el.querySelector('b').textContent = word?.text ?? '';
    place.setAttribute('aria-label', word ? `${NAMES[k]} ${word.text}` : `${NAMES[k]} 비어 있음`);
    off.setAttribute('aria-label', `${NAMES[k]} 빼기`);
    cover.querySelector(`[data-zone=${k}]`).classList.toggle('near', near === k);
  }
  for (const c of chips) {
    const on = !!held && !held.from && held.word === c.dataset.word;
    c.classList.toggle('held', on);
    c.setAttribute('aria-pressed', on);
  }
  main.classList.toggle('carrying', lifted);
  main.classList.toggle('blank', !count());
  main.classList.toggle('finished', state.finished);
  done.disabled = count() < 2;
  cover.setAttribute('aria-label', titleOf(w) ? `표지 「${titleOf(w)}」` : '빈 표지');
};

const change = (next) => {
  const was = { ...state.words }, before = paletteOf(was);
  Object.assign(state.words, next);
  const moved = SLOTS.filter((k) => was[k] !== state.words[k]);
  held = near = null;
  if (moved.length) {
    paint(paletteOf(state.words) === before ? [...moved, 'title'] : LAYERS);
    stick([...moved, 'title']);
    save();
  }
  show();
};
const put = (slot) => {
  if (!held) return;
  const { word, from } = held;
  if (from) change({ [from]: state.words[slot], [slot]: word });
  else change({ [slot]: word });
};
const lift = (next) => { held = held && held.word === next.word && held.from === next.from ? null : next; show(); };

const zoneAt = (x, y) => {
  for (const k of SLOTS) {
    const r = slots[k].getBoundingClientRect();
    if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 6 && y <= r.bottom + 4) return k;
  }
  const r = cover.getBoundingClientRect(), u = (x - r.left) / r.width, v = (y - r.top) / r.height;
  if (u < -0.04 || v < -0.04 || u > 1.04 || v > 1.04) return null;
  if (Math.min(u, v, 1 - u, 1 - v) < 0.14) return 'border';
  return Math.hypot(u - 0.5, v - 0.5) < 0.25 ? 'center' : 'background';
};

let tapped = -1e9;
const hold = (el, tap, item = () => null) => {
  el.addEventListener('pointerdown', (e) => {
    if (press || e.button || el.disabled) return;
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, el, tap, item: item(), drag: false, up: e.pointerType === 'touch' ? 34 : 0 };
  });
  el.addEventListener('click', (e) => { if (!e.detail || performance.now() - tapped > 400) tap(e); });
};
const endPress = () => { ghost?.remove(); ghost = press = null; };
addEventListener('pointermove', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (!press.drag) {
    if (!press.item || Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) return;
    press.drag = true;
    held = press.item;
    ghost = document.createElement('div');
    ghost.className = 'ghost';
    ghost.textContent = BY_ID[held.word].text;
    document.body.append(ghost);
  }
  ghost.style.transform = `translate(${e.clientX}px,${e.clientY - press.up}px) translate(-50%,-50%) rotate(-3deg)`;
  near = zoneAt(e.clientX, e.clientY - press.up) ?? zoneAt(e.clientX, e.clientY);
  show();
});
addEventListener('pointerup', (e) => {
  if (!press || e.pointerId !== press.id) return;
  const { drag, item, el, tap } = press;
  endPress();
  tapped = performance.now();
  if (!drag) {
    if (el.contains(document.elementFromPoint(e.clientX, e.clientY))) tap(e);
    return;
  }
  if (near) put(near);
  else if (item.from) change({ [item.from]: null });
  else { held = null; show(); }
});
addEventListener('pointercancel', (e) => {
  if (!press || e.pointerId !== press.id) return;
  if (press.drag) held = near = null;
  tapped = performance.now();
  endPress();
  show();
});
for (const c of chips) {
  const item = { word: c.dataset.word, from: null };
  hold(c, () => lift(item), () => item);
}
for (const k of SLOTS) {
  const [place, off] = slots[k].querySelectorAll('button');
  const mine = () => (state.words[k] ? { word: state.words[k], from: k } : null);
  hold(place, () => {
    if (held && held.from !== k) put(k);
    else if (mine()) lift(mine());
  }, mine);
  hold(off, () => change({ [k]: null }));
}
hold(cover, (e) => {
  const k = held && zoneAt(e.clientX, e.clientY);
  if (k) held.from === k ? lift(held) : put(k);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && held) { held = near = null; endPress(); show(); } });
addEventListener('contextmenu', (e) => press && e.preventDefault());

const drawRecord = () => {
  const c = $('.record'), z = Math.round(side * 0.94), p = paletteOf(state.words);
  c.width = c.height = z;
  const P = new Paper(c.getContext('2d'), z, seedOf('record')), vinyl = mix(p.deep, '#0c0b16', 0.62);
  P.cut(oval(500, 500, 488), vinyl, { lift: 1.2, step: 12, jit: 0.5 });
  const x = P.ctx;
  x.lineWidth = 2;
  for (let r = 210; r < 470; r += 13) {
    x.strokeStyle = r % 4 < 2 ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.06)';
    x.beginPath();
    x.arc(500, 500, r, 0, 7);
    x.stroke();
  }
  P.cut(oval(500, 500, 168), p.pop, { lift: 0.8 });
  P.cut(oval(500, 500, 22), p.light, { lift: 0.4, step: 8 });
};
const finish = (live) => {
  drawRecord();
  const s = $('.small');
  s.width = s.height = Math.round(96 * Math.min(3, devicePixelRatio));
  drawCover(s, state.words);
  if (live && !calm) $('.record').animate(
    [{ transform: 'translate(120%,-6%) scale(.8) rotate(-150deg)' }, { transform: 'translate(64%,0) scale(.8) rotate(-40deg)', offset: 0.55 }, { transform: 'translate(17%,0) scale(.8) rotate(0deg)' }],
    { duration: 950, easing: 'cubic-bezier(.3,.7,.3,1)' });
};
hold(done, () => {
  if (count() < 2) return;
  held = near = null;
  state.finished = true;
  save();
  show();
  finish(true);
});
hold($('.edit'), () => { state.finished = false; save(); show(); });

const fit = () => {
  const next = Math.round(stage.offsetWidth * Math.min(3, devicePixelRatio || 1));
  if (!next || next === side) return;
  side = next;
  paint();
  if (state.finished) finish(false);
};
await document.fonts.load('40px Jua', '가');
show();
fit();
new ResizeObserver(fit).observe(stage);
main.dataset.ready = '1';

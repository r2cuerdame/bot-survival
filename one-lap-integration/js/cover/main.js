import { paintDisc } from '../disc.js';
import { BY_ID, WORDS } from './words.js';
import { cleanWords, drawCover, drawLayer, LAYERS, paletteOf, SLOTS, titleOf } from './cover.js';

const NAMES = { border: '테두리', center: '가운데', background: '배경' };
const ICON = {
  border: '<path fill="currentColor" fill-rule="evenodd" d="M0 0H15V15H0ZM4 4V11H11V4Z"/>',
  center: '<path fill="none" stroke="currentColor" d="M.5.5H14.5V14.5H.5Z"/><circle fill="currentColor" cx="7.5" cy="7.5" r="4"/>',
  background: '<path fill="currentColor" fill-rule="evenodd" d="M0 0H15V15H0ZM7.5 3.5A4 4 0 0 0 7.5 11.5A4 4 0 0 0 7.5 3.5Z"/>',
};
const main = document.getElementById('record-panel');
const $ = (q) => main.querySelector(q);
const cover = $('.cover'), stage = $('.stage'), done = $('.done');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const state = { words: cleanWords(), finished: false, rec: null, registered: false, actions: null };
const count = () => SLOTS.filter((k) => state.words[k]).length;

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
  $('.edit').hidden = state.registered;
  $('.register').hidden = state.registered;
  $('.register').textContent = state.actions.replacing ? '도감의 판 교체' : '도감에 등록';
  $('.listen-record').hidden = !state.registered;
  $('.record-title').textContent = titleOf(w);
  $('h1').textContent = state.registered ? '레코드 도감' : '이름과 표지';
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
    state.actions.draft({ ...state.words });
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
    main.append(ghost);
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
  const c = $('.record'), z = Math.round(side * 0.94);
  c.width = c.height = z;
  paintDisc(c.getContext('2d'), z / 2, z / 2, z * 0.48, 0, state.rec);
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
  show();
  finish(true);
});
hold($('.edit'), () => { state.finished = false; show(); done.focus(); });
hold($('.register'), () => {
  if (state.registered || !state.finished || count() < 2) return;
  if (!state.actions.register({ ...state.words })) {
    $('.record-status').textContent = '저장하지 못했어요. 저장 공간을 확인하고 다시 눌러 주세요.';
    return;
  }
  state.registered = true;
  show();
  $('.record-status').textContent = '도감에 등록했어요.';
  $('.listen-record').focus();
});
hold($('.listen-record'), () => state.actions.listen());
hold($('.close-record'), () => state.actions.close());

const fit = (force = false) => {
  const next = Math.round(stage.offsetWidth * Math.min(3, devicePixelRatio || 1));
  if (!next || (!force && next === side)) return;
  side = next;
  paint();
  if (state.finished) finish(false);
};
const font = document.fonts.load('40px CoverJua', WORDS.map((w) => w.text).join('')).catch(() => {});
new ResizeObserver(() => fit()).observe(stage);

export function openRecord(rec, registered, actions) {
  Object.assign(state, { rec, words: cleanWords(rec.cover), registered, finished: registered, actions });
  held = near = null;
  endPress();
  $('.record-status').textContent = '';
  main.hidden = false;
  show();
  fit(true);
  font.then(() => fit(true));
  $('.close-record').focus();
}

export function hideRecord() {
  held = near = null;
  endPress();
  main.hidden = true;
}

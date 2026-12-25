import { BEAT } from './core.js';
import { createHands, outlet, voices } from './sound.js';
import { KINDS } from './timbre.js';

const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
const bus = outlet(ctx), made = new Map(), LEAST = 900;
const hands = (hit, seed = hit) => { const k = `${hit}-${seed}`; if (!made.has(k)) made.set(k, createHands(ctx, bus, voices(ctx.sampleRate, hit, seed))); return made.get(k); };
const hush = () => { for (const h of made.values()) h.clear(); };
const wake = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };

const phrase = (h) => {
  const t = ctx.currentTime + 0.03;
  h.tap('R', t); h.tap('L', t + BEAT); h.tap('R', t + BEAT * 1.5);
  h.grip('L', t + BEAT * 2); h.finish('L', t + BEAT * 3);
  return BEAT * 3000 + 200;
};
const ICON = {
  tapL: '<circle class="f" cx="16" cy="12" r="6"/><path d="M4 5l4 3M2 12h5M4 19l4-3"/>',
  tapR: '<circle class="f" cx="8" cy="12" r="6"/><path d="M20 5l-4 3M22 12h-5M20 19l-4-3"/>',
  clash: '<circle class="f" cx="6.4" cy="14" r="5.4"/><circle class="f" cx="17.6" cy="14" r="5.4"/><path d="M12 2v4M7 3l1.6 3M17 3l-1.6 3"/>',
  shake: '<circle class="f" cx="12" cy="12" r="1.9"/><circle class="f" cx="7" cy="9" r="1.7"/><circle class="f" cx="17" cy="9.5" r="1.7"/><circle class="f" cx="9" cy="16.5" r="1.7"/><circle class="f" cx="15.5" cy="16" r="1.7"/><path d="M2 7v10M22 7v10"/>',
  end: '<path d="M3 7l6 5-6 5M12 12h2"/><path d="M19 4v16" stroke-width="4"/>',
  phrase: '<path class="f" d="M7 4l13 8-13 8z"/>',
};
const ROWS = [
  ['tapL', '왼손', '딱', (h) => { h.tap('L'); return 180; }],
  ['tapR', '오른손', '딱', (h) => { h.tap('R'); return 180; }],
  ['clash', '두 열매', '부딪힘', (h) => { h.clash(); return 180; }],
  ['shake', '찰찰', '꾹 누르기', null],
  ['end', '놓기', '마감', (h) => { h.end('L'); return 220; }],
  ['phrase', '이어서', '반주 없이', phrase],
];
const HEAD = { now: ['지금', ''], A: ['A', '마른 열매'], B: ['B', '나무 공'], C: ['C', '속 빈 박'] };

const grid = document.getElementById('grid'), make = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
let lit = null, off = 0, grip = null;
const dark = () => { clearTimeout(off); lit?.classList.remove('on'); lit = null; };
const light = (b, ms) => { dark(); lit = b; b.classList.add('on'); if (ms) off = setTimeout(dark, ms); };
const stop = () => { clearTimeout(grip?.timer); grip = null; hush(); dark(); };

grid.append(make('div', ''));
for (const k of KINDS) grid.append(make('div', 'head', HEAD[k][1] ? `<b>${HEAD[k][0]}</b>${HEAD[k][1]}` : `<b>${HEAD[k][0]}</b>`));
for (const [id, name, sub, act] of ROWS) {
  grid.append(make('div', 'name', `${name}<small>${sub}</small>`));
  for (const k of KINDS) {
    const b = make('button', `ball ${k}${act ? '' : ' hold'}`, `<svg viewBox="0 0 24 24">${ICON[id]}</svg>`);
    b.type = 'button'; b.dataset.id = `${id}-${k}`;
    b.setAttribute('aria-label', `${HEAD[k].join(' ')} ${name} ${sub}`);
    const down = () => {
      wake(); stop();
      if (act) { light(b, act(hands(k))); return; }
      hands(k).grip('L'); light(b);
      grip = { k, at: performance.now(), timer: 0 };
    };
    const up = () => {
      if (act || !grip || grip.k !== k || grip.timer) return;
      grip.timer = setTimeout(() => { hands(k).hush('L'); grip = null; dark(); }, Math.max(0, LEAST - (performance.now() - grip.at)));
    };
    b.addEventListener('pointerdown', (e) => { if (e.button) return; if (!act) b.setPointerCapture(e.pointerId); down(); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up);
    b.addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); down(); } });
    b.addEventListener('keyup', up);
    b.addEventListener('blur', up);
    grid.append(b);
  }
}
grid.append(make('div', 'name', '이 음색<small>으로</small>'));
for (const k of KINDS) { const a = make('a', 'play', '플레이'); a.href = `./?sound=${k}`; a.setAttribute('aria-label', `${HEAD[k].join(' ')} 음색으로 플레이`); grid.append(a); }

const mix = { hit: 'A', seed: 'C' }, link = document.getElementById('mixplay');
const paint = () => { document.querySelectorAll('.row button').forEach((b) => b.setAttribute('aria-pressed', mix[b.dataset.part] === b.dataset.k)); link.href = `./?sound=${mix.hit}-${mix.seed}`; };
for (const row of document.querySelectorAll('.row')) for (const k of KINDS) {
  const b = make('button', '', HEAD[k][0]), part = row.dataset.part;
  b.type = 'button'; b.dataset.part = part; b.dataset.k = k;
  b.addEventListener('click', () => { mix[part] = k; paint(); });
  row.append(b);
}
paint();
document.getElementById('try').addEventListener('click', () => { wake(); stop(); phrase(hands(mix.hit, mix.seed)); });

for (const n of ['touchend', 'click']) addEventListener(n, wake);
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
addEventListener('pagehide', stop);
let i = 0;
const build = () => { if (i < KINDS.length) { hands(KINDS[i++]); setTimeout(build, 0); } else document.body.dataset.ready = '1'; };
build();
window.__listen = { ctx, hands };

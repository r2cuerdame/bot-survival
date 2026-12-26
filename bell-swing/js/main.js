import { Game, STEP, GIFTS, THROW } from './core.js';
import { View } from './view.js';
import { Sound } from './sound.js';

const $ = (i) => document.getElementById(i), qs = new URLSearchParams(location.search);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('bell33.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('bell33.' + k, JSON.stringify(v)); } catch {} } };
const view = new View($('stage')), snd = new Sound();
let g = new Game(20261231), mode = 'title', freeze = 0, slow = 1, slowT = 0, acc = 0, last = 0, finger = null, px = 0, py = 0, endT = 0, hintT = 0, hintK = '', hinted = {}, freezeCd = 0, reached = store.get('act', 0), fwT = 0, t0 = 0, bounce = 0;
const best = () => store.get('best', { score: 0, count: 0 });
snd.muted = store.get('mute', false);
const show = (id, on) => $(id).classList.toggle('on', on);
const re = (el, c) => { el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const buzz = (n) => { try { navigator.vibrate?.(n); } catch {} };

const pops = Array.from({ length: 8 }, () => { const d = document.createElement('div'); d.className = 'pop'; $('pops').append(d); return d; }); let popI = 0;
const pop = (txt, x, y, c = '') => { const d = pops[popI = (popI + 1) % 8], [a, b] = view.screen(x, y); d.textContent = txt; const half = txt.length * (c === 'big' ? 21 : 13); d.style.left = Math.max(half + 6, Math.min(innerWidth - half - 6, a)) + 'px'; d.style.top = Math.max(120, b - 26) + 'px'; d.className = 'pop ' + c; re(d, 'go'); };
let banT = -1, hintAge = 0, hintQ = [], whirl = 0; const banner = (a, b = '', c = '', s = 1.5) => { show('hint', false); $('banner').innerHTML = `<b>${a}</b>${b ? `<i>${b}</i>` : ''}`; $('banner').className = c; re($('banner'), 'on'); banT = s; };
const quiet = () => banT <= -0.25;
const putHint = (k, txt, s) => { hintK = k; hintT = s; hintAge = 0; $('hint').textContent = txt; show('hint', quiet()); };
const dropHint = () => { hintT = 0; hintK = ''; show('hint', false); if (hintQ.length) putHint(...hintQ.shift()); };
const hint = (k, txt, s = 7) => { if (hinted[k]) return; hinted[k] = 1; if (hintK && hintAge < 2) hintQ.push([k, txt, s]); else putHint(k, txt, s); };
const unhint = (k) => { hinted[k] = 1; hintQ = hintQ.filter((q) => q[0] !== k); if (hintK === k) dropHint(); };
const clearTalk = () => { hintQ = []; dropHint(); banT = -1; whirl = hintNext = 0; $('banner').className = ''; };
const teachThrow = () => { unhint('spin'); hint('throw', '빠르게 돌 때 손을 떼면 날아간다', 12); };

const hearts = () => { $('life').innerHTML = Array.from({ length: Math.max(5, g.hero.hp) }, (_, i) => `<i class="${i < g.hero.hp ? 'f' : ''}"></i>`).join(''); };
const count = () => { $('num').textContent = g.count; };
const start = (act = 0) => {
  g = new Game((Math.random() * 1e9) | 0, act); mode = 'play'; freeze = slowT = acc = endT = 0; slow = 1; finger = null; view.zoom = 0; view.focus = null; view.reset(); view.setAct(act);
  show('title', false); show('end', false); show('hud', true); show('cards', false); show('boss', false); hearts(); count(); $('score').textContent = '0'; $('bag').innerHTML = ''; shown = -1; clearTalk();
  snd.on = true; snd.act = act; snd.boss = false; hinted = store.get('taught', false) ? { spin: 1, throw: 1, back: 1 } : {}; t0 = performance.now();
  hint('spin', '손가락을 빙글빙글 돌려 종을 휘두르기', 12);
};
let shown = -1;

const STOP = [0, 0.016, 0.034, 0.06];
const onEvent = (e) => {
  view.event(e, g); snd.event(e);
  const stop = (s) => { if (freezeCd <= 0 || s > 0.07) { freeze = Math.max(freeze, s); freezeCd = 0.13; } };
  const slowmo = (k, s) => { slow = k; slowT = s; };
  if (e.k === 'strike') { stop(STOP[e.tier] + (e.boss ? 0.03 : 0)); if (e.tier > 1) buzz(e.tier * 6); if (g.held && !hinted.throw) teachThrow(); }
  if (e.k === 'throw') { unhint('spin'); unhint('throw'); buzz(12); if (!hinted.back) hintNext = 0.35; }
  if (e.k === 'recall') { unhint('back'); store.set('taught', true); }
  if (e.k === 'catch') buzz(14);
  if (e.k === 'kill') { if (e.chain >= 3) { $('chain').innerHTML = `<b>${e.chain}</b> 연타`; re($('chain'), 'go'); show('chain', true); } if (e.chain % 10 === 0) { pop(e.chain + '연타!', e.x, e.y, 'big'); slowmo(0.35, 0.16); } }
  if (e.k === 'clang' && !hinted.pot) { hint('pot', '솥뚜껑은 뒤에서. 던졌다가 불러들이면 등을 친다', 6); }
  if (e.k === 'latch' && !hinted.leech) hint('leech', '거머리가 붙으면 세게 돌려 털어 내기', 5);
  if (e.k === 'aim' && !e.boss && !hinted.ram) hint('ram', '붉은 길에서 비키기. 정면으로 세게 치면 한 방', 5);
  if (e.k === 'counter') { pop('맞받아치기!', e.x, e.y, 'big'); stop(0.12); slowmo(0.3, 0.3); buzz(40); }
  if (e.k === 'blast') { stop(0.05); buzz(25); }
  if (e.k === 'toll') { count(); re($('tally'), 'hit'); re($('gold'), 'on'); slowmo(0.4, e.big ? 0.8 : 0.26); if (!e.big) pop(e.n === 1 ? '첫 종' : e.n + '번째 종', e.x, e.y, 'toll'); buzz(30); }
  if (e.k === 'boss') { banner(e.name, ['내려찍고 카드가 박히면 치기', '벽에 박고 어지러울 때 치기', '올해 마지막 액운'][e.n], 'boss', 2.2); $('bossName').textContent = e.name; show('boss', true); snd.boss = true; }
  if (e.k === 'bosshit') { if (e.block && !hinted['b' + g.boss?.n]) hint('b' + g.boss?.n, g.boss?.n ? '벽에 박힌 다음에 치기' : '카드가 눈에 박혔을 때나 등 뒤에서 치기', 4); if (e.m > 1 && !e.block) stop(0.07); }
  if (e.k === 'bossdown') { show('boss', false); snd.boss = false; stop(0.16); slowmo(0.22, 1.1); banner(e.name + ' 격파', '', 'gold', 1.6); reached = Math.max(reached, e.n + 1); store.set('act', reached); buzz([40, 40, 90]); }
  if (e.k === 'act') { re($('wipe'), 'on'); setTimeout(() => { view.setAct(e.n); banner(['골목', '큰길', '종각'][e.n], ['', '열한 번 더', '마지막 열한 번'][e.n], '', 1.6); }, 230); snd.act = e.n; }
  if (e.k === 'kneel') { show('boss', false); stop(0.2); slowmo(0.3, 1); banner('마지막 한 번', '있는 힘껏 던지기', 'gold', 4); view.zoom = 0.1; }
  if (e.k === 'ouch') { hearts(); re($('red'), 'on'); stop(0.11); show('chain', false); buzz([50, 30, 50]); }
  if (e.k === 'soup') { hearts(); pop('떡국 +1', e.x, e.y, 'toll'); }
  if (e.k === 'chainend') show('chain', false);
  if (e.k === 'offer') cards(e.list);
  if (e.k === 'over') { mode = 'dying'; endT = 1.5; slowmo(0.25, 1); view.focus = { x: g.hero.x * 0.6, y: g.hero.y - 0.5 }; view.zoom = 0.22; }
  if (e.k === 'won') { mode = 'winning'; endT = 5.2; count(); snd.boss = false; stop(0.35); slowmo(0.12, 1.5); re($('white'), 'on'); banner('서른세 번', '새해 복 많이 받으세요', 'gold huge', 9); view.zoom = 0; fwT = 0.7; buzz([60, 40, 60, 40, 160]); reached = 3; store.set('act', 2); }
};
let hintNext = 0;

const ICON = { long: '<path d="M7 7a4 4 0 1 0 5 5M17 17a4 4 0 1 0-5-5"/>', heavy: '<path d="M5 18h14l-2-4V9a5 5 0 0 0-10 0v5zM10 21h4"/>', bounce: '<path d="M3 18 8 7l5 11 4-9 4 6"/>', echo: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="10"/>', ice: '<path d="M12 2v20M3.5 7l17 10M20.500 7l-17 10"/>', fire: '<path d="M12 2c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 4 1-2 1-6 1-9z"/>', magnet: '<path d="M5 4v8a7 7 0 0 0 14 0V4h-5v8a2 2 0 0 1-4 0V4z"/>', twin: '<circle cx="7" cy="7" r="4.500"/><circle cx="17.500" cy="17.500" r="3"/><path d="m10 10 5.500 5.500"/>' };
const svg = (k) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
let cardAt = 0;
const cards = (list) => { finger = null; $('list').innerHTML = list.map((k) => `<button data-k="${k}">${svg(k)}<span><b>${GIFTS[k][0]}${g.lv(k) ? ' 둘' : ''}</b><i>${GIFTS[k][1]}</i></span></button>`).join(''); cardAt = performance.now(); show('cards', true); };
$('list').addEventListener('pointerup', (e) => { const b = e.target.closest('button'); if (!b || performance.now() - cardAt < 380 || g.state !== 'pick') return; const k = b.dataset.k; g.pick(k); $('bag').innerHTML = Object.entries(g.gifts).map(([a, n]) => `<span>${svg(a)}${n > 1 ? '<u></u>' : ''}</span>`).join(''); if (g.state !== 'pick') show('cards', false); });

const end = (won) => {
  mode = 'end'; const b = best(), nb = g.score > b.score; if (nb || g.count > b.count) store.set('best', { score: Math.max(b.score, g.score), count: Math.max(b.count, g.count) });
  clearTalk(); $('endNum').textContent = g.count; $('endName').textContent = won ? '새해가 밝았다' : `${33 - g.count}번 남았다`; $('endScore').textContent = g.score.toLocaleString(); $('endBest').textContent = nb ? '최고 기록' : '최고 ' + b.score.toLocaleString(); $('endBest').className = nb ? 'new' : '';
  $('endMore').textContent = `액운 ${g.kills}마리, 최고 ${g.bestChain}연타, ${Math.floor(g.time / 60)}분 ${Math.floor(g.time % 60)}초`;
  const r = won ? 0 : Math.min(2, g.act); $('again').hidden = !r; $('again').textContent = ['', '큰길부터 다시', '종각부터 다시'][r]; $('again').dataset.act = r; $('retry').textContent = won ? '한 번 더' : r ? '처음부터' : '다시'; show('hud', false); show('boss', false); show('end', true); endAt = performance.now(); snd.on = false;
};
let endAt = 0;
for (const [id, f] of [['retry', () => start(0)], ['again', () => start(+$('again').dataset.act)]]) $(id).addEventListener('pointerup', () => { if (mode === 'end' && performance.now() - endAt > 450) { snd.unlock(); f(); } });
$('mute').addEventListener('pointerup', (e) => { e.stopPropagation(); snd.setMute(!snd.muted); store.set('mute', snd.muted); $('mute').classList.toggle('off', snd.muted); });
$('mute').classList.toggle('off', snd.muted);

const stage = $('stage');
stage.addEventListener('pointerdown', (e) => {
  e.preventDefault(); snd.unlock();
  if (mode === 'title') { start(qs.has('qa') ? +qs.get('act') || 0 : 0); }
  if (mode === 'pause') { mode = 'play'; show('pause', false); }
  if (mode !== 'play' || finger !== null) return;
  finger = e.pointerId; px = e.clientX; py = e.clientY; try { stage.setPointerCapture(finger); } catch {} g.press();
});
stage.addEventListener('pointermove', (e) => { if (e.pointerId !== finger || mode !== 'play') return; const k = view.perPx * 1.3; g.move((e.clientX - px) * k, (e.clientY - py) * k / Math.sin(view.tilt)); px = e.clientX; py = e.clientY; });
const up = (e) => { snd.unlock(); if (e.pointerId !== finger) return; finger = null; g.release(); };
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
addEventListener('resize', () => view.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') { if (finger !== null) { finger = null; g.held = false; } mode = 'pause'; show('pause', true); } snd.c?.suspend(); } else { last = 0; if (snd.c) snd.c.resume().catch(() => {}); } });

const frame = (now) => {
  requestAnimationFrame(frame);
  const real = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
  let dt = 0;
  if (mode === 'title') { attract(real); dt = real; }
  else if (mode === 'pause' || g.state === 'pick') dt = 0;
  else if (freeze > 0) freeze -= real;
  else { const s = slowT > 0 ? slow : 1; slowT -= real; dt = real * s; acc += dt; while (acc >= STEP) { acc -= STEP; g.step(STEP); } }
  freezeCd -= real;
  const ev = g.events; g.events = []; if (mode !== 'title') ev.forEach(onEvent); else ev.forEach((e) => view.event(e, g));
  if (hintNext > 0 && (hintNext -= real) <= 0) hint('back', '다시 누르면 종이 돌아온다', 12);
  if (mode === 'play' && !hinted.throw && g.held && g.bell.mode === 'swing' && g.power >= THROW && (whirl += dt) > 0.9) teachThrow();
  if (!quiet()) { const was = banT; banT -= real; if (was > 0 && banT <= 0) $('banner').classList.remove('on'); if (quiet() && hintK) show('hint', true); }
  else if (hintK && mode === 'play' && g.state !== 'pick') { hintAge += real; if ((hintT -= real) <= 0 || hintQ.length && hintAge >= 2) dropHint(); }
  if (endT > 0 && (endT -= real) <= 0) end(mode === 'winning');
  if (mode === 'winning' && (fwT -= real) <= 0) { fwT = 0.3; view.firework(); snd.event({ k: 'fire' }); }
  if (mode !== 'title' && mode !== 'end') { $('gauge').style.transform = `scaleX(${g.boss ? 1 : g.gauge.toFixed(3)})`; if (g.boss) $('bossHp').style.transform = `scaleX(${Math.max(0, g.boss.hp / g.boss.max).toFixed(3)})`; if (shown !== g.score) { shown = g.score; $('score').textContent = g.score.toLocaleString(); } if (g.chain < 3 && $('chain').classList.contains('on')) show('chain', false); }
  snd.swing(g.power, mode === 'play' && g.state !== 'pick'); snd.tick(Math.min(3, (g.count % 11 >> 2) + (g.chain > 8 ? 1 : 0) + (g.act > 0 ? 1 : 0)));
  view.draw(g, dt, real);
};
let at = 0, ac = { x: 0, y: 1.2 };
const attract = (dt) => { at += dt; if (g.state !== 'play' || g.count > 5 || g.boss) { g = new Game(20261231 + (at | 0)); view.wipe = true; view.reset(); } g.hero.hp = 5; if (!g.held) g.press(); const a = at * 7.5; const n = g.enemies.reduce((b, e) => { const d = Math.hypot(e.x - ac.x, e.y - ac.y); return d < b[1] ? [e, d] : b; }, [null, 99]); if (n[0]) { ac.x += (n[0].x - ac.x) * dt * 0.5; ac.y += (Math.max(-1.5, n[0].y + 1.6) - ac.y) * dt * 0.5; } ac.x = Math.max(-2.4, Math.min(2.4, ac.x)); g.move(ac.x + Math.cos(a) * 0.5 - g.hero.tx, ac.y + Math.sin(a) * 0.5 - g.hero.ty); acc += dt; while (acc >= STEP) { acc -= STEP; g.step(STEP); } };
{ const b = best(); $('titleBest').textContent = b.score ? `최고 ${b.score.toLocaleString()}` : ''; }
view.setAct(0); show('title', true);
$('list').innerHTML = Object.keys(GIFTS).slice(0, 3).map((k) => `<button>${svg(k)}<span><b>${GIFTS[k][0]}</b><i>${GIFTS[k][1]}</i></span></button>`).join(''); $('cards').animate([{ opacity: 0.011, visibility: 'visible' }, { opacity: 0.011, visibility: 'visible' }], 1200);
view.warm(g); snd.preload(); for (const i of ['red', 'gold', 'white']) $(i).animate([{ opacity: 0.011 }, { opacity: 0.011 }], 1200);
document.fonts?.ready.then(() => requestAnimationFrame(frame));
if (qs.has('qa')) window.__bell = { get g() { return g; }, set g(v) { g = v; }, view, snd, get mode() { return mode; }, set mode(v) { mode = v; }, start, STEP };

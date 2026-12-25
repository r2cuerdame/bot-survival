import { Game, GIFTS, STEP } from './core.js';
import { View } from './view.js';
import { Sound } from './sound.js';
import { NIGHTS } from './models.js';

const $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search);
const store = { get: (k) => { try { return +localStorage.getItem(k) || 0; } catch { return 0; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { return; } } };
const view = new View($('stage')), sound = new Sound();
let game = new Game(3), scene = 'title', since = 0, last = 0, bank = 0, paused = false, finger = null, best = store.get('nine-tails-best'), shown = 0, fresh = false, taught = store.get('nine-tails-taught'), grouped = 0;
game.state = 'demo';
const show = (el, on) => el.classList.toggle('on', on);
const seedOf = () => (Q.has('seed') ? +Q.get('seed') : (Math.random() * 1e9) | 0);

const banner = (big, small, long = 1500, cls = '') => {
  const b = $('banner'); b.className = cls; b.innerHTML = ''; const p = document.createElement('b'), q = document.createElement('i');
  p.textContent = big; q.textContent = small; b.append(p, q); void b.offsetWidth; b.classList.add('on'); clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.remove('on'), long);
};
const pops = Array.from({ length: 6 }, () => { const d = document.createElement('div'); d.className = 'pop'; $('hud').append(d); return d; });
let popAt = 0;
const pop = (text, x, y, cls = '') => {
  const d = pops[popAt = (popAt + 1) % pops.length]; d.className = 'pop'; d.textContent = text;
  d.style.left = Math.max(70, Math.min(innerWidth - 70, x)) + 'px'; d.style.top = Math.max(120, Math.min(innerHeight - 120, y)) + 'px'; void d.offsetWidth; d.className = 'pop go ' + cls;
};

const start = () => {
  game = new Game(seedOf()); scene = 'play'; since = 0; shown = 0; fresh = false; grouped = Math.min(grouped, 1); $('gifts').textContent = '';
  view.night(1); show($('title'), false); show($('end'), false); show($('hud'), true); $('chain').textContent = '';
};
const onward = () => { game.begin(game.night + 1); game.nextAt = game.time + 1.8; scene = 'play'; since = 0; view.night(game.night); show($('end'), false); };

const rank = (g) => (g.hits === 0 && g.nines >= 8 ? '천년 여우' : g.hits <= 1 && g.nines >= 5 ? '백년 여우' : g.nines >= 2 ? '둔갑 여우' : '새끼 여우');
const finish = (won) => {
  scene = won ? 'clear' : 'over'; since = 0;
  if (game.score > best) { best = game.score; fresh = true; store.set('nine-tails-best', best); }
  $('endName').textContent = won ? '날이 샜다' : '꼬리가 다 졌다';
  $('endRank').textContent = won ? rank(game) : (game.night > 3 ? game.night + '번째 밤' : NIGHTS[game.night - 1].name) + '에서';
  $('endScore').textContent = game.score.toLocaleString();
  $('endBest').textContent = fresh ? '새 기록!' : '최고 ' + best.toLocaleString();
  $('endMore').textContent = `아홉 꼬리 ${game.nines}번 · 최고 이음 ${game.top}` + (game.gifts.length ? '\n' + game.gifts.map((k) => GIFTS[k][0]).join(' · ') : '');
  $('endGo').textContent = won ? '다음 밤으로' : '다시 날기';
  setTimeout(() => show($('end'), scene === 'over' || scene === 'clear'), won ? 500 : 900);
};

const down = (e) => {
  if (e.target.closest?.('#mute')) return;
  e.preventDefault(); sound.unlock();
  if (paused) { paused = false; show($('pause'), false); return; }
  if (finger !== null) return;
  if (scene === 'title') start(); else if ((scene === 'over' && since > 1.15) || (scene === 'clear' && since > 0.9)) { if (scene === 'over') start(); else onward(); } else if (scene !== 'play') return;
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; game.press();
};
const move = (e) => {
  if (!finger || e.pointerId !== finger.id) return;
  const w = Math.min(innerWidth, innerHeight * 0.62);
  game.aim(game.u + (e.clientX - finger.x) / w * 0.92, game.v - (e.clientY - finger.y) / w * 0.92);
  finger.x = e.clientX; finger.y = e.clientY;
};
const up = (e) => { sound.unlock(); if (!finger || e.pointerId !== finger.id) return; finger = null; game.release(); };
addEventListener('pointerdown', down, { passive: false }); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('touchend', () => sound.unlock(), { passive: true });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', () => view.resize());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (scene === 'play') { paused = true; finger = null; game.held = false; show($('pause'), true); } sound.ctx?.suspend().catch(() => {}); } });
$('mute').addEventListener('click', () => { sound.unlock(); sound.setMute(!sound.mute); $('mute').classList.toggle('off', sound.mute); });
$('stage').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });

const hear = (e) => {
  view.event(e); sound.event(e);
  if (e.type === 'lock') { view.sightU.pop.value = 1; if (e.full) navigator.vibrate?.(12); }
  if (e.type === 'volley' && (grouped || e.n >= 3)) grouped++;
  if (e.type === 'volley' && e.n >= 3) { const [x, y] = view.spot(game.x, game.y + 1.9, 0); if (!e.nine) pop(e.n + '연발', x, y, e.n >= 6 ? 'mid' : ''); }
  if (e.type === 'burst') { banner('아홉 꼬리', e.gone ? `도깨비불 ${e.gone}개를 지웠다` : game.nines < 3 ? '점수 두 배' : '', 650, 'nine'); if (!taught) store.set('nine-tails-taught', taught = 1); }
  if (e.type === 'hit' && e.last && e.n >= 3 && scene === 'play') { const [x, y] = view.spot(e.x, e.y, e.z); pop('×' + e.n * (e.nine ? 2 : 1), x, y, e.nine ? 'nine' : 'mid'); }
  if (e.type === 'hurt') { $('red').className = ''; void $('red').offsetWidth; $('red').className = 'on'; navigator.vibrate?.(60); }
  if (e.type === 'burst') { $('white').className = ''; void $('white').offsetWidth; $('white').className = 'on'; }
  if (e.type === 'gift') { banner(...GIFTS[e.gift], 1300, 'nine'); $('gifts').textContent = game.gifts.map((k) => GIFTS[k][0]).join(' · '); }
  if (e.type === 'tail') { const [x, y] = view.spot(game.x, game.y + 1.2, 0); pop('꼬리 +1', x, y, 'nine'); }
  if (e.type === 'night') { const N = NIGHTS[(e.n - 1) % 3]; if (scene === 'play') banner(e.n > 3 ? e.n + '번째 밤' : N.name, N.sub, 1700); }
  if (e.type === 'boss') banner('이무기', '용이 되기 전에 막아라', 1900, 'boss');
  if (e.type === 'warn') banner('돌진!', '비켜라', 1000, 'boss');
  if (e.type === 'fell') banner('물리쳤다', '', 2000, 'nine');
  if (e.type === 'over') finish(false);
  if (e.type === 'clear') finish(true);
};

const COUNT = ['셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const hint = () => {
  let t = '';
  if (scene === 'play' && !game.gifts.length && game.gates.some((o) => !o.shut && o.z > 12)) t = '한쪽 문으로 지나가 부적 얻기';
  else if (scene === 'play' && !taught && (!grouped || !game.boss) && game.time > 1.6) {
    if (!grouped) t = game.locks.length > 2 ? '손을 떼면 발사!' : '누른 채로 훑어 겨누기';
    else if (game.locks.length >= game.cap) t = '지금 떼기!';
    else if (grouped < 15) t = COUNT[game.cap - 3] + '을 다 채우고 떼 보기';
  }
  if ($('hint').textContent !== t) $('hint').textContent = t;
};

const rehearse = () => {
  const box = document.createElement('div'); box.id = 'warm';
  for (const [cls, text] of [['', '첫째 밤'], ['boss', '이무기'], ['boss', '돌진!'], ['nine', '아홉 꼬리'], ['nine', '물리쳤다']]) { const d = document.createElement('div'), b = document.createElement('b'), i = document.createElement('i'); d.className = 'big ' + cls; b.textContent = text; i.textContent = '용이 되기 전에 막아라'; d.append(b, i); box.append(d); }
  document.body.append(box);
  const parts = [$('hud'), $('end'), $('boss'), $('red'), $('white')], old = parts.map((e) => e.style.cssText);
  $('endName').textContent = '날이 샜다'; $('endScore').textContent = '1,234,567,890'; $('endRank').textContent = '천년 여우'; $('endGo').textContent = '다음 밤으로'; $('endBest').textContent = '새 기록!';
  for (const e of parts) { e.style.transition = 'none'; e.style.opacity = 0.011; }
  setTimeout(() => { box.remove(); parts.forEach((e, i) => { e.style.cssText = old[i]; }); }, 500);
};

const loop = (now) => {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (paused) return;
  since += dt;
  if (scene === 'title') { game.u = Math.sin(now / 1300) * 0.11; game.v = -0.03 + Math.sin(now / 900) * 0.05; }
  bank += dt;
  while (bank >= STEP) { bank -= STEP; game.step(STEP); }
  const list = game.events.splice(0); for (const e of list) hear(e);
  sound.level = scene === 'title' ? 0 : scene !== 'play' ? 0 : game.boss ? 3 : game.chain >= 3 ? 2 : 1;
  sound.tick();
  view.draw(game, dt, scene);
  shown += (game.score - shown) * Math.min(1, dt * 12); if (game.score - shown < 1) shown = game.score;
  $('score').textContent = Math.round(shown).toLocaleString();
  const c = game.chain ? `×${game.mult.toFixed(2).replace(/0$/, '')} 이음 ${game.chain}` : ''; if ($('chain').textContent !== c) { $('chain').textContent = c; $('chain').className = ''; void $('chain').offsetWidth; $('chain').className = 'go'; }
  show($('boss'), !!game.boss && game.boss.hp > 0 && scene === 'play'); if (game.boss) $('bossHp').style.transform = `scaleX(${Math.max(0, game.boss.hp / game.boss.max)})`;
  hint();
};
document.fonts?.load('40px Dokdo'); $('titleBest').textContent = best ? '최고 ' + best.toLocaleString() : '';
sound.load();
(document.fonts?.load('40px Hans', '번짐') ?? Promise.resolve()).catch(() => {}).then(() => { view.warm(); rehearse(); requestAnimationFrame(loop); });
window.__nt = { get game() { return game; }, get scene() { return scene; }, view, sound };

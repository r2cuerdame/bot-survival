import * as C from './core.js'
import { scene } from './draw.js'
import * as S from './sound.js'
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d'), v = {}
const load = () => { try { return +localStorage.getItem('geumjul.best') || 0 } catch { return 0 } }, save = n => { try { localStorage.setItem('geumjul.best', n) } catch {} }
const query = new URLSearchParams(location.search), forced = query.get('seed')
const ui = { time: 0, burns: [], pops: [], sparks: [], shake: 0, off: 0, sinceEnd: 0, moving: false, stick: null, target: -1 }
let g, best = load(), finger = null, acc = 0, before = 0, runs = 0, slow = 0, tail = null, shown = -1, carded = false, first = true, waves = 0, foot = 0
const start = () => { g = C.newRun(forced !== null ? +forced + runs : Math.random() * 1e9 | 0); runs++; Object.assign(ui, { burns: [], pops: [], sparks: [], sinceEnd: 0, shake: 0, off: 0, target: -1 }); tail = null; carded = false; waves = 0; slow = 0; acc = 0; $('end').hidden = true; hud() }
const hud = () => { $('score').textContent = g.score; $('best').textContent = best ? `최고 ${best}` : ''; const left = Math.ceil(C.NIGHT - g.t); if (left !== shown) { shown = left; $('time').textContent = `새벽까지 ${left}` } $('tip').textContent = !first || g.state !== 'play' ? '' : g.t < .01 ? '아무 데나 누른 채 끌어요\n귀신은 금줄을 못 넘어요' : g.rings < 1 ? '귀신 둘레를 한 바퀴 돌아\n줄을 이으면 잡혀요' : '' }
const size = () => { const w = innerWidth, h = innerHeight, dpr = Math.min(2.5, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr; const k = Math.min(w / C.W, (h - 52) / C.H); Object.assign(v, { w, h, dpr, k, ox: (w - C.W * k) / 2, oy: 48 + (h - 52 - C.H * k) / 2 }) }
const card = () => {
  carded = true; const won = g.state === 'won', top = g.score > best; if (top) { best = g.score; save(best) }
  first = first && g.rings < 1; hud(); $('end').className = won ? 'won' : ''; $('end').hidden = false
  $('big').textContent = won ? '꼬끼오!' : '잡혔다!'
  $('line').textContent = `${won ? '새벽까지 버텼다' : `새벽까지 ${Math.ceil(C.NIGHT - g.t)}초`}\n${g.score}점${top ? ', 새 기록' : ''}${g.best ? `, 한 번에 ${g.best}마리` : ''}`
}
const release = () => { finger = null; ui.stick = null }
cv.addEventListener('pointerdown', e => {
  S.wake(); if (finger !== null) return
  if (g.state !== 'play') { if (!carded || ui.sinceEnd < (g.state === 'won' ? 1.3 : .6)) return; start() }
  finger = e.pointerId; ui.stick = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { cv.setPointerCapture(finger) } catch {}
})
addEventListener('pointermove', e => {
  if (e.pointerId !== finger || !ui.stick) return; const s = ui.stick; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y
  const d = Math.hypot(s.dx, s.dy); if (d > 34) { const q = (d - 34) / d; s.x += s.dx * q; s.y += s.dy * q; s.dx = e.clientX - s.x; s.dy = e.clientY - s.y }
})
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerId === finger) release() })
document.addEventListener('gesturestart', e => e.preventDefault())
document.addEventListener('visibilitychange', () => { before = 0; if (document.hidden) release() })
$('mute').onclick = () => { const on = $('mute').textContent === '소리 끔'; S.wake(); S.setOn(on); $('mute').textContent = on ? '소리 켬' : '소리 끔' }
addEventListener('resize', size)
const spark = (x, y, n, c, f) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = f * (.3 + Math.random()); ui.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, a: 1, r: 2 + Math.random() * 3, c }) } }
const ringed = e => {
  ui.burns.push({ ...e, t: 0, px: g.x, py: g.y }); ui.pops.push({ x: e.x, y: e.y, t: 0, text: `${e.n}마리`, sub: `+${e.pts}`, size: Math.min(58, 24 + e.n * 3.6), c: e.n >= 6 ? '#ffd84f' : e.n >= 3 ? '#fff4c0' : '#d9f7f2' })
  for (const q of e.got) spark(q.x, q.y, 5, '#8ff5e6', 90); e.ring.forEach(([x, y], i) => i % 4 || spark(x, y, 1, '#ffb347', 60))
  S.ring(e.n); navigator.vibrate?.(Math.min(60, 12 + e.n * 5)); ui.shake = Math.min(1, .15 + e.n * .08); slow = Math.min(.42, .1 + e.n * .04)
}
const step = dt => {
  if (g.state !== 'play') { ui.sinceEnd += dt; if (!carded && ui.sinceEnd > (g.state === 'won' ? .9 : .42)) card(); return }
  const s = ui.stick, m = s ? Math.hypot(s.dx, s.dy) : 0; ui.moving = m > 7
  if (g.t === 0 && !ui.moving) return
  slow = Math.max(0, slow - dt); acc += dt * (slow > 0 ? .22 : 1)
  while (acc >= 1 / 120 && g.state === 'play') { const had = g.rope[0]; C.tick(g, ui.moving ? s.dx : 0, ui.moving ? s.dy : 0, 1 / 120); acc -= 1 / 120; if (had && g.rope[0] !== had) ui.off = g.rope.length ? ui.off + 1 : 0 }
  for (const e of g.events) ringed(e); g.events.length = 0
  if (g.wave !== waves) { waves = g.wave; S.omen() } if (ui.moving && (foot += dt) > .19) { foot = 0; S.step() }
  ui.target = -1; let near = 44; for (let i = 0; i < g.rope.length - 22; i++) { const d = Math.hypot(g.x - g.rope[i][0], g.y - g.rope[i][1]); if (d < near && g.ghosts.some(e => C.inside(g.rope.slice(i), e.x, e.y))) { near = d; ui.target = i } }
  hud()
  if (g.state === 'lost') { ui.shake = 1; S.caught(); navigator.vibrate?.(90); spark(g.x, g.y, 14, '#ff8a5c', 120); release() }
  if (g.state === 'won') { S.dawn(); for (const e of g.ghosts) spark(e.x, e.y, 7, '#ffe9a6', 70); g.ghosts = []; g.marks = []; release() }
}
const frame = now => {
  const dt = Math.min(.05, before ? (now - before) / 1000 : 0); before = now; ui.time += dt; step(dt)
  for (const b of ui.burns) b.t += dt; ui.burns = ui.burns.filter(b => b.t < .55); for (const p of ui.pops) p.t += dt; ui.pops = ui.pops.filter(p => p.t < 1.25)
  for (const s of ui.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 120 * dt; s.a -= dt * 1.7 } ui.sparks = ui.sparks.filter(s => s.a > 0); ui.shake = Math.max(0, ui.shake - dt * 3.5)
  scene(ctx, v, g, ui); requestAnimationFrame(frame)
}
window.__geum = { get state() { return { state: g.state, t: g.t, score: g.score, rings: g.rings, big: g.best, best, runs, card: carded, ghosts: g.ghosts.length, x: g.x, y: g.y, rope: g.rope.length, finger: finger !== null, sinceEnd: ui.sinceEnd } }, get game() { return JSON.parse(JSON.stringify({ ...g, hit: null })) } }
size(); start(); requestAnimationFrame(frame)

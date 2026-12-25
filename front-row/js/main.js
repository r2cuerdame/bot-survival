import * as C from './core.js'
import { scene } from './draw.js'
import * as S from './sound.js'
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d'), v = {}
const load = () => { try { return +localStorage.getItem('front-row.best') || 0 } catch { return 0 } }, save = n => { try { localStorage.setItem('front-row.best', n) } catch {} }
const forced = new URLSearchParams(location.search).get('seed')
const ui = { time: 0, dt: 0, trails: [], pops: [], whale: 0, shake: 0, hint: true, last: 0 }
let g, best = load(), finger = null, from, over = 0, acc = 0, before = 0, runs = 0, wob = 0
const start = () => {
  g = C.newRun(forced !== null ? +forced + runs : Math.random() * 1e9 | 0); runs++
  Object.assign(ui, { trails: [], pops: [], falling: null, show: false, aim: null, mover: -1 }); over = 0; $('end').hidden = true; hud()
}
const hud = () => { $('goal').textContent = `앞줄 ${g.seats} / ${C.NEED}`; $('score').textContent = g.score; $('best').textContent = best ? `최고 ${best}` : ''; $('tip').textContent = ui.hint ? '아래로 끌었다 놓아요\n빨간 자리에 6마리, 빠지면 끝' : '' }
const size = () => {
  const w = innerWidth, h = innerHeight, dpr = Math.min(3, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr
  const k = Math.min(w / C.W, h / C.H); Object.assign(v, { w, h, dpr, k, ox: (w - C.W * k) / 2, oy: (h - C.H * k) * .45 })
}
const end = () => {
  over = ui.time; const won = g.state === 'won', top = won && g.score > best
  if (top) { best = g.score; save(best) }
  hud(); $('end').className = won ? 'won' : ''; $('end').hidden = false
  $('big').textContent = won ? '만석!' : g.why === 'wet' ? '풍덩!' : '자리가 남았다'
  $('line').textContent = won ? `${g.score}점${top ? ', 새 기록' : ''}` : `${C.NEED}마리 중 ${g.seats}마리 앉혔어요`
}
cv.addEventListener('pointerdown', e => {
  S.wake(); if (finger !== null) return
  if (over) { if (ui.time - over < (g.state === 'won' ? .9 : .25)) return; start() }
  if (g.state !== 'aim') return
  finger = e.pointerId; from = [e.clientX, e.clientY]; ui.aim = { x: 0, y: 0 }; try { cv.setPointerCapture(finger) } catch {}
})
const move = e => { if (e.pointerId !== finger) return; let x = (e.clientX - from[0]) / v.k, y = (e.clientY - from[1]) / v.k; const p = Math.hypot(x, y), m = Math.min(1, C.MAXPULL / (p || 1)); ui.aim = { x: x * m, y: y * m } }
addEventListener('pointermove', move)
addEventListener('pointerup', e => {
  if (e.pointerId !== finger) return
  move(e); const a = ui.aim; finger = null; ui.aim = null
  if (C.launch(g, a.x, a.y)) { ui.last = Math.hypot(a.x, a.y); ui.mover = g.birds.at(-1).id; ui.trails.push({ a: 1, id: ui.mover, p: [[C.START.x, C.START.y]] }); if (ui.trails.length > 3) ui.trails.shift(); S.push(ui.last); if (ui.hint) { ui.hint = false; hud() } }
})
addEventListener('pointercancel', e => { if (e.pointerId === finger) { finger = null; ui.aim = null } })
document.addEventListener('gesturestart', e => e.preventDefault())
document.addEventListener('visibilitychange', () => { before = 0; if (document.hidden) S.slide(0) })
$('mute').onclick = () => { const on = $('mute').textContent === '소리 끔'; S.wake(); S.setOn(on); $('mute').textContent = on ? '소리 켬' : '소리 끔' }
addEventListener('resize', size)
const step = dt => {
  if (g.state !== 'slide') { S.slide(0); return }
  const risky = g.birds.some(b => { const s = Math.hypot(b.vx, b.vy); return s > 0 && s < 190 && C.edge(g, b.x) - b.y < 46 })
  acc += dt * (risky ? .55 : 1)
  while (acc >= 1 / 240 && g.state === 'slide') { C.tick(g); acc -= 1 / 240 }
  if (g.state !== 'slide') acc = 0
  const m = g.birds.find(b => b.id === ui.mover), tr = ui.trails.at(-1); if (tr && m) tr.p.push([m.x, m.y])
  S.slide(Math.max(...g.birds.map(b => Math.hypot(b.vx, b.vy))))
  for (const h of g.hits) if (h.v > 25) { S.bump(h.v); ui.shake = Math.min(1, h.v / 300); navigator.vibrate?.(8) }
  g.hits.length = 0
  if (g.state === 'slide') return
  S.slide(0)
  if (g.why === 'wet') { ui.falling = { x: g.wet.x, y0: g.wet.y, vx: g.wet.vx, t: 0, hit: 0 }; S.fall(); g.seats = g.birds.filter(b => b.seated && b !== g.wet).length; return }
  for (const b of g.birds) if (b.fresh) { const big = b.pts >= 20; ui.pops.push({ x: b.x, y: b.y, a: 1, big, text: big ? `아슬아슬 +${b.pts}` : `+${b.pts}` }); S.seat(b.pts); b.fresh = false }
  hud(); if (g.state === 'won') { ui.show = true; S.win() } if (g.state !== 'aim') end()
}
const frame = now => {
  const dt = Math.min(.05, before ? (now - before) / 1000 : 0); before = now; ui.dt = dt; ui.time += dt
  step(dt)
  const f = ui.falling; if (f) { f.t += dt; if (!f.hit && f.y0 + 20 * f.t + 620 * f.t * f.t >= C.edge(g, f.x) + 84) { f.hit = ui.time; S.splash(); navigator.vibrate?.(60); ui.shake = 1; end() } }
  ui.whale += ((ui.show ? 1 : g.seats / C.NEED * .9) - ui.whale) * Math.min(1, dt * (ui.show ? 5 : 2)); ui.shake = Math.max(0, ui.shake - dt * 5)
  for (const p of ui.pops) p.a -= dt * .9; ui.pops = ui.pops.filter(p => p.a > 0); for (const m of ui.trails) m.a = Math.max(.35, m.a - dt * .3)
  if (g.state === 'aim' && ui.time > wob && g.birds.some(b => b.seated && C.edge(g, b.x) - b.y < 9)) { wob = ui.time + .9; S.wobble() }
  scene(ctx, v, g, ui); requestAnimationFrame(frame)
}
window.__row = { get state() { return { state: g.state, why: g.why, seats: g.seats, score: g.score, left: g.left, best, runs, over: over > 0, t: ui.time, k: v.k, ox: v.ox, oy: v.oy, birds: g.birds.map(b => [b.x, b.y]) } }, get game() { return C.clone(g) } }
size(); start(); requestAnimationFrame(frame)

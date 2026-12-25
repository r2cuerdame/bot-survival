import { C, TAU, lerp, clamp, ease, circ, ell, box, arc, at } from './draw.js'
import { scenes } from './scenes.js'
import * as S from './sound.js'
const $ = i => document.getElementById(i), cv = $('c'), g = cv.getContext('2d')
let W, H, dpr, k, ox, oy, s, idx = 0, t = 0, idle = 0, held = null, fly = null, shut = [], wipe = null, last = 0, told = '', count = 0, sound = true
const size = () => { W = innerWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; k = Math.min(W / 390, H / 700); ox = (W - 390 * k) / 2; oy = (H - 700 * k) / 2 }
addEventListener('resize', size); size()
const thing = id => s.things.find(o => o.id === id)
const world = (o, x, y) => { const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0); return [o.x + x * c - y * n, o.y + x * n + y * c] }
const local = (o, x, y) => { const c = Math.cos(o.rot || 0), n = Math.sin(o.rot || 0), a = x - o.x, b = y - o.y; return [a * c + b * n, b * c - a * n] }
const where = h => h === held?.h ? [held.x, held.y] : h === fly?.h ? [fly.x, fly.y] : world(thing(h.host), h.x, h.y)
const under = (x, y) => [...s.things].reverse().find(o => o.hit && o.hit(...local(o, x, y)))
const api = { on: id => s.holes.filter(h => h.host === id) }
const load = i => {
  idx = i; s = scenes[i](); idle = 0; held = fly = null; shut = []; count = 0; S.setWater(0)
  $('next').hidden = true; $('again').hidden = !i
  $('slip').hidden = !i; $('no').textContent = i ? `주문 ${i} / ${scenes.length - 1}, ${s.who}` : ''; $('say').textContent = s.say
  $('slip').classList.remove('in'); void $('slip').offsetWidth; $('slip').classList.add('in')
}
const go = i => { if (wipe) return; wipe = { k: 0, i, x: W / 2, y: H / 2 } }
const finish = () => {
  s.over2 = true; S.setWater(0); if (!idx) return go(1)
  S.win(); $('no').textContent = `${s.who}, 고맙습니다`; $('say').textContent = s.thanks
  const mine = s; setTimeout(() => { if (s !== mine) return; $('next').textContent = idx === scenes.length - 1 ? '가게 다시 열기' : '다음 주문'; $('next').hidden = false }, 700)
}
const point = e => [(e.clientX - ox) / k, (e.clientY - oy) / k]
cv.addEventListener('pointerdown', e => {
  S.wake(); if (held || fly || wipe || s.lock) return
  const [x, y] = point(e); let b = null, bd = 1e9
  for (const h of s.holes) { const [a, c] = where(h), d = Math.hypot(a - x, c - y); if (d < Math.max(h.r + 14, 36) && d < bd) { b = h; bd = d } }
  if (!b) { const o = under(x, y); if (o) { o.j = 1; S.boing() } return }
  cv.setPointerCapture?.(e.pointerId); idle = 0
  const [a, c] = where(b), o = thing(b.host)
  shut.push({ host: b.host, x: b.x, y: b.y, r: b.now, k: 0 }); o.j = 1
  held = { h: b, id: e.pointerId, from: { host: b.host, x: b.x, y: b.y, r: b.r }, x: a, y: c, tx: x, ty: y, up: e.pointerType === 'touch' ? 42 : 0, k: 0 }
  b.host = null; b.r = Math.max(26, Math.min(40, b.r * 1.25)); s.held = true; S.pick()
})
cv.addEventListener('pointermove', e => { if (held?.id === e.pointerId) [held.tx, held.ty] = point(e) })
const back = () => { fly = { h: held.h, x: held.x, y: held.y, sx: held.x, sy: held.y, from: held.from, k: 0 }; held = null; s.held = false; S.boing() }
const put = (h, o, p) => { h.host = o.id; h.x = p.x; h.y = p.y; h.r = p.r; o.j = 1; S.plop(); s.drop?.(h) }
cv.addEventListener('pointerup', e => {
  if (held?.id !== e.pointerId) return
  [held.tx, held.ty] = point(e); held.x = held.tx; held.y = held.ty - held.up * ease(held.k * 6); idle = 0
  const o = under(held.x, held.y), p = o?.slot(...local(o, held.x, held.y), held.h)
  if (!p) return back()
  const h = held.h; if (o.id !== held.from.host || p.x !== held.from.x) count++
  held = null; s.held = false; put(h, o, p)
})
cv.addEventListener('pointercancel', e => { if (held?.id === e.pointerId) back() })
$('next').onclick = () => { S.wake(); go((idx + 1) % scenes.length) }
$('again').onclick = () => { S.wake(); if (!held) go(idx) }
$('mute').onclick = () => { S.wake(); sound = !sound; S.setOn(sound); $('mute').textContent = sound ? '소리 켬' : '소리 끔'; $('mute').setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기') }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (held) back(); S.setWater(0) } })

const rimmed = (o, x, y, r) => {
  if (r < 1) return
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.beginPath(); g.rect(x - r - 9, y - r - 9, 2 * r + 18, 2 * r + 18); g.moveTo(x + r * 1.07, y + r * .16); g.arc(x + r * .1, y + r * .16, r * .97, 0, TAU, true); g.fillStyle = `rgba(18,24,47,${.4 * clamp((160 - r) / 90)})`; g.fill(); g.restore()
  arc(g, x, y, r + (o.rw || 3) / 2 - .5, 0, TAU, o.rw || 3, o.rim || C.cream)
}
const draw = () => {
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy)
  s.back(g, t)
  const free = held || fly, hov = free && under(free.x, free.y), fr = free ? free.h.now : 0
  for (const o of s.things) {
    g.save(); g.translate(o.x, o.y); if (o.rot) g.rotate(o.rot)
    if (o.j > 0 && o.px !== undefined) { const q = Math.sin(o.j * 12) * o.j * .09; g.translate(o.px, o.py); g.scale(1 + q, 1 - q); g.translate(-o.px, -o.py) }
    const cut = [...s.holes.filter(h => h.host === o.id).map(h => [h.x, h.y, h.now]), ...shut.filter(h => h.host === o.id).map(h => [h.x, h.y, h.r * (1 - ease(h.k))])]
    if (hov === o) cut.push([...local(o, free.x, free.y), fr])
    g.save()
    for (const [x, y, r] of cut) if (r > .5) { g.beginPath(); g.rect(-3000, -3000, 6000, 6000); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU, true); g.clip() }
    o.draw(g, t); g.restore()
    for (const [x, y, r] of cut) rimmed(o, x, y, r)
    g.restore()
  }
  s.over?.(g, t)
  if (free) {
    const w = Math.sin(t * 14) * .05
    if (!hov) at(g, free.x, free.y, 0, 1 + w, 1 - w, () => { circ(g, 0, 0, fr, '#0d1228'); arc(g, 0, 0, fr * .66, t * 4, t * 4 + 4, 2.5, '#ffffff2e'); arc(g, 0, 0, fr * .36, -t * 5, -t * 5 + 4, 2.5, '#ffffff2e') })
    at(g, free.x, free.y, 0, 1 + w, 1 - w, () => arc(g, 0, 0, fr + 2, 0, TAU, 4.5, C.cream))
  }
  if (!free && !s.done && idle > s.hintAfter && !wipe) {
    const p = s.hint?.(); if (p) { const c = (idle - s.hintAfter) % 2.6, m = ease(clamp((c - .5) / 1.2)), x = lerp(p[0], p[2], m), y = lerp(p[1], p[3], m); g.globalAlpha = clamp(c * 4) * clamp((2.4 - c) * 4); if (m > .02) arc(g, x, y, 19, 0, TAU, 4, C.cream); at(g, x, y, -.35, 1, 1, () => { box(g, -8, -2, 18, 46, 9, C.ink); box(g, -6, 0, 14, 44, 7, C.cream); ell(g, 1, 42, 17, 13, C.ink); ell(g, 1, 43, 15, 11, C.cream) }); g.globalAlpha = 1 }
  }
  if (wipe) { g.setTransform(dpr, 0, 0, dpr, 0, 0); const r = Math.hypot(W, H) * .52 * (wipe.k < 1 ? 1 - ease(wipe.k) : ease(wipe.k - 1)); g.beginPath(); g.rect(0, 0, W, H); g.moveTo(wipe.x + r, wipe.y); g.arc(wipe.x, wipe.y, r, 0, TAU, true); g.fillStyle = '#0d1228'; g.fill() }
}
const step = dt => {
  t += dt; if (!held) idle += dt
  if (wipe) { wipe.k += dt * 2.6; if (wipe.k >= 1 && !wipe.sw) { wipe.sw = 1; load(wipe.i) } if (wipe.k >= 2) wipe = null }
  if (held) { held.k += dt; const q = 1 - Math.exp(-dt * 30); held.x = lerp(held.x, held.tx, q); held.y = lerp(held.y, held.ty - held.up * ease(held.k * 6), q) }
  if (fly) { fly.k += dt * 4; const o = thing(fly.from.host), [x, y] = world(o, fly.from.x, fly.from.y), m = ease(fly.k); fly.x = lerp(fly.sx, x, m); fly.y = lerp(fly.sy, y, m); if (fly.k >= 1) { const f = fly; fly = null; put(f.h, o, f.from) } }
  for (const h of s.holes) if (!(s.lock)) h.now = lerp(h.now, h.r, 1 - Math.exp(-dt * 16))
  for (const h of shut) h.k += dt * 5; shut = shut.filter(h => h.k < 1)
  for (const o of s.things) if (o.j > 0) o.j = Math.max(0, o.j - dt * 2.4)
  const free = held || fly; s.hp = free ? [free.x, free.y] : null
  if (!s.over2) { s.step(dt, api, t); if (s.done) finish() } else if (s.name !== 'moon') s.step(dt, api, t)
  const tip = s.over2 ? '' : s.tip(); if (tip !== told) { told = tip; $('tip').textContent = tip }
}
const loop = n => { const dt = Math.min(.05, (n - last) / 1000 || 0); last = n; step(dt); draw(); requestAnimationFrame(loop) }
load(0)
document.fonts.load('20px Jua').finally(() => requestAnimationFrame(loop))
window.__holes = {
  get state() { return { idx, name: s.name, done: !!s.over2, busy: !!(wipe || fly || held), hosts: s.holes.map(h => h.host), pos: s.holes.map(h => { const [x, y] = where(h); return [ox + x * k, oy + y * k] }), k, ox, oy, count, st: { pool: s.pool, tub: s.tub, grow: s.grow, sink: s.sink, up: s.up } } },
  go, at: (x, y) => [ox + x * k, oy + y * k]
}

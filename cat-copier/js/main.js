import { W, H, ROW, ROWS, xAt, roll, fresh } from './core.js'
import { levels } from './levels.js'
import * as D from './draw.js'
import * as S from './sound.js'
const $ = i => document.getElementById(i), cv = $('c'), g = cv.getContext('2d'), paper = document.createElement('canvas'), pg = paper.getContext('2d')
paper.width = W * 2; paper.height = H * 2
const SLACK = 14
let vw, vh, dpr, k, ox, oy, idx = 0, lv, T, sprites, clock = 0, t = 0, last = 0, y = 0, top = 0, bottom = H, target = 0, grab = null, mode = 'scan', run = null, step = 0, fails = 0, idle = 0, speed = 0, pace = 0, slide = 0, trace = null, sound = true, prints = []
const size = () => {
  vw = innerWidth; vh = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr
  const up = document.querySelector('header').getBoundingClientRect().bottom + 10, low = vh - $('tip').getBoundingClientRect().top + 8
  k = Math.min((vw - 12) / W, (vh - up - low) / H); ox = (vw - W * k) / 2; oy = up + Math.max(0, (vh - up - low - H * k) / 2)
}
addEventListener('resize', size); size()
const say = s => { if ($('tip').textContent !== s) $('tip').textContent = s }
const dots = () => { $('dots').innerHTML = levels.map((_, i) => `<i class="${prints[i] ? 'done' : i === idx ? 'on' : ''}"></i>`).join('') }
const load = i => {
  idx = i; lv = levels[i]; clock = 0; T = fresh(); sprites = lv.things.map(D.sprite); pg.clearRect(0, 0, W * 2, H * 2)
  top = Math.min(...lv.things.map(o => o.y0)) - 26; bottom = Math.max(...lv.things.map(o => o.y1)) + 8; y = target = top
  for (let r = 0; r * ROW < top; r++) T[r] = 0
  mode = 'scan'; run = trace = null; fails = 0; idle = 0; slide = -1; grab = null
  $('name').textContent = `${i + 1}. ${lv.name}`; $('next').hidden = true; $('again').hidden = false; say(lv.tip); dots()
}
const freeze = (a, b, ta, tb) => {
  const time = v => b > a ? ta + (tb - ta) * Math.max(0, Math.min(1, (v - a) / (b - a))) : tb
  for (let r = Math.ceil(a / ROW); r * ROW < b && r < ROWS; r++) if (T[r] < 0) T[r] = time(r * ROW)
  pg.clearRect(0, a * 2, W * 2, (b - a) * 2); lv.things.forEach((o, i) => D.stamp(pg, o, sprites[i], a, b, time))
}
const melt = to => { for (let r = Math.ceil(to / ROW); r < ROWS; r++) T[r] = -1; pg.clearRect(0, to * 2, W * 2, H * 2); for (const o of lv.things) if (o.kind === 'cat' && to <= o.y0) pg.clearRect(0, (o.y0 - 12) * 2, W * 2, H * 2); trace = null }
const down = e => {
  S.wake(); if (grab || mode === 'win' || mode === 'show' || mode === 'roll') return
  cv.setPointerCapture?.(e.pointerId); grab = { id: e.pointerId, y: e.clientY, from: y }; target = y; idle = pace = 0
}
cv.addEventListener('pointerdown', down)
cv.addEventListener('pointermove', e => { if (grab?.id === e.pointerId) target = grab.from + (e.clientY - grab.y) / k })
const up = e => { if (grab?.id === e.pointerId) { grab = null; target = y } }
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
$('again').onclick = () => { S.wake(); if (mode === 'show') { prints = []; load(0) } else load(idx) }
$('next').onclick = () => { S.wake(); if (idx + 1 < levels.length) load(idx + 1); else show() }
$('mute').onclick = () => { S.wake(); sound = !sound; S.setOn(sound); $('mute').textContent = sound ? '소리 켬' : '소리 끔' }
document.addEventListener('visibilitychange', () => { if (document.hidden) { grab = null; target = y; S.scan(0) } })
const show = () => { mode = 'show'; $('next').hidden = true; $('name').textContent = '오늘의 복사본'; say('고양이는 무사해요'); step = 0; S.win() }
const sheet = (c, i) => {
  const l = levels[i]; c.fillStyle = '#fff8e8'; c.fillRect(0, 0, W, H)
  for (const b of l.fixed) D.fixed(c, b, true)
  c.drawImage(paper, 0, 0, W, H); for (const o of l.things) D.outline(c, o, T)
}
const keep = () => { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = W; c.height = H; sheet(q, idx); D.cheese(q, ...lv.cheese); for (let i = 0; i < run.path.length; i += 9) D.ell(q, run.path[i][0], run.path[i][1], 2, 2, '#d6455d'); prints[idx] = c }
const release = () => { mode = 'roll'; run = roll(lv, T); step = 0; grab = null; S.scan(0); S.go(); say('') }
const settle = () => {
  if (run.win) { mode = 'win'; keep(); dots(); S.win(); slide = 0; say('치즈 도착'); $('next').textContent = idx + 1 < levels.length ? '다음 장' : '복사본 보기'; $('next').hidden = false; return }
  fails++; S.fail(); trace = run.path; mode = 'fail'; slide = 0; y = target = bottom
  say(fails === 2 && idx < 3 ? '고양이가 왼쪽에 왔을 때 시작해요' : '위로 끌면 녹아요. 다시 얼려요')
}
const update = dt => {
  t += dt; clock += dt; step += dt
  if (mode === 'scan' || mode === 'fail') {
    if (!grab) idle += dt
    const was = y
    if (mode === 'fail') { slide += dt; if (grab && target > y - SLACK) { if (target > y) { grab.from -= target - y; target = y } } }
    if (grab && target > y && mode === 'scan') { pace += ((target - y) * 13 - pace) * (1 - Math.exp(-dt * 26)); const n = Math.min(bottom, Math.max(y, Math.min(target, y + pace * dt))); freeze(y, n, clock - dt, clock); y = n; if (y >= bottom - 1.5) { freeze(y, H, clock, clock); y = H; speed = 0; return release() } }
    else if (grab && target < y - SLACK) { const n = Math.max(top, target + SLACK); if (n < y) { if (mode === 'fail') { mode = 'scan'; say(lv.tip) } melt(n); y = n; if (Math.floor(was / 24) !== Math.floor(y / 24)) S.thaw() } if (target < top - SLACK) { grab.from += top - SLACK - target; target = top - SLACK } }
    speed += ((y - was) / Math.max(dt, .001) - speed) * .25; S.scan(speed)
  } else if (mode === 'roll') {
    const i = Math.min(run.path.length - 1, Math.floor(step * 60)); for (let n = run.at || 0; n < i; n++) if (run.path[n][3] > 90) S.bump(run.path[n][3]); run.at = i
    if (i >= run.path.length - 1) settle()
  } else if (mode === 'win') slide += dt
}
const hand = (x, v, a) => { g.save(); g.globalAlpha = a; g.translate(x, v); D.ell(g, 0, 0, 17, 17, '#ffffff66'); D.line(g, [[2, 4], [13, 40]], 19, D.INK); D.line(g, [[2, 4], [13, 40]], 14, '#fff8e8'); g.restore() }
const scene = () => {
  const s = mode === 'fail' || mode === 'win' || mode === 'roll' ? H : y
  g.fillStyle = '#143c44'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#ffffff09'; for (let i = -6; i < 9; i++) { g.beginPath(); const q = i * 90; g.moveTo(q, H); g.lineTo(q + 330, 0); g.lineTo(q + 360, 0); g.lineTo(q + 30, H); g.fill() }
  for (const b of lv.fixed) D.fixed(g, b, false)
  D.cheese(g, ...lv.cheese, 1, t)
  if (s < H) { g.save(); g.beginPath(); g.rect(0, s, W, H - s); g.clip(); for (const o of lv.things) { g.save(); g.translate(xAt(o, clock), o.y0); D.thing(g, o, false, o.y0 > s ? -1 : 0, t); g.restore() } g.restore() }
  g.save(); g.beginPath(); g.rect(0, 0, W, s); g.clip(); sheet(g, idx)
  const eaten = mode === 'win'; if (!eaten) D.cheese(g, ...lv.cheese, 1, t)
  if (trace) for (let i = 0; i < trace.length; i += 7) D.ell(g, trace[i][0], trace[i][1], 2, 2, '#d6455d')
  g.restore()
  if (s < H) {
    const q = g.createLinearGradient(0, s, 0, s + 70); q.addColorStop(0, '#9dffd870'); q.addColorStop(1, '#9dffd800'); g.fillStyle = q; g.fillRect(0, s, W, 70)
    g.fillStyle = '#e8fff6'; g.fillRect(0, s - 2, W, 5); g.fillStyle = '#3fe0a5'; g.fillRect(0, s + 3, W, 2.5)
    g.beginPath(); g.roundRect(W - 46, s - 13, 40, 27, 9); g.fillStyle = '#2f9e73'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#e8fff6'; g.stroke()
    for (const d of [-1, 1]) D.line(g, [[W - 32, s + d * 3], [W - 26, s + d * 8], [W - 20, s + d * 3]], 2.5, '#e8fff6')
  }
  let m = [...lv.mouse, 0], mood = ''
  if (mode === 'roll' || mode === 'win') { m = run.path[mode === 'win' ? run.path.length - 1 : Math.min(run.path.length - 1, Math.floor(step * 60))]; if (eaten) { mood = 'happy'; const q = Math.min(1, slide * 5); m = [m[0] + (lv.cheese[0] - m[0]) * q, m[1] + (lv.cheese[1] + 3 - m[1]) * q - Math.abs(Math.sin(slide * 7)) * 12 * Math.exp(-slide * .8) * q, m[2] * (1 - q)] } }
  if (mode === 'fail' && slide < .9) { m = run.path.at(-1); mood = 'dizzy' }
  D.mouse(g, m[0], m[1], m[2] || 0, mood, t)
  if (eaten) for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 14 + 60 * Math.min(1, slide * 1.6), f = 1 - Math.min(1, slide * 1.1); D.ell(g, lv.cheese[0] + Math.cos(a) * r, lv.cheese[1] + Math.sin(a) * r, 4 * f, 4 * f, '#ffc531') }
  if (mode === 'scan' && !grab && idle > 1.6 && !idx) { const c = (idle - 1.6) % 3, a = Math.min(1, c * 4) * Math.max(0, Math.min(1, (2.8 - c) * 4)); hand(250, y + 30 + Math.min(1, c / 2.4) * 130, a) }
  if (mode === 'fail' && !grab && slide > 1.2 && idx < 2) { const c = (slide - 1.2) % 2.2, a = Math.min(1, c * 4) * Math.max(0, Math.min(1, (2 - c) * 4)); hand(290, 420 - Math.min(1, c / 1.6) * 170, a) }
}
const album = () => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); const w = Math.min(vw * .44, (vh - 212) / 3 / H * W * 1.02), h = w * H / W, gap = Math.min(12, vw * .03), y0 = 58
  prints.forEach((c, i) => { const m = Math.max(0, Math.min(1, step * 2.2 - i * .4)), e = 1 - (1 - m) ** 3, col = i % 2, row = Math.floor(i / 2), x = i === 4 ? vw / 2 : vw / 2 + (col ? 1 : -1) * (w + gap) / 2, q = y0 + h / 2 + row * (h + gap); g.save(); g.translate(x, q + (1 - e) * vh); g.rotate((i % 2 ? 1 : -1) * .025); g.fillStyle = '#1d2b4f30'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h); g.drawImage(c, -w / 2, -h / 2, w, h); g.restore() })
}
const draw = () => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#e9dcc3'; g.fillRect(0, 0, vw, vh); if (mode === 'show') return album()
  g.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy); g.beginPath(); g.roundRect(-5, -5, W + 10, H + 10, 10); g.fillStyle = '#1d2b4f'; g.fill()
  g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 5); g.clip(); scene(); g.restore()
}
const loop = n => { const dt = Math.min(.05, (n - last) / 1000 || 0); last = n; update(dt); draw(); requestAnimationFrame(loop) }
load(0); document.fonts.load('20px Jua').finally(() => requestAnimationFrame(loop))
window.__copier = { get state() { return { idx, mode, y, clock, top, bottom, k, ox, oy, fails, why: run?.why, prints: prints.filter(Boolean).length } }, load }

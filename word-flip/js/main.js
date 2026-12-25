import { STAGES, OPEN, flip, swap, solve } from './hangul.js'
import { body, tail, strokes, back, front, COLOR, mix } from './letters.js'
import { sfx, wake, toggle } from './sound.js'

const $ = id => document.getElementById(id)
const cv = $('c'), g = cv.getContext('2d')
const TIPS = ['글자를 톡 눌러 뒤집어 보세요', '받침을 끌어 다른 글자에 놓아 보세요', '이제 둘 다 써 보세요', '바로 안 되면 하나를 먼저 바꿔요', '지나간 글자도 다시 쓸 수 있어요', '마지막 책장이에요']
const SAY = { 곰: '곰이 안 비켜...', 물: '물이 깊어...', 불: '앗, 뜨거워!', 벽: '벽이 너무 높아...', 강: '강이 너무 넓어...', 논: '발이 푹푹 빠져...', 문: '문이다!', 북: '북이다! 둥!', 별: '별이 됐어!', 감: '감이다, 냠!', 공: '공이다!', 국: '따끈한 국이네', 굴: '굴이다!' }
const CHEER = ['곰을 뒤집으면 문!', '불과 벽이 북과 별로!', '강과 곰이 공감했어요', '논을 뒤집어 국, 다시 굴!', '문 하나로 두 층을 지났어요', '책장을 끝까지 지났어요!']
const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }

let W, H, stage = 0, words = [], look = [], kid, log = [], count = 0, drag = null, fly = [], bits = [], hintOn = null, playing = false, done = false, T = 0, idle = 0, say = null
let cleared = new Set(read('wordFlip.cleared') || [])

function size() {
  const d = Math.min(devicePixelRatio || 1, 2.5)
  W = innerWidth; H = innerHeight
  cv.width = W * d; cv.height = H * d
  g.setTransform(d, 0, 0, d, 0, 0)
}
addEventListener('resize', size)
size()

const wide = () => Math.min(W, 460)
const geo = () => {
  const n = words.length, top = 104, bottom = H - 84, fh = Math.min(236, (bottom - top) / Math.max(n, 2))
  const s = Math.min(fh * 0.64, wide() * 0.37)
  return { n, fh, s, floor: k => (top + bottom + n * fh) / 2 - k * fh - 16, x: W / 2, l: W / 2 - wide() / 2 + 14, r: W / 2 + wide() / 2 - 14 }
}

function load(i) {
  stage = i; words = [...STAGES[i]]; look = words.map(() => ({ flip: 1, from: null, shake: 0, pop: 0, open: 0, rise: 0 }))
  kid = { floor: 0, u: -0.02, climb: 0, inside: false, step: 0, hop: 0 }
  log = [words.join('')]; count = 0; drag = null; fly = []; bits = []; hintOn = null; done = false; idle = 0; say = null
  $('tip').textContent = TIPS[i]; $('clear').hidden = true; document.body.classList.remove('cleared'); dots()
}
function dots() {
  $('dots').replaceChildren(...STAGES.map((_, i) => {
    const b = document.createElement('button')
    b.className = (cleared.has(i) ? 'done ' : '') + (i === stage ? 'now' : '')
    b.setAttribute('aria-label', `${i + 1}번 책장`)
    b.append(document.createElement('i'))
    b.onclick = () => { if (playing) load(i) }
    return b
  }))
}

const half = () => { const q = geo(); return (q.s * 0.62 + 14) / (q.r - q.l) }
const busy = i => fly.length > 0 || look[i].flip < 1 || (kid.inside && kid.floor === i)
const kidAt = () => kid.floor + (kid.u > 0.5 + half() ? 1 : 0)
function burst(i, c) {
  const q = geo()
  for (let k = 0; k < 16; k++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 130; bits.push({ x: q.x, y: q.floor(i) - q.s / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, c, r: 3 + Math.random() * 5 }) }
}
function changed() { count++; log.push(words.join('')); hintOn = null; idle = 0 }
function speak(c) { say = { text: SAY[c], t: 0 } }

function tryFlip(i) {
  if (busy(i)) return
  const to = flip(words[i])
  if (!to) { look[i].shake = 1; sfx.no(); $('tip').textContent = `${words[i]}은 뒤집어도 다른 물건이 안 돼요`; return }
  look[i].from = words[i]; look[i].flip = 0; words[i] = to
  sfx.turn(); changed()
  setTimeout(() => { sfx[to](); burst(i, COLOR[to]) }, 330)
}
function trySwap(i, j, at) {
  const r = busy(i) || busy(j) ? null : swap(words[i], words[j])
  const q = geo(), home = k => [q.x, q.floor(k)]
  if (!r) {
    fly = [{ c: words[i], a: at, b: home(i), t: 0, to: i, col: COLOR[words[i]], back: true }]
    look[j].shake = 1; sfx.no(); $('tip').textContent = `${words[i]}과 ${words[j]}은 바꿔도 다른 물건이 안 돼요`; return
  }
  fly = [{ c: words[i], a: at, b: home(j), t: 0, to: j, col: COLOR[words[i]] }, { c: words[j], a: home(j), b: home(i), t: 0, to: i, col: COLOR[words[j]] }]
  look[i].from = words[i]; look[j].from = words[j]
  words[i] = r[0]; words[j] = r[1]
  sfx.lift(); changed()
}
function land() {
  const f = fly; fly = []
  if (f[0].back) return
  f.forEach((x, n) => { look[x.to].from = null; look[x.to].pop = 1; burst(x.to, COLOR[words[x.to]]); setTimeout(() => sfx[words[x.to]](), n * 170) })
}

function hit(x, y) {
  const q = geo()
  for (let i = 0; i < q.n; i++) { const fy = q.floor(i); if (Math.abs(x - q.x) < q.s * 0.72 && y > fy - q.s * 1.2 && y < fy + 20) return i }
  return -1
}
cv.addEventListener('pointerdown', e => {
  wake()
  if (!playing || done || drag) return
  const i = hit(e.clientX, e.clientY)
  if (i < 0 || busy(i)) return
  const q = geo()
  drag = { i, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, live: false, ox: q.x - e.clientX, oy: Math.max(-q.s * 0.2, Math.min(q.s * 0.35, q.floor(i) - e.clientY)) }
  cv.setPointerCapture?.(e.pointerId)
})
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return
  drag.x = e.clientX; drag.y = e.clientY
  if (!drag.live && words.length > 1 && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 14) { drag.live = true; sfx.lift() }
})
const tailAt = d => [d.x + d.ox * 0.3, d.y + geo().s * 0.12]
function drop(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return
  const d = drag; drag = null
  if (done) return
  if (!d.live) { if (!cancel && Math.hypot(d.x - d.x0, d.y - d.y0) < 40) tryFlip(d.i); return }
  const j = cancel ? -1 : hit(d.x, d.y)
  if (j >= 0 && j !== d.i) return trySwap(d.i, j, tailAt(d))
  const q = geo()
  fly = [{ c: words[d.i], a: tailAt(d), b: [q.x, q.floor(d.i)], t: 0, to: d.i, col: COLOR[words[d.i]], back: true }]
}
cv.addEventListener('pointerup', e => drop(e, false))
cv.addEventListener('pointercancel', e => drop(e, true))

function finish() {
  done = true; drag = null; cleared.add(stage); write('wordFlip.cleared', [...cleared]); dots(); sfx.win()
  const best = solve(STAGES[stage]).length
  document.body.classList.add('cleared')
  $('tip').textContent = `${log[0].split('').join(' ')} → ${words.join(' ')}`
  $('cheer').textContent = CHEER[stage] + (count > best ? ` ${count}번 만에` : '')
  $('next').textContent = stage === STAGES.length - 1 ? '처음 책장으로' : '다음 책장'
  setTimeout(() => { if (done) $('clear').hidden = false }, 700)
}

function walk(dt) {
  if (done) return
  const h = half(), k = kid
  if (k.climb > 0) { k.climb += dt / 0.65; k.step += dt * 9; if (k.climb >= 1) { k.climb = 0; k.floor++; k.u = 0 } return }
  const stop = 0.5 - h, c = words[k.floor], still = fly.length || look[k.floor].flip < 1
  if (!k.inside && k.u >= stop && k.u < 0.5 + h) {
    if (still) return
    if (!OPEN.has(c)) { if (!k.told || k.told !== c + k.floor) { k.told = c + k.floor; speak(c) } return }
    if (drag?.live && drag.i === k.floor) return
    if (drag?.i === k.floor) drag = null
    k.inside = true; speak(c)
    if (c === '북' || c === '공' || c === '감') sfx[c]()
  }
  k.u += dt * (k.inside ? 0.5 : 0.42)
  const was = Math.floor(k.step / Math.PI); k.step += dt * 11
  if (Math.floor(k.step / Math.PI) !== was && !k.hop) sfx.walk()
  if (k.inside && k.u >= 0.5 + h) k.inside = false
  if (k.u >= 1) { k.u = 1; if (k.floor === words.length - 1) finish(); else k.climb = 0.001 }
}

function person(x, y, dir, s, step, moving) {
  const q = moving ? Math.sin(step) : 0
  g.save(); g.translate(x, y); g.scale(dir, 1)
  g.lineCap = 'round'; g.strokeStyle = '#3a2a22'; g.lineWidth = s * 0.13
  g.beginPath(); g.moveTo(0, -s * 0.34); g.lineTo(q * s * 0.2, -s * 0.05); g.moveTo(0, -s * 0.34); g.lineTo(-q * s * 0.2, -s * 0.05); g.stroke()
  g.fillStyle = '#3f6fb5'; g.beginPath(); g.roundRect(-s * 0.19, -s * 0.66, s * 0.38, s * 0.4, s * 0.12); g.fill()
  g.strokeStyle = '#2f5794'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(0, -s * 0.56); g.lineTo(-q * s * 0.18 + s * 0.05, -s * 0.36); g.stroke()
  g.fillStyle = '#ffd9b5'; g.beginPath(); g.arc(s * 0.02, -s * 0.84, s * 0.23, 0, 7); g.fill()
  g.fillStyle = '#e24b3b'; g.beginPath(); g.arc(s * 0.0, -s * 0.89, s * 0.245, Math.PI, 0); g.fill(); g.beginPath(); g.roundRect(s * 0.02, -s * 0.92, s * 0.36, s * 0.07, s * 0.03); g.fill()
  g.fillStyle = '#2a1a14'; g.beginPath(); g.arc(s * 0.12, -s * 0.79, s * 0.032, 0, 7); g.fill()
  g.restore()
}
function kidPos(q) {
  const dir = kid.floor % 2 ? -1 : 1, a = dir > 0 ? q.l + 16 : q.r - 16, b = dir > 0 ? q.r - 16 : q.l + 16
  const x = a + (b - a) * kid.u, c = words[kid.floor], m = (kid.u - 0.5) / half()
  let y = q.floor(kid.floor)
  if (kid.inside) { const e = Math.max(0, 1 - m * m); if (c === '북') y -= q.s * (0.95 * Math.min(1, e * 3) + Math.abs(Math.sin(m * 4.7)) * 0.22 * e); if (c === '감' || c === '공' || c === '국') y -= q.s * 1.08 * Math.pow(e, 0.45) }
  if (kid.climb > 0) return { x: b, y: y - q.fh * kid.climb, dir }
  return { x, y, dir }
}

function letter(q, i) {
  const L = look[i], c = words[i], s = q.s, x = q.x, y = q.floor(i)
  const lift = c === '별' ? L.rise : 0
  g.save()
  g.fillStyle = '#5a341c30'; g.beginPath(); g.ellipse(x, y + 3, s * 0.6 * (1 - lift * 0.4), s * 0.055, 0, 0, 7); g.fill()
  const wig = L.shake > 0 ? Math.sin(L.shake * 30) * L.shake * s * 0.07 : 0
  const nudge = hintOn && hintOn.includes(i) ? Math.sin(T * 9) * s * 0.035 : 0
  g.translate(x + wig, y - lift * s * 0.42 - Math.abs(nudge) - (c === '별' ? Math.sin(T * 2) * 3 * lift : 0))
  const sq = L.pop > 0 ? Math.sin(L.pop * 9) * L.pop * 0.16 : 0
  g.scale(1 + sq, 1 - sq)
  if (L.flip < 1) {
    const e = L.flip < 0.5 ? 2 * L.flip * L.flip : 1 - 2 * (1 - L.flip) ** 2, turn = e * Math.PI
    const old = e < 0.5 ? L.from : c, fade = Math.abs(e - 0.5) * 2
    g.translate(0, -Math.sin(e * Math.PI) * s * 0.22)
    g.save(); g.globalAlpha = fade; back(g, old, s, T, 0); g.restore()
    g.save(); g.translate(0, -s * 0.5); g.rotate(turn); g.translate(0, s * 0.5)
    strokes(g, [...body(L.from), ...tail(L.from)], s, mix(COLOR[L.from], COLOR[c], e), turn); g.restore()
    g.save(); g.globalAlpha = fade; if (fade > 0.6) front(g, old, s, T, 0); g.restore()
  } else {
    const moving = fly.some(f => f.to === i) , show = moving && L.from ? L.from : c
    const held = drag?.live && drag.i === i
    back(g, show, s, T, L.open)
    strokes(g, body(show), s, COLOR[show])
    if (!moving && !held) {
      const aim = drag?.live && drag.i !== i
      g.save(); if (aim) g.translate(0, Math.sin(T * 10) * 3); strokes(g, tail(c), s, aim ? mix(COLOR[c], '#ffffff', 0.18) : COLOR[c]); g.restore()
    }
    const near = kid.floor === i && !kid.inside && kid.u >= 0.5 - half() - 0.02 && kid.u < 0.5
    front(g, show, s, T, near ? 1 : 0)
  }
  g.restore()
}

function scene() {
  const q = geo()
  g.fillStyle = '#f4e7cd'; g.fillRect(0, 0, W, H)
  g.strokeStyle = '#e8d6b2'; g.lineWidth = 1; g.beginPath()
  for (let y = 28; y < H; y += 28) { g.moveTo(0, y); g.lineTo(W, y) }
  g.stroke()
  const L = q.l - 10, R = q.r + 10, topY = q.floor(q.n - 1) - q.fh + 16, base = q.floor(0) + 16
  g.fillStyle = '#e9cfa2'; g.fillRect(L, topY, R - L, base - topY)
  g.fillStyle = '#dcbd8a'; for (let i = 0; i < q.n; i++) g.fillRect(L, q.floor(i) - q.fh + 16, R - L, 10)
  g.fillStyle = '#a56a3c'; g.fillRect(L - 8, topY - 8, 10, base - topY + 16); g.fillRect(R - 2, topY - 8, 10, base - topY + 16); g.fillRect(L - 8, topY - 12, R - L + 16, 12)
  for (let i = 0; i < q.n; i++) {
    const y = q.floor(i)
    g.fillStyle = '#b97a47'; g.fillRect(L, y, R - L, 7); g.fillStyle = '#8f5730'; g.fillRect(L, y + 7, R - L, 9)
    if (i < q.n - 1) {
      const x = i % 2 ? q.l + 16 : q.r - 16, y2 = q.floor(i + 1)
      g.strokeStyle = '#8f5730'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath()
      g.moveTo(x - 11, y); g.lineTo(x - 11, y2 - 6); g.moveTo(x + 11, y); g.lineTo(x + 11, y2 - 6)
      for (let r = y - 14; r > y2 - 4; r -= 16) { g.moveTo(x - 11, r); g.lineTo(x + 11, r) }
      g.stroke()
    }
  }
  const last = q.n - 1, ex = last % 2 ? q.l + 14 : q.r - 14, ey = q.floor(last), eh = Math.min(74, q.fh * 0.42)
  g.fillStyle = '#7a4524'; g.beginPath(); g.moveTo(ex - 21, ey); g.lineTo(ex - 21, ey - eh + 21); g.arc(ex, ey - eh + 21, 21, Math.PI, 0); g.lineTo(ex + 21, ey); g.fill()
  g.fillStyle = done ? '#fff7cf' : '#ffd66b'; g.beginPath(); g.moveTo(ex - 15, ey); g.lineTo(ex - 15, ey - eh + 21); g.arc(ex, ey - eh + 21, 15, Math.PI, 0); g.lineTo(ex + 15, ey); g.fill()

  const p = kidPos(q), ks = Math.min(62, q.s * 0.46), blocked = !kid.inside && kid.u >= 0.5 - half() && kid.u < 0.5 && !kid.climb
  const behind = kid.inside && (words[kid.floor] === '문' || words[kid.floor] === '굴')
  const drawKid = () => { if (!done) person(p.x, p.y, p.dir, ks, kid.climb ? T * 14 : kid.step, !blocked) }
  if (!behind) for (let i = 0; i < q.n; i++) letter(q, i)
  else { for (let i = 0; i < q.n; i++) letter(q, i); g.save(); g.globalAlpha = 0.45 + 0.55 * Math.abs((kid.u - 0.5) / half()); drawKid(); g.restore() }
  if (!behind) drawKid()

  if (drag?.live) { const [x, y] = tailAt(drag); g.save(); g.translate(x, y); g.scale(1.12, 1.12); strokes(g, tail(words[drag.i]), q.s, COLOR[words[drag.i]]); g.restore() }
  for (const f of fly) { const e = 1 - (1 - f.t) ** 3, x = f.a[0] + (f.b[0] - f.a[0]) * e + Math.sin(e * Math.PI) * (f === fly[0] ? 40 : -60), y = f.a[1] + (f.b[1] - f.a[1]) * e; g.save(); g.translate(x, y); strokes(g, tail(f.c), q.s, mix(f.col, f.back ? f.col : COLOR[words[f.to]], e)); g.restore() }
  for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / 0.7); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill() }
  g.globalAlpha = 1

  if (say && say.text && !done) {
    g.font = '17px Jua'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = g.measureText(say.text).width + 24, x = Math.max(L + w / 2 + 2, Math.min(R - w / 2 - 2, p.x)), y = Math.max(108, p.y - ks * 1.12 - 22)
    g.globalAlpha = Math.min(1, say.t * 8) * (blocked ? 1 : Math.max(0, Math.min(1, (1.5 - say.t) * 3)))
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(x - w / 2, y - 16, w, 32, 14); g.fill(); g.beginPath(); g.moveTo(p.x - 6, y + 14); g.lineTo(p.x + 6, y + 14); g.lineTo(p.x, y + 23); g.fill()
    g.fillStyle = '#3a2a22'; g.fillText(say.text, x, y + 1); g.globalAlpha = 1
  }
  if (playing && !drag && !count && stage < 2 && idle > 1.6) {
    const k = ((idle - 1.6) % 2.2) / 2.2, a = q.floor(0) - q.s * 0.12, b = stage ? q.floor(1) - q.s * 0.12 : a, e = Math.min(1, Math.max(0, (k - 0.25) / 0.45)), ease = e * e * (3 - 2 * e)
    const x = q.x + q.s * 0.2, y = a + (b - a) * ease, press = k > 0.2 && k < 0.8
    g.globalAlpha = Math.min(1, k * 6, (1 - k) * 6); g.fillStyle = '#fffaf0d8'; g.strokeStyle = '#3a2a22'; g.lineWidth = 3
    g.beginPath(); g.arc(x, y, press ? 17 : 23, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000); frame.last = now; T += dt
  if (playing) { walk(dt); idle += dt }
  if (say) say.t += dt
  look.forEach((L, i) => {
    if (L.flip < 1) { L.flip = Math.min(1, L.flip + dt / 0.5); if (L.flip === 1) { L.from = null; L.pop = 1 } }
    L.shake = Math.max(0, L.shake - dt * 2.4); L.pop = Math.max(0, L.pop - dt * 2.2)
    const near = kid.floor === i && kid.inside ? 1 : 0; L.open += (near - L.open) * Math.min(1, dt * 9)
    const up = words[i] === '별' && !fly.length ? 1 : 0; L.rise += (up - L.rise) * Math.min(1, dt * 4)
  })
  if (fly.length) { fly.forEach(f => (f.t = Math.min(1, f.t + dt / 0.42))); if (fly[0].t === 1) land() }
  bits = bits.filter(b => { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 420 * dt; return b.t < 0.7 })
  scene()
  requestAnimationFrame(frame)
}

$('go').onclick = () => { wake(); $('title').hidden = true; playing = true; load(Math.max(0, STAGES.findIndex((_, i) => !cleared.has(i)))) }
$('next').onclick = () => { wake(); load((stage + 1) % STAGES.length) }
$('again').onclick = () => { if (playing) load(stage) }
$('hint').onclick = () => { if (!playing || done) return; const p = solve(words, kidAt()); if (!p?.length) return; const m = p[0]; hintOn = m.kind === 'flip' ? [m.i] : [m.i, m.j]; $('tip').textContent = m.kind === 'flip' ? '흔들리는 글자를 눌러 보세요' : '흔들리는 두 글자의 받침을 바꿔 보세요' }
$('mute').onclick = () => { wake(); $('mute').textContent = toggle() ? '소리 켬' : '소리 끔' }
document.addEventListener('visibilitychange', () => { frame.last = 0; if (drag) drag = null })

const logo = document.createElement('canvas'), lg = logo.getContext('2d')
logo.width = 440; logo.height = 460; $('bear').append(logo)
let lt = 0
function title(now) {
  if ($('title').hidden) return
  lt = now / 1000
  const k = lt % 5, e = Math.min(1, Math.max(0, k < 2.5 ? k / 0.6 : (k - 2.5) / 0.6)), ease = e * e * (3 - 2 * e), a = k < 2.5 ? '문' : '곰', b = k < 2.5 ? '곰' : '문', s = 300
  lg.clearRect(0, 0, 440, 460); lg.save(); lg.translate(220, 420)
  const face = ease < 0.5 ? a : b, fade = Math.abs(ease - 0.5) * 2
  lg.save(); lg.globalAlpha = fade; back(lg, face, s, lt, 0); lg.restore()
  lg.save(); lg.translate(0, -s / 2); lg.rotate(ease * Math.PI); lg.translate(0, s / 2); strokes(lg, [...body(a), ...tail(a)], s, mix(COLOR[a], COLOR[b], ease), ease * Math.PI); lg.restore()
  if (fade > 0.6) { lg.globalAlpha = fade; front(lg, face, s, lt, 0) }
  lg.restore(); requestAnimationFrame(title)
}
load(0); requestAnimationFrame(frame); requestAnimationFrame(title)
window.__wordFlip = { get state() { return { stage, words: words.join(''), floor: kid.floor, u: kid.u, at: kidAt(), inside: kid.inside, busy: fly.length > 0 || look.some(l => l.flip < 1), done, count, playing } }, spot: i => { const q = geo(); return [q.x, q.floor(i) - q.s * 0.15] } }

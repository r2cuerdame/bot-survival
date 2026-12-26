export const W = 390, NEED = 12, LAMPS = 5
const TAU = Math.PI * 2, KICK = 960
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const measure = p => {
  let a = 0, x = 0, y = 0
  for (let i = 0; i < p.length; i++) { const [q, r] = p[i], [s, t] = p[(i + 1) % p.length], c = q * t - s * r; a += c; x += (q + s) * c; y += (r + t) * c }
  return { area: Math.abs(a / 2), x: a ? x / (3 * a) : 0, y: a ? y / (3 * a) : 0 }
}
export const split = (poly, px, py, nx, ny) => {
  const A = [], B = [], seg = []
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], d = (p[0] - px) * nx + (p[1] - py) * ny, e = (q[0] - px) * nx + (q[1] - py) * ny
    if (d >= 0) A.push(p); if (d <= 0) B.push(p)
    if (d * e < 0) { const t = d / (d - e), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; A.push(m); B.push(m); seg.push(m) }
  }
  return A.length > 2 && B.length > 2 && seg.length > 1 ? { A, B, seg } : null
}
export const clip = (poly, ax, ay, bx, by) => {
  let lo = 0, hi = 1; const m = measure(poly)
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length]; let nx = q[1] - p[1], ny = p[0] - q[0]
    if ((m.x - p[0]) * nx + (m.y - p[1]) * ny > 0) { nx = -nx; ny = -ny }
    const d = (ax - p[0]) * nx + (ay - p[1]) * ny, e = (bx - ax) * nx + (by - ay) * ny
    if (Math.abs(e) < 1e-9) { if (d > 0) return null } else { const t = -d / e; if (e < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t) }
  }
  return hi > lo ? [lo, hi] : null
}
export const ACTS = [
  { name: '첫째 밤', sub: '달이 부서진다', time: 30, fall: 96, gap: 2.15, boss: { name: '쇠별', R: 82, plates: 4, hp: 1, spin: .35 } },
  { name: '둘째 밤', sub: '쇠가 섞여 떨어진다', time: 34, fall: 108, gap: 1.9, boss: { name: '쌍고리 별', R: 90, plates: 5, hp: 1, spin: -.6 } },
  { name: '셋째 밤', sub: '달이 내려온다', time: 36, fall: 120, gap: 1.7, boss: { name: '달', R: 106, plates: 7, hp: 1, spin: .45 } }
]
export const POWERS = {
  bounce: ['튕기는 조각', '벽에 한 번 튕긴다'], pierce: ['무거운 조각', '뚫고 지나간다'], burst: ['잘게 깨기', '파편이 더 멀리 튄다'],
  blast: ['큰 불씨', '폭발이 넓어진다'], edge: ['빠른 숫돌', '큰 베기가 빨리 찬다'], lamp: ['등불 하나', '마을 불을 되살린다']
}
const PAT = {
  one: (g, r) => [['rock', 0, 0]], pair: () => [['rock', -50, 0], ['rock', 50, 0]], side: (g, r) => r() < .5 ? [['rock', -52, 0], ['iron', 52, 0]] : [['iron', -52, 0], ['rock', 52, 0]],
  nest: () => [['iron', -98, 0], ['rock', 0, 0], ['iron', 98, 0]], diag: (g, r) => { const s = r() < .5 ? 1 : -1; return [['rock', -46 * s, 46], ['iron', 46 * s, -46]] },
  cross: (g, r) => { const s = r() < .5 ? 1 : -1; return [['iron', -80 * s, 74], ['rock', 0, 0], ['iron', 80 * s, -74]] }, row: (g, r) => r() < .5 ? [['rock', -98, 0], ['iron', 0, 0], ['rock', 98, 0]] : [['rock', -98, 0], ['rock', 0, 0], ['iron', 98, 0]],
  big: () => [['big', 0, 0]], ember: () => [['iron', -72, -20], ['ember', 0, 0], ['iron', 72, -20], ['rock', 0, 100]], stack: () => [['iron', 0, -98], ['rock', 0, 0]], fuse: (g, r) => { const s = r() < .5 ? 1 : -1; return [['rock', -90 * s, 0], ['ember', 14 * s, 0], ['iron', 90 * s, 34]] }
}
const DECK = [['pair', 'side', 'pair', 'nest', 'big', 'diag', 'one'], ['side', 'nest', 'diag', 'row', 'ember', 'big', 'cross', 'pair'], ['nest', 'diag', 'cross', 'row', 'ember', 'stack', 'fuse', 'big', 'side']]
const LESSON = [['one'], ['pair'], ['side'], ['nest']]
export class Game {
  constructor({ H = 844, seed = 1, lesson = true } = {}) {
    Object.assign(this, { H, G: H - 92, k: Math.min(1, H / 844), r: rng(seed), bodies: [], ev: [], id: 1, t: 0, score: 0, lights: LAMPS, gauge: 0, act: 0, pt: 0, next: .5, phase: 'title', freeze: 0, slow: 0, mercy: 0, blade: null, boss: null, chainTop: 0, cuts: 0, hits: 0, has: {}, lesson: lesson ? 0 : 9, sid: 0, bag: [], wind: 0 })
  }
  emit(k, o) { this.ev.push({ k, ...o }) }
  add(kind, poly, x, y, o = {}) {
    const m = measure(poly), b = { id: this.id++, kind, poly: poly.map(p => [p[0] - m.x, p[1] - m.y]), x: x + m.x, y: y + m.y, a: 0, vx: 0, vy: 0, w: 0, area: m.area, r: Math.sqrt(m.area / Math.PI), ox: m.x, oy: m.y, cuts: [], hot: 0, chain: 0, age: 0, born: 0, hue: Math.floor(this.r() * 5), look: Math.floor(this.r() * 3), seed: this.r() * 1e6 | 0, skip: 0, hp: 1, ...o }
    this.bodies.push(b); return b
  }
  shape(R, n = 13) { const o = this.r() * TAU, e = .9 + this.r() * .18; return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = R * (.92 + this.r() * .13); return [Math.cos(a) * q * e, Math.sin(a) * q / e] }) }
  slab(kind, w, h, x, y, o) { return this.add(kind, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], x, y, { still: true, tw: w, th: h, ...o }) }
  drop(kind, x, y, v) {
    const big = kind === 'big', R = big ? 60 : kind === 'iron' ? 31 : kind === 'ember' ? 33 : 40 + this.r() * 5
    return this.add(big ? 'rock' : kind, this.shape(R), x, y, { fall: v, vy: v, w: (this.r() - .5) * .9, R })
  }
  begin() { this.phase = 'wave'; this.pt = 0; this.next = .25; this.bodies = this.bodies.filter(b => !b.still); this.emit('act', { act: this.act }) }
  formation(name, x) {
    const tilt = this.lesson < 4 || name === 'stack' ? 0 : (this.r() < .5 ? -1 : 1) * (this.act ? .4 + this.r() * .6 : this.r()) * [.75, 1.1, 1.35][this.act], ct = Math.cos(tilt) * 1.16, st = Math.sin(tilt) * 1.16, L = PAT[name](this, this.r).map(([k, x, y]) => [k, x * ct - y * st, x * st + y * ct]), v = ACTS[this.act].fall * this.k * (1 + this.r() * .12) * (this.lesson < 4 ? .92 : 1), lo = Math.min(...L.map(p => p[1])), hi = Math.max(...L.map(p => p[1])), top = Math.max(...L.map(p => p[2])), a = 46 - lo, z = W - 46 - hi, c = x ?? (z < a ? (a + z) / 2 : a) + this.r() * Math.max(0, z - a)
    L.forEach(([k, dx, dy]) => this.drop(k, c + dx, -60 - top + dy, v))
  }
  waves(dt) {
    const A = ACTS[this.act]; this.pt += dt; this.next -= dt
    if (this.lesson < 4) { if (!this.bodies.some(b => !b.crumb && !b.hot) || this.next < -7) { if (this.wait === undefined) this.wait = .35; this.wait -= dt; if (this.wait < 0) { this.formation(LESSON[this.lesson][0], this.lesson === 3 ? 195 : undefined); this.emit('lesson', { n: this.lesson }); this.lesson++; this.next = 0; this.wait = undefined; if (this.lesson === 4) { this.next = 3; this.pt = 0 } } } return }
    if (this.pt > A.time) { if (!this.bodies.some(b => !b.crumb && !b.still) || this.pt > A.time + 5) this.arrive(); return }
    if (this.next > .2 && !this.loose()) this.next = .2
    if (this.next > 0) return
    if (!this.bag.length) { this.bag = [...DECK[this.act]]; for (let i = this.bag.length; i > 1;) { const j = Math.floor(this.r() * i--);[this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]] } }
    this.formation(this.bag.pop()); this.next = A.gap / this.k * (1.08 - .3 * this.pt / A.time) * (.88 + this.r() * .24)
  }
  loose() { return this.bodies.some(b => !b.crumb && !b.still && b.kind !== 'boss' && !b.hot) }
  arrive() {
    const B = { ...ACTS[this.act].boss }; B.R *= Math.pow(this.k, 1.4); const poly = Array.from({ length: 36 }, (_, i) => [Math.cos(i / 36 * TAU) * B.R, Math.sin(i / 36 * TAU) * B.R]); this.phase = 'boss'; this.pt = 0; this.next = 1.4; this.bag = []
    this.boss = this.add('boss', poly, W / 2, -B.R - 40, { R: B.R, spin: B.spin, name: B.name, act: this.act, open: false, plates: Array.from({ length: B.plates }, (_, i) => ({ a: i / B.plates * TAU, hp: B.hp, hit: 0 })) }); this.emit('boss', { name: B.name })
  }
  bossStep(dt) {
    const b = this.boss; this.pt += dt; this.next -= dt; if (!b) return
    const home = 60 + b.R + 34
    if (b.open) { b.vx = b.vy = 0; b.a += .1 * dt; return }
    b.a += b.spin * dt; b.y += (b.y < home ? (home + 20 - b.y) * 1.6 : 6 + this.pt * .1) * dt; b.x = W / 2 + Math.sin(this.pt * .7) * 26; b.plates.forEach(p => p.hit = Math.max(0, p.hit - dt * 4))
    if (b.y + b.R > this.G) { this.hurt(b.x, 2); b.y = home }
    if (this.next > .3 && this.pt > 3 && !this.loose()) this.next = .3
    if (this.next < 0 && b.y > home - 60) {
      const v = ACTS[this.act].fall * this.k * .96, k = this.r(), l = this.r() < .5 ? 1 : -1
      if (k < .5) this.drop('rock', W / 2 + l * 150, -60, v); else if (k < .78) { this.drop('rock', 44, -60, v); this.drop('rock', W - 44, -60, v) } else if (k < .92) { this.drop('rock', W / 2 + l * 150, -60, v); this.drop('iron', W / 2 + l * 150, -170, v) } else this.drop('ember', W / 2 + l * 152, -60, v)
      this.next = [1.9, 1.7, 1.5][this.act] / this.k * (.85 + this.r() * .3)
    }
  }
  down(x, y) { this.blade = { x0: x, y0: y, x, y, on: new Map(), dead: false, n: 0, id: ++this.sid, pts: [[x, y, this.t]], big: false }; this.touch(x, y, x + .01, y) }
  move(x, y) { const s = this.blade; if (!s) return; s.pts.push([x, y, this.t]); if (s.pts.length > 24) s.pts.shift(); if (!s.dead) this.touch(s.x, s.y, x, y); s.x = x; s.y = y; if (this.full && !s.dead && !s.big && (this.phase === 'wave' || this.phase === 'boss') && Math.hypot(x - s.x0, y - s.y0) > 235) this.sever(s) }
  up() {
    const s = this.blade; if (!s) return; this.blade = null; if (s.dead) return
    for (const [id, p] of s.on) { const b = this.bodies.find(b => b.id === id); if (b && Math.hypot(s.x - p[0], s.y - p[1]) > b.r * .55) this.slash(b, p[0], p[1], s.x, s.y, s) }
    if (Math.hypot(s.x - s.x0, s.y - s.y0) < 9 && !s.n) { const b = this.bodies.find(b => b.still && Math.abs(b.x - s.x) < b.tw / 2 && Math.abs(b.y - s.y) < b.th / 2); if (b) this.slash(b, b.x - 60, b.y + 26, b.x + 60, b.y - 26, s) }
  }
  get full() { return this.gauge >= (this.has.edge ? 9 : NEED) }
  local(b, x, y) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y; return [dx * c + dy * s, dy * c - dx * s] }
  touch(ax, ay, bx, by) {
    const s = this.blade
    for (const b of [...this.bodies]) {
      if (b.crumb || b.born === s.id || b.gone || (b.kind === 'boss' && !b.open && b.y < 0)) continue
      if (Math.min(Math.hypot(b.x - bx, b.y - by), Math.hypot(b.x - ax, b.y - ay)) > (b.tw || b.r * 2) + Math.hypot(bx - ax, by - ay)) continue
      const p = this.local(b, ax, ay), q = this.local(b, bx, by), h = clip(b.poly, p[0], p[1], q[0], q[1]); if (!h) { if (s.on.has(b.id)) { const e = s.on.get(b.id); s.on.delete(b.id); if (Math.hypot(ax - e[0], ay - e[1]) > b.r * .5) this.slash(b, e[0], e[1], ax, ay, s) } continue }
      const at = t => [ax + (bx - ax) * t, ay + (by - ay) * t]
      if (b.kind === 'iron' || (b.kind === 'boss' && !b.open)) { const m = at(h[0]); s.dead = true; s.on.clear(); this.emit('clang', { x: m[0], y: m[1] }); return }
      if (!s.on.has(b.id)) s.on.set(b.id, at(h[0]))
      if (h[1] < 1) { const e = s.on.get(b.id), z = at(h[1]); s.on.delete(b.id); if (Math.hypot(z[0] - e[0], z[1] - e[1]) > b.r * .5) this.slash(b, e[0], e[1], z[0], z[1], s) }
    }
  }
  slash(b, ax, ay, bx, by, s) {
    if (b.gone) return; const l = Math.hypot(bx - ax, by - ay); if (l < 2) return
    const dx = (bx - ax) / l, dy = (by - ay) / l
    if (b.kind === 'ember') { this.explode(b, 1); s.n++; return }
    const o = this.halve(b, ax, ay, dx, dy, { born: s.id }); if (!o) return
    s.n++; this.cuts++
    if (b.still) { this.emit('pick', { b, x: b.x, y: b.y, dx, dy, card: b.card }); this.pick(b); return }
    if (b.kind === 'boss') return this.finish(b, o, dx, dy)
    const half = Math.abs(o[0].area - o[1].area) / b.area < .1; this.score += half ? 40 : 10; if (half) this.gain(.5)
    this.emit('cut', { x: b.x, y: b.y, dx, dy, r: b.r, hue: b.hue, half, n: s.n }); this.freeze = Math.max(this.freeze, .038)
  }
  halve(b, px, py, dx, dy, o = {}) {
    let p = this.local(b, px, py); const c = Math.cos(b.a), s = Math.sin(b.a), lx = dx * c + dy * s, ly = dy * c - dx * s, nx = -ly, ny = lx; let k
    for (let i = 0; i < 5; i++) { k = split(b.poly, p[0], p[1], nx, ny); if (k && Math.min(measure(k.A).area, measure(k.B).area) > b.area * .13) break; p = [p[0] * .6, p[1] * .6]; k = null }
    if (!k) return null; b.gone = true
    const wx = -dy, wy = dx, mk = (poly, sg) => {
      const m = measure(poly), w = [m.x * c - m.y * s, m.x * s + m.y * c], v = b.still ? 420 : KICK * (o.kick || 1) * (1 - m.area / b.area), n = this.add(b.kind, poly, 0, 0, { x: b.x + w[0], y: b.y + w[1], a: b.a, ox: b.ox + m.x, oy: b.oy + m.y, cuts: [...b.cuts, k.seg].map(q => q.map(t => [t[0] - m.x, t[1] - m.y])), hue: b.hue, look: b.look, seed: b.seed, tw: b.tw, th: b.th, text: b.text, sub: b.sub, R: b.R, act: b.act, fall: b.fall, vx: b.vx * .3 + wx * sg * v, vy: b.vy * .5 + wy * sg * v * (wy * sg > 0 && !b.still ? .55 : 1), w: b.w + sg * (.6 + this.r() * 2.2) * (m.area < b.area * .5 ? 1.5 : .7), chain: b.hot ? b.chain : 0, ...o }); n.still = false; n.paper = b.still || b.paper; n.hot = Math.hypot(n.vx, n.vy) > 230 ? (this.has.pierce ? 1.5 : 1.15) : 0; n.crumb = n.paper || n.area < 900; n.life = n.paper ? .9 : 0; return n
    }
    const A = mk(k.A, 1), B = mk(k.B, -1); A.skip = B.id; B.skip = A.id; this.bodies = this.bodies.filter(q => q !== b); return [A, B]
  }
  gain(n) { const was = this.full; this.gauge = Math.min(NEED, this.gauge + n * (this.has.edge ? 1.3 : 1)); if (!was && this.full) this.emit('full', {}) }
  shatter(b, vx, vy, chain, safe) {
    if (b.gone) return; b.gone = true; this.bodies = this.bodies.filter(q => q !== b); let parts = [b.poly]; const a0 = this.r() * TAU
    for (let i = 0; i < 2; i++) { const a = a0 + i * 1.45; parts = parts.flatMap(p => { const m = measure(p), k = split(p, i ? m.x : 0, i ? m.y : 0, Math.cos(a), Math.sin(a)); return k ? [k.A, k.B].map(q => Object.assign(q, { seg: k.seg })) : [p] }) }
    const c = Math.cos(b.a), s = Math.sin(b.a), sp = Math.hypot(vx, vy) || 1, f = this.has.burst ? 1.45 : 1
    for (const p of parts) { const m = measure(p), wx = m.x * c - m.y * s, wy = m.x * s + m.y * c, l = Math.hypot(wx, wy) || 1; this.add(b.kind, p, 0, 0, { x: b.x + wx, y: b.y + wy, a: b.a, ox: b.ox + m.x, oy: b.oy + m.y, cuts: p.seg ? [p.seg.map(t => [t[0] - m.x, t[1] - m.y])] : [], hue: b.hue, look: b.look, seed: b.seed, R: b.R, act: b.act, fall: b.fall, vx: vx * .55 * f + wx / l * 190 * f, vy: vy * .55 * f + wy / l * 190 * f, w: (this.r() - .5) * 14, hot: .34 * f, crumb: true, shard: true, chain, safe: true, life: .9 }) }
  }
  strike(b, t) {
    const chain = b.chain + 1; b.chain = chain; this.chainTop = Math.max(this.chainTop, chain); this.hits++
    if (t.kind === 'boss') { this.crack(b, t); return }
    if (t.kind === 'ember') { this.explode(t, chain); return }
    const iron = t.kind === 'iron', pts = (iron ? 100 : 50) * chain; this.score += pts; this.gain(1); this.emit('hit', { x: t.x, y: t.y, vx: b.vx, vy: b.vy, chain, iron, hue: t.hue, pts, r: t.r }); this.freeze = Math.max(this.freeze, Math.min(.075, .03 + chain * .011))
    this.shatter(t, b.vx, b.vy, chain, true); if (this.has.pierce && !b.shard) { b.vx *= .82; b.vy *= .82; b.safe = true } else if (b.shard) { b.vx *= .6; b.vy *= .6 } else this.shatter(b, b.vx * .8, b.vy * .8, chain, true)
  }
  crack(b, t) {
    const a = Math.atan2(b.y - t.y, b.x - t.x) - t.a; let best = null, gap = 1.15
    for (const p of t.plates) if (p.hp > 0) { const d = Math.abs(Math.atan2(Math.sin(p.a - a), Math.cos(p.a - a))); if (d < gap) { gap = d; best = p } }
    const x = t.x + Math.cos(a + t.a) * t.R, y = t.y + Math.sin(a + t.a) * t.R
    if (best && !b.shard) { best.hp--; best.hit = 1; t.y -= 9; const pts = 300 * b.chain; this.score += pts; this.gain(1.5); this.emit('plate', { x: t.x + Math.cos(best.a + t.a) * t.R, y: t.y + Math.sin(best.a + t.a) * t.R, a: best.a + t.a, left: t.plates.filter(p => p.hp > 0).length, pts, chain: b.chain }); this.freeze = .07; if (!t.plates.some(p => p.hp > 0)) this.bare(t) } else this.emit('thud', { x, y })
    if (!b.gone) this.shatter(b, -b.vx * .4, -b.vy * .4, b.chain, true); for (const q of this.bodies) if (q.shard && q.age === 0) q.hot = 0
  }
  bare(t) { t.open = true; for (const b of [...this.bodies]) if (b !== t && !b.crumb) this.shatter(b, 0, -60, 1, true); this.mercy = 9; this.emit('bare', { x: t.x, y: t.y }) }
  finish(b, o, dx, dy) { this.boss = null; this.phase = 'finale'; this.pt = 0; this.score += 2000 * (this.act + 1); o.forEach((n, i) => { const s = i ? -1 : 1; n.vx = -dy * s * 62 + dx * s * 16; n.vy = dx * s * 62 + dy * s * 16; n.w = s * .16; n.hot = 0; n.grand = true; n.crumb = true; n.life = 9 }); this.emit('grand', { x: b.x, y: b.y, dx, dy, R: b.R, hue: b.hue, act: this.act }); this.freeze = .7 }
  sever(s) {
    s.big = true; s.dead = true; this.gauge = 0; const l = Math.hypot(s.x - s.x0, s.y - s.y0), dx = (s.x - s.x0) / l, dy = (s.y - s.y0) / l; let n = 0
    for (const b of [...this.bodies]) { if (b.crumb || b.kind === 'boss' || b.y < -50) continue; n++; this.score += 120 * n; if (b.kind === 'ember') { this.shatter(b, 0, -80, 2, true); continue } this.halve(b, b.x, b.y, dx, dy, { born: s.id, safe: true, chain: 2, kick: .9, crumb: false })?.forEach(q => { q.crumb = true; q.life = 1.1 }) }
    if (this.boss && !this.boss.open) { const L = this.boss.plates.filter(p => p.hp > 0).slice(0, 2); L.forEach(p => { p.hp--; p.hit = 1 }); this.boss.y -= 16; n += L.length; if (!this.boss.plates.some(p => p.hp > 0)) this.bare(this.boss) }
    this.freeze = .5; this.emit('sever', { x: s.x0, y: s.y0, dx, dy, n })
  }
  explode(b, chain) {
    if (b.gone) return; const R = this.has.blast ? 165 : 122; b.gone = true; this.bodies = this.bodies.filter(q => q !== b); this.score += 80 * chain; this.emit('boom', { x: b.x, y: b.y, R, chain }); this.freeze = .06
    for (const q of [...this.bodies]) { const dx = q.x - b.x, dy = q.y - b.y, d = Math.hypot(dx, dy) || 1; if (q.gone || q.crumb || q.still || d > R + q.r) continue; if (q.kind === 'boss') { if (!q.open) this.crack({ x: b.x, y: b.y, vx: dx / d * 400, vy: dy / d * 400, chain, gone: true }, q); continue } if (q.kind === 'ember') { q.lit = q.lit || .09; q.chain = chain + 1; continue } this.score += (q.kind === 'iron' ? 100 : 50) * (chain + 1); this.hits++; this.gain(1); this.emit('hit', { x: q.x, y: q.y, vx: dx / d * 420, vy: dy / d * 420, chain: chain + 1, iron: q.kind === 'iron', hue: q.hue, pts: (q.kind === 'iron' ? 100 : 50) * (chain + 1), r: q.r }); this.shatter(q, dx / d * 420, dy / d * 420, chain + 1, true) }
    if (b.y > this.G - 105) this.hurt(b.x, 1)
  }
  hurt(x, n, own) { if (this.mercy > 0 || this.phase === 'finale' || this.phase === 'over') return; if (own && this.act === 0 && (this.lesson < 4 || (this.lesson === 4 && this.pt < 5))) { this.mercy = .5; this.emit('scold', { x }); return } this.lights -= n; this.mercy = 1.1; this.gauge = Math.max(0, this.gauge - 3); this.emit('hurt', { x, own, left: this.lights }); this.freeze = .09; if (this.lights <= 0) { this.lights = 0; this.phase = 'over'; this.pt = 0; this.why = own ? 'own' : 'fall'; this.emit('over', {}) } }
  offer() {
    this.phase = 'pick'; this.pt = 0; this.bodies = this.bodies.filter(b => b.grand); this.bodies.forEach(b => b.life = .45); const L = Object.keys(POWERS).filter(k => !this.has[k] && (k !== 'lamp' || this.lights < LAMPS)), i = Math.floor(this.r() * L.length), a = L.splice(i, 1)[0], b = L[Math.floor(this.r() * L.length)]
    ;[a, b].forEach((k, j) => this.slab('card', 164, 196, W / 2 + (j ? 91 : -91), this.H * .46, { card: k, text: POWERS[k][0], sub: POWERS[k][1] })); this.emit('offer', { a, b })
  }
  pick(b) { if (b.card) { if (b.card === 'lamp') this.lights = Math.min(LAMPS, this.lights + 2); else this.has[b.card] = 1; this.bodies = this.bodies.filter(q => !q.still); this.act++; this.lights = Math.min(LAMPS, this.lights + 2); this.phase = 'gap'; this.pt = 0 } else if (b.kind === 'title') { this.phase = 'gap'; this.pt = 0 } }
  step(dt) {
    if (this.freeze > 0) { this.freeze -= dt; return }
    if (this.boss?.open) dt *= .45; this.t += dt; this.mercy = Math.max(0, this.mercy - dt)
    if (this.phase === 'wave') this.waves(dt); else if (this.phase === 'boss') this.bossStep(dt); else { this.pt += dt; if (this.phase === 'gap' && this.pt > .55) this.begin(); if (this.phase === 'finale' && this.pt > 2.6) { if (this.act === 2) { this.phase = 'win'; this.pt = 0; this.bodies.forEach(b => b.life = .8); this.emit('win', {}) } else this.offer() } }
    for (const b of this.bodies) {
      b.age += dt; if (b.still) { b.y += Math.sin(this.t * 1.7 + b.id) * .08; continue } if (b.kind === 'boss' && !b.grand) continue
      if (b.lit) { b.lit -= dt; if (b.lit <= 0) { this.explode(b, b.chain); continue } }
      if (b.life) { b.life -= dt; if (b.life <= 0) b.gone = true }
      if (b.hot > 0) { b.hot -= dt; b.vy += 130 * dt; if (b.hot <= 0) b.hot = 0 } else if (b.crumb && !b.grand) b.vy += 640 * dt; else if (!b.grand) { const k = Math.min(1, dt * 2.6); b.vx -= b.vx * k; b.vy += ((b.fall || 100) - b.vy) * k; b.w *= 1 - k * .3 }
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt
      if (b.grand || b.paper) continue
      if (b.hot && this.has.bounce && !b.shard && !b.bounced && (b.x < b.r || b.x > W - b.r)) { b.bounced = true; b.vx *= -1; b.hot = Math.max(b.hot, .7); b.skip = 0; b.x = Math.max(b.r, Math.min(W - b.r, b.x)); this.emit('bounce', { x: b.x, y: b.y }) } else if (!b.hot && !b.crumb && (b.x < b.r * .9 || b.x > W - b.r * .9)) { b.vx = Math.abs(b.vx) * (b.x < W / 2 ? .5 : -.5); b.x += b.x < W / 2 ? 60 * dt : -60 * dt }
      if (b.x < -70 || b.x > W + 70 || (b.y < -70 && b.vy < 0) || b.y > this.H + 60) { b.gone = true; continue }
      if (b.y + b.r * .7 > this.G) { if (b.crumb || b.safe) { if (!b.landed) { b.landed = true; b.gone = b.area > 200 || b.age > .3; this.emit('dust', { x: b.x, y: this.G, r: b.r }) } } else { b.gone = true; this.emit('land', { x: b.x, y: this.G, r: b.r, hue: b.hue, kind: b.kind }); this.hurt(b.x, b.cuts.length ? 1 : 2, b.cuts.length > 0) } }
    }
    for (const b of [...this.bodies]) { if (!b.hot || b.gone || b.paper) continue; for (const t of [...this.bodies]) { if (t === b || t.gone || t.crumb || t.still || t.id === b.skip || (t.hot && t.kind !== 'boss') || (t.age < .06 && t.cuts.length) || b.gone || !b.hot) continue; const d = Math.hypot(t.x - b.x, t.y - b.y); if (d < (t.kind === 'boss' ? t.R + 14 + b.r * .6 : t.r + b.r * .92) && (t.kind !== 'boss' || !t.open)) this.strike(b, t) } }
    this.bodies = this.bodies.filter(b => !b.gone)
  }
}

export const W = 390
export const HIT = 5, GRAZE = 30, EAT = 36, LIGHTS = 3
export const KINDS = {
  peony: { name: '모란', hue: 0 }, ring: { name: '고리', hue: 1 }, heart: { name: '하트', hue: 2 }, willow: { name: '버들', hue: 3 },
  cross: { name: '갈래', hue: 4 }, spiral: { name: '회오리', hue: 5 }, roman: { name: '연발', hue: 3 }, crackle: { name: '콩알', hue: 1 }
}
export const EVENTS = { wind: '강바람', fountain: '물가 분수', falls: '불꽃 폭포' }
export const ACTS = [
  { pool: ['peony', 'ring', 'heart', 'willow'], take: 3, events: [], len: 24, gap: 2, power: 0, boss: { name: '겹꽃', hp: 4, bite: 2, limit: 40 } },
  { pool: ['ring', 'willow', 'cross', 'spiral', 'roman', 'crackle'], take: 3, events: ['wind', 'fountain'], len: 28, gap: 2, power: 1, boss: { name: '쌍둥이 꽃', hp: 6, bite: 2, limit: 50 } },
  { pool: ['peony', 'ring', 'heart', 'willow', 'cross', 'spiral', 'roman', 'crackle'], take: 4, events: ['falls', 'fountain', 'wind'], len: 32, gap: 1.75, power: 2, boss: { name: '밤하늘 큰 꽃', hp: 9, bite: 3, limit: 56 } }
]
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const segDist = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? clamp(-(ax * dx + ay * dy) / l, 0, 1) : 0; return Math.hypot(ax + dx * k, ay + dy * k) }

export const make = ({ seed = 1, h = 844, act = 0, encore = 0 } = {}) => {
  const R = rng(seed), pick = a => a[Math.floor(R() * a.length)], span = (a, b) => a + (b - a) * R()
  const floor = Math.round(h * .8), top = 92, bottom = floor - 18
  const g = {
    seed, h, floor, top, bottom, t: 0, beat: 0, act, encore, startAct: act, state: 'play', phase: 'intro', pt: 0, score: 0, cheer: 0, idle: 0,
    p: { x: W / 2, y: floor * .74, lx: W / 2, ly: floor * .74, inv: 1.2, lights: LIGHTS, gauge: 0, bloom: 0, held: 0, chain: 0 },
    sparks: [], shells: [], jets: [], core: [], wind: 0, windTo: 0, program: [], event: null, bossLeft: 0, bossHp: 0, bossMax: 0,
    grazes: 0, eaten: 0, bestChain: 0, blooms: 0, hits: 0, rams: 0, bites: 0, crowns: 0, near: 0, ev: []
  }
  const p = g.p, say = (k, o = {}) => g.ev.push({ k, ...o })
  const mult = () => 1 + Math.min(7, Math.floor(g.cheer))
  g.mult = mult
  const gain = n => { g.score += Math.round(n) * mult() }
  const hard = () => g.act + g.encore * 2
  const spark = (x, y, vx, vy, o = {}) => { if (g.sparks.length < 620) g.sparks.push({ x, y, vx, vy, drag: 0, grav: 0, life: 3, max: 0, age: 0, arm: .1, hue: 0, r: 3.2, grz: false, split: null, ...o, max: o.life || 3 }) }
  const fan = (x, y, n, sp, o, off = 0) => { for (let i = 0; i < n; i++) { const a = off + i / n * TAU; spark(x, y, Math.cos(a) * sp, Math.sin(a) * sp, o) } }

  const burst = {
    peony: (x, y, hue) => { const n = 18 + hard() * 2, o = R() * TAU; fan(x, y, n, 158, { hue, drag: .45, grav: 20, life: 2.7 }, o); fan(x, y, 9, 82, { hue, drag: .35, grav: 14, life: 2.4 }, o) },
    ring: (x, y, hue) => { const n = 26, hole = Math.floor(R() * n), half = Math.floor(n / 2); for (let i = 0; i < n; i++) { if ((i - hole + n) % n < 4 || (i - hole - half + n * 2) % n < 3) continue; const a = i / n * TAU; spark(x, y, Math.cos(a) * 118, Math.sin(a) * 118, { hue, life: 3.3 }) } },
    heart: (x, y, hue) => { for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, u = 16 * Math.sin(a) ** 3, v = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); spark(x, y, u * 7.6, -v * 7.6, { hue, drag: .25, grav: 8, life: 3 }) } },
    willow: (x, y, hue) => { const n = 14 + hard() * 2; for (let i = 0; i < n; i++) { const a = -Math.PI * (i + .5) / n, s = 150 + (i % 2) * 55; spark(x, y, Math.cos(a) * s, Math.sin(a) * s, { hue, drag: 1.15, grav: 92, life: 4.4 }) } },
    cross: (x, y, hue) => { fan(x, y, 5 + (hard() > 2), 150, { hue, drag: .6, life: 1.4, split: { at: .72, n: 6, sp: 96, life: 1.9 } }, R() * TAU) },
    crackle: (x, y, hue) => { fan(x, y, 12, 185, { hue, drag: 2.1, life: 2.2, split: { at: 1.45, n: 4, sp: 78, life: 1.2 } }, R() * TAU); fan(x, y, 6, 90, { hue, drag: 2.1, life: 2.2, split: { at: 1.7, n: 4, sp: 78, life: 1.2 } }, R() * TAU) },
    spiral: (x, y, hue) => g.jets.push({ k: 'spiral', x, y, t: 0, len: 1.5, next: 0, a: R() * TAU, dir: R() < .5 ? 1 : -1, hue })
  }
  const launch = (kind, tx, ty, wait = 0) => {
    const hue = KINDS[kind].hue
    if (kind === 'roman') { const left = tx < W / 2; g.jets.push({ k: 'roman', x: left ? 14 : W - 14, y: floor - 6, t: -wait - .85, len: 1.15, next: 0, n: 0, hue, warn: true }); return }
    tx = clamp(tx, 44, W - 44); ty = clamp(ty, top + 26, floor * .62)
    g.shells.push({ kind, hue, x0: clamp(tx + span(-40, 40), 20, W - 20), y0: floor, tx, ty, x: tx, y: floor, t: -wait, T: 1.05, live: false })
  }
  const boom = s => { say('boom', { x: s.tx, y: s.ty, hue: s.hue, kind: s.kind }); burst[s.kind](s.tx, s.ty, s.hue) }

  const wave = i => {
    const list = g.program, kind = list[i % list.length === 0 && i < list.length ? i : Math.floor(R() * list.length)], late = g.pt / ACTS[g.act].len, px = p.x, py = p.y
    const n = i < 2 ? 1 : R()
    if (g.act === 0 && i < 1) return launch(list[0], W / 2 + span(-30, 30), h * .26)
    if (n === 1 || n < .2) launch(kind, px + span(-60, 60), py - span(120, 240))
    else if (n < .5) { const x = span(60, 140), y = h * span(.2, .4); launch(kind, x, y); launch(kind, W - x, y, late > .5 ? 0 : .5) }
    else if (n < .72) { const d = R() < .5 ? 1 : -1; for (let k = 0; k < 3; k++) launch(kind, W / 2 + d * (k - 1) * 112, h * (.22 + .05 * k), k * .5) }
    else if (n < .88 || hard() < 1) { launch(pick(list), span(60, W - 60), h * span(.18, .3)); launch(pick(list), px, h * span(.3, .42), .5) }
    else { launch(kind, 70, h * .3); launch(kind, W - 70, h * .3, .25); launch(pick(list), W / 2, h * .2, .75) }
  }
  const event = () => {
    if (g.event === 'fountain') { const x = clamp(p.x + span(-60, 60), 50, W - 50); g.jets.push({ k: 'fountain', x, y: floor - 4, t: -1, len: 2.4, next: 0, hue: 3, warn: true }) }
    if (g.event === 'falls') g.jets.push({ k: 'falls', x: span(90, W - 90), y: top - 24, t: -.9, len: 3.2, next: 0, dir: R() < .5 ? 1 : -1, hue: 6, warn: true })
    if (g.event === 'wind') { g.windTo = (g.windTo > 0 ? -1 : 1) * span(26, 44); say('wind', { to: g.windTo }) }
  }
  const setAct = () => {
    const a = ACTS[g.act], pool = [...a.pool]; g.program = []
    if (g.act === 0 && !g.encore) { g.program.push('peony'); pool.shift() }
    while (g.program.length < a.take) g.program.push(pool.splice(Math.floor(R() * pool.length), 1)[0])
    g.event = a.events.length ? pick(a.events) : g.encore ? pick(['wind', 'fountain']) : null
    g.phase = 'intro'; g.pt = 0; g.waveN = 0; g.nextWave = 0; g.nextEvent = 5; g.windTo = 0; g.style = Math.floor(R() * 3)
    say('act', { act: g.act, program: g.program, event: g.event })
  }
  const setBoss = () => {
    const b = ACTS[g.act].boss, twin = g.act === 1; g.phase = 'boss'; g.pt = 0; g.bossMax = g.bossHp = b.hp + g.encore * 2; g.bossLeft = b.limit; g.windTo = 0
    g.core = (twin ? [-1, 1] : [0]).map(s => ({ x: W / 2 + s * 90, y: -40, s, r: twin ? 24 : 28 + g.act * 3, cool: 0, kx: 0, ky: 0, next: 1.6, a: R() * TAU, n: 0, hue: twin ? (s < 0 ? 0 : 5) : g.act === 2 ? 2 : 4 }))
    say('boss', { name: b.name })
  }
  const clearSparks = (x, y, r, score) => { let n = 0; for (const s of g.sparks) if (!s.dead && Math.hypot(s.x - x, s.y - y) < r) { s.dead = true; n++; say('turn', { x: s.x, y: s.y, hue: s.hue, score }) } return n }
  let hurt
  const endBoss = won => {
    const c = g.core[0]; g.phase = 'clear'; g.pt = 0; g.jets.length = 0; g.shells.length = 0
    if (won) { const bonus = 2000 * (g.act + 1) + Math.round(g.bossLeft) * 60; gain(bonus); g.crowns++; g.cheer = Math.min(7.9, g.cheer + 2) }
    const n = clearSparks(W / 2, h / 2, 9999, won); if (won) gain(n * 30)
    if (won && p.lights < LIGHTS) p.lights++
    say('bossEnd', { won, x: c.x, y: c.y, at: g.core.map(q => [q.x, q.y]) }); g.core = []
    if (!won) { p.inv = 0; p.bloom = 0; hurt() }
  }
  hurt = () => {
    if (p.inv > 0 || p.bloom > 0) return
    p.lights--; g.hits++; p.gauge *= .4; g.cheer *= .4; p.inv = 2.4; clearSparks(p.x, p.y, 110, false); say('hurt', { x: p.x, y: p.y, left: p.lights })
    if (p.lights <= 0) { g.state = 'over'; say('over') }
  }
  const eat = (s, by = 1) => { s.dead = true; p.chain++; g.eaten++; g.bestChain = Math.max(g.bestChain, p.chain); gain(20 + Math.min(p.chain, 40) * 2); g.cheer = Math.min(7.9, g.cheer + .035); p.bloom = Math.min(3.2, p.bloom + .05 * by); say('eat', { x: s.x, y: s.y, n: p.chain, hue: s.hue }) }
  const chainBoom = (x, y) => { say('green', { x, y }); let n = 0; for (const s of g.sparks) if (!s.dead && Math.hypot(s.x - x, s.y - y) < 96) { eat(s, .4); n++ } gain(300); g.cheer = Math.min(7.9, g.cheer + .3); for (const s of g.shells) if (!s.dead && s.live && Math.hypot(s.x - x, s.y - y) < 96) { s.dead = true; chainBoom(s.x, s.y) } }

  g.move = (x, y) => { p.x = clamp(x, 12, W - 12); p.y = clamp(y, top, bottom) }
  g.step = dt => {
    if (g.state !== 'play') { g.t += dt; for (const s of g.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt } g.sparks = g.sparks.filter(s => s.life > 0); return }
    g.t += dt; g.pt += dt; g.beat = g.t * 2; g.idle += dt; if (g.idle > 2.6) g.cheer = Math.max(0, g.cheer - dt * .4)
    g.wind += (g.windTo - g.wind) * Math.min(1, dt * 1.5)
    if (p.inv > 0) p.inv -= dt
    const a = ACTS[g.act]
    if (g.phase === 'intro' && g.pt > 1.5) { g.phase = 'show'; g.pt = 0 }
    if (g.phase === 'show') {
      if (g.pt >= g.nextWave && g.pt < a.len - 1) { wave(g.waveN++); g.nextWave += Math.max(1, a.gap - (g.encore ? .5 : 0)) + (g.waveN === 1 && !g.act ? 1 : 0) }
      if (g.event && g.pt >= g.nextEvent && g.pt < a.len - 3) { event(); g.nextEvent += g.event === 'wind' ? 6 : 7 }
      if (g.pt > a.len + 1.4) setBoss()
    }
    if (g.phase === 'clear' && g.pt > 2.6) { if (g.act < 2) { g.act++; setAct() } else { g.state = 'win'; say('win'); return } }
    if (g.phase === 'boss') { g.bossLeft -= dt; if (g.bossLeft <= 0) endBoss(false) }

    for (const s of g.shells) {
      s.t += dt; if (s.t < 0) continue
      if (!s.live) { s.live = true; say('rise', { x: s.x0, hue: s.hue }) }
      const k = clamp(s.t / s.T, 0, 1), e = 1 - (1 - k) ** 2.2; s.x = s.x0 + (s.tx - s.x0) * e; s.y = s.y0 + (s.ty - s.y0) * e
      if (p.bloom > 0 && Math.hypot(s.x - p.x, s.y - p.y) < 34) { s.dead = true; chainBoom(s.x, s.y); continue }
      if (k >= 1) { s.dead = true; boom(s) }
    }
    g.shells = g.shells.filter(s => !s.dead)

    for (const j of g.jets) {
      j.t += dt; if (j.t < 0) continue
      if (j.t >= j.len) { j.dead = true; continue }
      while (j.t >= j.next && j.next < j.len) {
        if (j.k === 'spiral') { for (let i = 0; i < 3; i++) { const q = j.a + i / 3 * TAU; spark(j.x, j.y, Math.cos(q) * 112, Math.sin(q) * 112, { hue: j.hue, life: 3.1 }) } j.a += .33 * j.dir; j.next += .11 }
        if (j.k === 'roman') { const q = Math.atan2(p.y - j.y, p.x - j.x) + span(-.07, .07); spark(j.x, j.y, Math.cos(q) * 235, Math.sin(q) * 235, { hue: j.hue, life: 3.2, r: 4.2 }); say('pop', { x: j.x, y: j.y, hue: j.hue }); j.next += .19 }
        if (j.k === 'fountain') { const q = -Math.PI / 2 + span(-.3, .3), v = span(330, 430); spark(j.x, j.y, Math.cos(q) * v, Math.sin(q) * v, { hue: j.hue, grav: 210, life: 3.6 }); j.next += .075 }
        if (j.k === 'falls') { for (let x = 8 + (j.row = (j.row || 0) + 1) % 2 * 18; x < W; x += 36) if (Math.abs(x - j.x) > 58) spark(x, j.y, 0, 128, { hue: j.hue, life: 5.2 }); j.x = clamp(j.x + j.dir * 13, 74, W - 74); if (j.x <= 74 || j.x >= W - 74) j.dir *= -1; j.next += .3 }
      }
    }
    g.jets = g.jets.filter(j => !j.dead)

    for (const c of g.core) {
      const T = g.pt, enc = g.encore; c.cool -= dt; c.kx *= Math.exp(-dt * 3); c.ky *= Math.exp(-dt * 3)
      const bx = W / 2 + (c.s ? c.s * (92 + 22 * Math.sin(T * .9)) : Math.sin(T * .7) * 88), by = h * .3 + Math.sin(T * 1.1 + c.s) * h * .06, k = Math.min(1, T / 1.4)
      c.x = clamp(bx + c.kx, 40, W - 40); c.y = k < 1 ? -40 + (by + 40) * (1 - (1 - k) ** 3) : clamp(by + c.ky, 172, floor * .7)
      if (T > c.next) {
        const low = g.bossHp / g.bossMax < .5, mode = (Math.floor(T / 4) + g.style + (c.s > 0 ? 1 : 0)) % 4
        if (mode === 0) { fan(c.x, c.y, 14 + g.act * 2, 104, { hue: c.hue, life: 4 }, c.a); c.a += .19; c.next = T + (low ? .56 : .75) }
        if (mode === 1) { for (let i = 0; i < 3; i++) { const q = c.a + i / 3 * TAU; spark(c.x, c.y, Math.cos(q) * 110, Math.sin(q) * 110, { hue: (c.hue + 1) % 7, life: 4 }) } c.a += c.s < 0 ? -.31 : .31; c.next = T + (low ? .1 : .13) }
        if (mode === 2) { const n = 34 + g.act * 5; for (let i = 0; i < n; i++) { const q = i / n * TAU, sp = 62 + 66 * Math.abs(Math.cos(q * 2.5 + c.n)); spark(c.x, c.y, Math.cos(q) * sp, Math.sin(q) * sp, { hue: (c.hue + 2) % 7, life: 4.4 }) } c.n += .6; c.next = T + (low ? 1.3 : 1.7) }
        if (mode === 3) { const q0 = Math.atan2(p.y - c.y, p.x - c.x), m = 5 + (low ? 2 : 0); for (let i = 0; i < m; i++) { const q = q0 + (i - (m - 1) / 2) * .24; spark(c.x, c.y, Math.cos(q) * 165, Math.sin(q) * 165, { hue: c.hue, life: 3.8, r: 4 }) } c.next = T + (low ? .5 : .7) }
        if (enc && R() < .3) fan(c.x, c.y, 8, 80, { hue: 6, life: 4 }, R() * TAU)
        say('shoot', { x: c.x, y: c.y, hue: c.hue, mode })
      }
      const d = segDist(p.lx - c.x, p.ly - c.y, p.x - c.x, p.y - c.y)
      if (p.bloom > 0 && d < c.r + 26 && c.cool <= 0 && g.bites <= 0) { c.cool = .6; const q = Math.atan2(c.y - p.y, c.x - p.x); c.kx += Math.cos(q) * 40; c.ky += Math.sin(q) * 30; say('shut', { x: c.x, y: c.y }) }
      else if (p.bloom > 0 && d < c.r + 26 && c.cool <= 0) {
        g.bites--
        c.cool = .55; g.bossHp--; g.rams++; const q = Math.atan2(c.y - p.y, c.x - p.x); c.kx += Math.cos(q) * 70; c.ky += Math.sin(q) * 50; gain(600); g.cheer = Math.min(7.9, g.cheer + .5); p.bloom = Math.min(3.2, p.bloom + .25)
        say('ram', { x: c.x, y: c.y, left: g.bossHp }); clearSparks(c.x, c.y, 80, true)
        if (g.bossHp <= 0) { endBoss(true); break }
      } else if (p.bloom <= 0 && d < c.r + HIT - 4) hurt()
    }

    if (p.bloom > 0) { p.bloom -= dt; p.held += dt; if (p.held > 7) p.bloom = Math.min(p.bloom, 7.6 - p.held); if (p.bloom <= 0) { p.bloom = 0; p.inv = Math.max(p.inv, .55); say('bloomEnd', { n: p.chain, x: p.x, y: p.y }); p.chain = 0 } }

    const born = [], w = g.wind
    for (const s of g.sparks) {
      if (s.dead) continue
      const ox = s.x, oy = s.y, f = Math.exp(-s.drag * dt); s.age += dt; s.life -= dt; s.vx = s.vx * f + w * dt * .9; s.vy = s.vy * f + s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt
      if (s.split && s.age >= s.split.at) { s.dead = true; born.push(s); continue }
      if (s.life <= 0 || s.y > floor + 6 || s.y < -60 || s.x < -50 || s.x > W + 50) { if (s.y > floor) say('plop', { x: s.x, hue: s.hue }); s.dead = true; continue }
      if (s.age < s.arm || s.life < .3) continue
      const d = segDist(p.lx - ox, p.ly - oy, p.x - s.x, p.y - s.y)
      if (p.bloom > 0) { if (d < EAT) eat(s) }
      else if (d < HIT + s.r - 1) { if (p.inv <= 0) { hurt(); if (g.state !== 'play') break } }
      else if (d < GRAZE && !s.grz && p.inv <= .9) {
        s.grz = true; const close = d < 15; g.grazes++; g.idle = 0; if (close) g.near++
        p.gauge = Math.min(1, p.gauge + (close ? .095 : .055) * (g.phase === 'boss' ? 1.5 : 1)); gain(close ? 40 : 15); g.cheer = Math.min(7.9, g.cheer + (close ? .24 : .13)); say('graze', { x: s.x, y: s.y, close, gauge: p.gauge, hue: s.hue })
        if (p.gauge >= 1) { p.gauge = 0; p.bloom = 3.2; p.held = 0; p.chain = 0; g.bites = a.boss.bite; g.blooms++; say('bloom', { x: p.x, y: p.y }) }
      }
    }
    for (const s of born) { fan(s.x, s.y, s.split.n, s.split.sp, { hue: s.hue, drag: .3, grav: 18, life: s.split.life, arm: .14, r: 2.8 }, R() * TAU); say('crack', { x: s.x, y: s.y, hue: s.hue }) }
    g.sparks = g.sparks.filter(s => !s.dead); p.lx = p.x; p.ly = p.y
  }
  setAct()
  return g
}
export const rank = s => s >= 300000 ? 'S' : s >= 150000 ? 'A' : s >= 60000 ? 'B' : 'C'

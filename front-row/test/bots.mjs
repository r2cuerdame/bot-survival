import * as C from '../js/core.js'
const N = +process.argv[2] || 200, only = process.argv[3]
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r())
const aimAt = (x, y) => { const dx = x - C.START.x, dy = y - C.START.y, d = Math.hypot(dx, dy); return [dx / C.PULL, dy / C.PULL, d] }
const shake = (a, len, ang, r) => { const k = 1 + gauss(r) * len, t = gauss(r) * ang, c = Math.cos(t), s = Math.sin(t); return [(a[0] * c - a[1] * s) * k, (a[0] * s + a[1] * c) * k] }
const spot = (g, r, f) => { const x = 45 + r() * 300; return [x, C.edge(g, x) - C.BAND * f] }
const plan = (depth, tries = 14, sims = 5, greed = 0) => (g, r, len, ang) => {
  let best, top = -1e9
  for (let i = 0; i < tries; i++) {
    const p = spot(g, r, depth ?? .15 + r() * .75), a = aimAt(...p); let v = 0
    for (let k = 0; k < sims; k++) { const c = C.clone(g); C.launch(c, ...shake(a, len, ang, r)); C.finish(c); v += c.why === 'wet' ? -3 : c.seats - g.seats + (c.score - g.score) * greed }
    if (v > top) { top = v; best = a }
  }
  return best
}
const far = depth => (g, r) => { let best, top = -1; for (let i = 0; i < 12; i++) { const p = spot(g, r, depth), d = Math.min(400, ...g.birds.map(b => Math.hypot(b.x - p[0], b.y - p[1]))); if (d > top) { top = d; best = p } } return aimAt(...best) }
const bots = {
  mash: (g, r) => { const t = .3 + r() * 2.5, l = 30 + r() * 145; return [Math.cos(t) * l, Math.sin(t) * l] },
  same: g => aimAt(195, C.edge(g, 195) - 45),
  soft: far(.92), gap: far(.5), brave: far(.12), think: plan(), greedy: plan(undefined, 14, 5, .12)
}
const hands = { novice: [.12, .06], normal: [.06, .03], good: [.03, .015] }
for (const [h, [len, ang]] of Object.entries(hands)) for (const [n, f] of Object.entries(bots)) {
  if (only && !only.split(',').includes(n)) continue
  let win = 0, wet = 0, few = 0, shots = 0, sc = 0, seats = 0
  for (let i = 0; i < N; i++) {
    const g = C.newRun(i * 77 + 5), r = C.random(i + 991)
    while (g.state === 'aim') { C.launch(g, ...shake(f(g, r, len, ang), len, ang, r)); C.finish(g); shots++ }
    g.state === 'won' ? (win++, sc += g.score) : g.why === 'wet' ? wet++ : few++; seats += g.seats
  }
  console.log(h.padEnd(7), n.padEnd(7), 'win', (win / N * 100).toFixed(0).padStart(3) + '%', 'wet', (wet / N * 100).toFixed(0).padStart(3) + '%', 'few', (few / N * 100).toFixed(0).padStart(3) + '%', 'shots', (shots / N).toFixed(1), 'score', win ? (sc / win).toFixed(0) : '-')
}

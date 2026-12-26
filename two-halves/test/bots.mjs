import { Game, W } from '../js/core.js'
const PI = Math.PI
const ray = (g, b, ang, off) => {
  let v = 0; const R = b.r
  for (const s of [1, -1]) {
    const nx = -Math.sin(ang) * s, ny = Math.cos(ang) * s; let reach = 430, k = 0
    for (const t of g.bodies) { if (t === b || t.crumb || t.hot) continue; const dx = t.x - b.x, dy = t.y - b.y, along = dx * nx + dy * ny, side = Math.abs(dx * ny - dy * nx); if (along > 0 && along < reach && side < (t.kind === 'boss' ? t.R : t.r + R * .55)) k += t.kind === 'iron' ? 3 : t.kind === 'boss' ? 5 : t.kind === 'ember' ? 3 : 1.4 }
    v += k; if (!k && ny > -.2) { const f = ny + .2, dist = (g.G - b.y) / f, x = b.x + nx * dist; if (x > -30 && x < W + 30) v -= 7 }
  }
  return v
}
export const BOTS = {
  still: () => null,
  random: (g, r) => { const a = r() * PI * 2, x = r() * W, y = 100 + r() * (g.G - 150); return [x, y, a, 70] },
  across: (g) => { const L = g.bodies.filter(b => b.kind === 'rock' && !b.crumb && !b.hot && b.y > 110).sort((a, b) => b.y - a.y); return L[0] && [L[0].x, L[0].y, 0, L[0].r * 1.8] },
  upright: (g) => { const L = g.bodies.filter(b => ['rock', 'ember'].includes(b.kind) && !b.crumb && !b.hot && b.y > 110).sort((a, b) => b.y - a.y); return L[0] && [L[0].x, L[0].y, PI / 2, L[0].r * 1.8] },
  smart: (g, r) => {
    let best = null, top = -1
    for (const b of g.bodies) { if (b.crumb || b.hot || b.y < 110 || !['rock', 'ember'].includes(b.kind)) continue; const low = Math.max(0, (b.y - g.G * .45) / g.G) * 7; if (b.kind === 'ember') { const n = g.bodies.filter(t => t.kind === 'iron' && Math.hypot(t.x - b.x, t.y - b.y) < 130).length; const v = b.y > g.G - 120 ? -5 : n * 3 + low; if (v > top) { top = v; best = [b.x, b.y, PI / 2, b.r * 1.7] } continue } for (const i of [6, 5, 7, 4, 8, 3, 9, 2, 10, 1, 11, 0]) { const a = i / 12 * PI, v = ray(g, b, a) + low; if (v > top + .01) { top = v; best = [b.x, b.y, a, b.r * 1.7] } } }
    return top > .6 ? best : null
  }
}
export const run = (name, seed, H = 844, lag = .28, jit = 1) => {
  const g = new Game({ H, seed, lesson: true }); let s = seed * 7 + 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.phase = 'gap'; let wait = 0, plan = null, t = 0
  const swipe = (x, y, a, l) => { a += (r() - .5) * .24 * jit; x += (r() - .5) * 14 * jit; y += (r() - .5) * 14 * jit; const c = Math.cos(a), q = Math.sin(a); g.down(x - c * l, y - q * l); for (let i = 1; i <= 5; i++) g.move(x - c * l + c * l * 2 * i / 5, y - q * l + q * l * 2 * i / 5); g.up() }
  while (t < 420 && g.phase !== 'over' && g.phase !== 'win') {
    g.step(1 / 60); t += 1 / 60; g.ev.length = 0; wait -= 1 / 60
    if (g.phase === 'pick') { const c = g.bodies.find(b => b.still); if (name === 'still') break; swipe(c.x, c.y, .4, 100); continue }
    if (g.boss?.open) { if (name !== 'still') swipe(g.boss.x, g.boss.y, .7, g.boss.R * 1.3); continue }
    if (plan) { plan.d -= 1 / 60; if (plan.d <= 0) { const b = plan.b; swipe(b[0], b[1] + plan.v * lag, b[2], b[3]); plan = null; wait = name === 'random' ? .02 : .2 } } else if (wait <= 0) { if (name !== 'still' && g.full && g.bodies.filter(b => !b.crumb && b.y > 0).length > 3) { swipe(W / 2, g.H * .4, .3, 180); wait = .4; continue } const b = BOTS[name](g, r); if (b) plan = { b, d: name === 'random' ? .12 : lag, v: name === 'random' ? 0 : 105 } }
  }
  return { act: g.act, phase: g.phase, t, score: g.score, own: g.why === 'own', top: g.chainTop, hits: g.hits, cuts: g.cuts }
}
if (process.argv[1]?.endsWith('bots.mjs')) for (const H of process.argv[3] ? [+process.argv[3]] : [844, 692]) for (const [n, lag] of [['still', .28], ['random', .28], ['across', .28], ['upright', .28], ['smart', .28], ['smart', .5], ['smart', .75]]) {
  const N = +process.argv[2] || 200, L = Array.from({ length: N }, (_, i) => run(n, i + 1, H, lag)), q = f => (100 * L.filter(f).length / N).toFixed(0) + '%', med = k => L.map(a => a[k]).sort((a, b) => a - b)[N >> 1]
  console.log(H, n.padEnd(8), lag, 'act1', q(a => a.act > 0), 'act2', q(a => a.act > 1), 'win', q(a => a.phase === 'win'), 'sec', med('t').toFixed(0), 'score', med('score'), 'own', q(a => a.own), 'chain', med('top'), 'hits', med('hits'), 'cuts', med('cuts'))
}

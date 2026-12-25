import { make, W } from '../js/core.js'
const wants = process.argv[2] ? process.argv[2].split(',') : ['still', 'corner', 'random', 'far', 'dodge', 'slow', 'greedy', 'greedyslow'], N = +process.argv[3] || 60, H = +process.argv[4] || 844, base = +process.argv[5] || 1000, enc = +process.argv[6] || 0
const dt = 1 / 60
const think = (g, snap, x, y, hungry, far) => {
  const p = g.p; let best = -1e9, bx = x, by = y
  const near = snap.s.filter(s => Math.hypot(s.x - x, s.y - y) < 190)
  for (let i = 0; i < 17; i++) for (const L of i ? [22, 52] : [0]) {
    const a = i / 16 * 6.283, tx = Math.max(14, Math.min(W - 14, x + Math.cos(a) * L)), ty = Math.max(g.top, Math.min(g.bottom, y + Math.sin(a) * L)); let v = 0
    if (g.p.bloom > .7) { for (const s of near) { const d = Math.hypot(s.x + s.vx * .2 - tx, s.y + s.vy * .2 - ty); if (d < 40) v += 1 } for (const c of g.core) v -= Math.hypot(c.x - tx, c.y - ty) * (hungry ? .25 : 0) }
    else {
      for (const s of near) for (const q of [.1, .22, .36, .55]) { const k = Math.min(1, q * 420 / Math.max(L, 1)), d = Math.hypot(s.x + s.vx * (q + snap.lag) + 0 - (x + (tx - x) * k), s.y + s.vy * (q + snap.lag) + s.grav * q * q / 2 - (y + (ty - y) * k)); if (d < 12) v -= 60 / (q + .2); else if (d < 18) v -= 14; else if (far && d < 40) v -= 6; else if (hungry && d < 28 && !s.grz) v += q < .3 ? .5 : .25 }
      for (const c of g.core) { const d = Math.hypot(c.x - tx, c.y - ty); if (d < 80) v -= 200;  }
      for (const s of g.shells) if (s.t > 0) { const d = Math.hypot(s.tx - tx, s.ty - ty); if (d < 40) v -= 30;  }
      v -= Math.hypot(tx - W / 2, ty - g.floor * .7) * .03 + L * .01
    }
    if (v > best) { best = v; bx = tx; by = ty }
  }
  return [bx, by]
}
export const play = (kind, seed, H, enc = 0, opt = {}) => {
  const g = make({ seed, h: H, encore: enc }), lag = { dodge: .1, slow: .25, greedy: .1, greedyslow: .22 }[kind] ?? .1, q = []; let tx = g.p.x, ty = g.p.y, next = 0, r = seed * 7919 % 2147483647
  const rnd = () => (r = r * 48271 % 2147483647) / 2147483647
  while (g.state === 'play' && g.t < 400) {
    q.push({ t: g.t, s: g.sparks.map(s => ({ x: s.x, y: s.y, vx: s.vx, vy: s.vy, grav: s.grav, grz: s.grz })), lag: 0 }); while (q.length > 1 && q[1].t <= g.t - lag) q.shift()
    if (kind === 'corner') { tx = 16; ty = g.bottom } else if (kind === 'random') { if (g.t > next) { tx = rnd() * W; ty = g.top + rnd() * (g.bottom - g.top); next = g.t + .5 } } else if (kind !== 'still' && g.t > next) { q[0].lag = lag; [tx, ty] = think(g, q[0], g.p.x, g.p.y, kind.startsWith('greedy'), kind === 'far'); next = g.t + .066 }
    const dx = tx - g.p.x, dy = ty - g.p.y, d = Math.hypot(dx, dy), m = Math.min(d, 420 * dt); if (d > .5) g.move(g.p.x + dx / d * m, g.p.y + dy / d * m)
    g.step(dt); opt.on?.(g); g.ev.length = 0
  }
  return g
}
if (process.argv[1].endsWith('bots.mjs')) for (const k of wants) {
  const a = Array.from({ length: N }, (_, i) => play(k, base + i, H, enc)), avg = f => a.reduce((s, g) => s + f(g), 0) / N, med = f => a.map(f).sort((x, y) => x - y)[N >> 1]
  console.log(k.padEnd(11), 'win', (avg(g => g.state === 'win') * 100).toFixed(0) + '%', 'act2+', (avg(g => g.act >= 1) * 100).toFixed(0) + '%', 'act3', (avg(g => g.act >= 2) * 100).toFixed(0) + '%', 'time', med(g => g.t).toFixed(0), 'score', med(g => g.score), 'max', Math.max(...a.map(g => g.score)), 'blooms', avg(g => g.blooms).toFixed(1), 'crown', avg(g => g.crowns).toFixed(1), 'eaten', avg(g => g.eaten).toFixed(0), 'chain', med(g => g.bestChain), 'first hit', med(g => g.t / Math.max(1, g.hits)).toFixed(0))
}

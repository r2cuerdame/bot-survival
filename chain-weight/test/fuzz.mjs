import { make, step, R } from '../js/core.js'
import { bots } from './pilot.mjs'
let bad = 0, ev = {}, longest = 0
for (let i = 0; i < 200; i++) {
  const g = make(i * 31 + 5, i % 5), m = {}; let q = { x: 0, z: 0 }, n = 0, fz = 0
  while (g.t < 60 && g.pt < 3) {
    if (i % 2) q = bots.late(g, m); else if (n++ % (1 + i % 40) === 0) q = { x: (Math.random() * 2 - 1) * R.ax, z: R.z0 + Math.random() * (R.z1 - R.z0) }
    step(g, 1 / 120, q); fz = g.freeze > 0 ? fz + 1 : 0; longest = Math.max(longest, fz)
    for (const e of g.ev.splice(0)) ev[e.k] = (ev[e.k] || 0) + 1
    const v = [g.hand.x, g.hand.z, g.ball.x, g.ball.z, g.ball.vx, g.ball.spin, g.giant.x, g.giant.face, g.hp, g.giant.core]
    if (v.some(x => !Number.isFinite(x)) || Math.abs(g.hand.x) > R.ax + .01 || Math.hypot(g.ball.x - g.hand.x, g.ball.z - g.hand.z) > R.rope + .9 || g.giant.sect.some(x => x < 0)) { bad++; break }
  }
}
console.log({ bad, longestFreezeMs: Math.round(longest * 1000 / 120), ev })

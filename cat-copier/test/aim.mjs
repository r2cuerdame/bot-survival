// Level 4 played as meant (upper cat leans right, lower cat leans left) with growing timing and speed errors.
import { levels } from '../js/levels.js'
import { roll, H, xAt } from '../js/core.js'
let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const l = levels[3], [u, d] = l.things
const start = (o, dir, e, from) => { let t = ((dir > 0 ? -.25 : .25) - o.ph) * o.per + e; while (t < from) t += o.per; return t }
const drag = (e, k) => {
  const T = new Float64Array(H / 2), pick = () => [(rnd() - .5) * 2 * e, 1 + (rnd() - .5) * 2 * k], [e1, k1] = pick(), [e2, k2] = pick()
  const t1 = start(u, 1, e1, 1), end = t1 + u.per / 2 / k1, t2 = start(d, -1, e2, end + .1)
  for (let r = 0; r < H / 2; r++) { const y = r * 2; T[r] = y <= u.y1 ? t1 + Math.max(0, y - u.y0) / (u.y1 - u.y0) * u.per / 2 / k1 : t2 + Math.max(0, y - d.y0) / (d.y1 - d.y0) * d.per / 2 / k2 }
  return T
}
for (const [e, k] of [[.2, .15], [.4, .25], [.7, .35], [1, .5]]) { const why = {}; for (let n = 0; n < 400; n++) { const w = roll(l, drag(e, k)).why; why[w] = (why[w] || 0) + 1 } console.log(`start off by up to ${e} s, speed by ${k * 100}%: win ${((why.cheese || 0) / 4).toFixed(0)}%`, JSON.stringify(why)) }

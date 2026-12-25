// Is every cat needed? Wins of random drags with one thing taken away, and how steep the frozen upper cat is in the wins.
import { levels } from '../js/levels.js'
import { roll, plan, H, xAt } from '../js/core.js'
let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const N = +process.argv[2] || 6000
export const need = (l, N) => {
  const cuts = [...new Set(l.things.flatMap(o => [o.y0 - 6, o.y1 + 4]))].sort((a, b) => a - b), c = { all: 0, without: l.things.map(() => 0), upright: 0, steady: 0 }
  for (let n = 0; n < N; n++) {
    const T = plan(rnd() * 12, [...cuts, H].map(to => ({ to, v: 30 * (700 / 30) ** rnd(), wait: rnd() < .5 ? 0 : rnd() * 5 })))
    if (roll(l, T).win) { c.all++; const o = l.things[0], a = xAt(o, T[Math.ceil(o.y0 / 2)]), b = xAt(o, T[Math.floor(o.y1 / 2)]); if (b - a < 40) c.upright++ }
    l.things.forEach((_, i) => { if (roll({ ...l, things: l.things.filter((_, k) => k !== i) }, T).win) c.without[i]++ })
  }
  return c
}
if ((process.argv[1] || "").endsWith('need.mjs')) levels.forEach((l, i) => { const c = need(l, N), p = v => (v / N * 100).toFixed(2) + '%'; console.log(i + 1, l.name, 'win', p(c.all), '| without thing', c.without.map(p).join(' '), '| wins with thing 1 not a right-down slope', p(c.upright)) })

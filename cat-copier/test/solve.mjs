import { levels } from '../js/levels.js'
import { roll, plan, H } from '../js/core.js'
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const N = +process.argv[2] || 3000, vs = [35, 55, 80, 120, 180, 300, 700]
const only = process.argv[3]
levels.forEach((l, i) => {
  if (only && i !== +only) return
  const steady = vs.map(v => { let w = 0; for (let n = 0; n < 60; n++) w += roll(l, plan(n * .23, [{ to: H, v }])).win; return Math.round(w / .6) })
  const cuts = l.cuts || [...new Set(l.things.flatMap(o => [o.y0 - 6, o.y1 + 4]))].sort((a, b) => a - b); let wins = []; const why = {}
  for (let n = 0; n < N; n++) {
    const p = { t0: rnd() * 8, legs: [...cuts, H].map(to => ({ to, v: 30 * (700 / 30) ** rnd(), wait: rnd() < .5 ? 0 : rnd() * 5 })) }
    const r = roll(l, plan(p.t0, p.legs)); why[r.why] = (why[r.why] || 0) + 1; if (r.win) wins.push(p)
  }
  let best = [0]
  for (const p of wins.slice(0, 150)) { let ok = 0; for (let n = 0; n < 40; n++) { const j = { t0: p.t0 + (rnd() - .5) * .5, legs: p.legs.map(g => ({ ...g, v: g.v * (1 + (rnd() - .5) * .5), wait: Math.max(0, g.wait + (g.wait ? (rnd() - .5) * .4 : 0)) })) }; ok += roll(l, plan(j.t0, j.legs)).win } if (ok / 40 > best[0]) best = [ok / 40, p] }
  console.log(i + 1, l.name, 'steady', vs.map((v, k) => v + ':' + steady[k]).join(' '), '| random', (wins.length / N * 100).toFixed(1) + '%', JSON.stringify(why), '| best keeps', best[0], JSON.stringify(best[1], (k, v) => typeof v === 'number' ? +v.toFixed(2) : v))
})

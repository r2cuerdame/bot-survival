import { make, step } from '../js/core.js'
import { bots } from './pilot.mjs'
const N = +process.argv[2] || 300, DT = 1 / 120
const pick = process.argv[3] ? process.argv[3].split(',') : Object.keys(bots)
for (const k of pick) {
  let win = 0, lose = 0, tw = [], hits = [], top = []
  for (let i = 0; i < N; i++) {
    const g = make(1000 + i * 77), m = {}; let mx = 0
    while (g.phase === 'live' && g.t < 90) { step(g, DT, bots[k](g, m)); g.ev.length = 0; mx = Math.max(mx, g.ball.heat) }
    if (g.phase === 'finale') { win++; tw.push(g.t); hits.push(g.hits) } else if (g.phase === 'fall') lose++
    top.push(mx)
  }
  const md = a => a.length ? a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : '-'
  console.log(k.padEnd(10), 'win', (win / N * 100).toFixed(0) + '%', 'lose', (lose / N * 100).toFixed(0) + '%', 'median s', md(tw), 'hits', md(hits), 'heat', md(top))
}

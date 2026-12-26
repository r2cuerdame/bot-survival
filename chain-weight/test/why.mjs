import { make, step } from '../js/core.js'
import { bots } from './pilot.mjs'
const w = {}; let n = 0
for (let i = 0; i < 120; i++) { const g = make(1000 + i * 77), m = {}; while (g.phase === 'live' && g.t < 90) { const was = g.giant.mode; step(g, 1 / 120, bots.late(g, m)); for (const e of g.ev.splice(0)) if (e.k === 'hurt') { const k = was + (g.giant.wound >= 0 ? '+W' : ''); w[k] = (w[k] || 0) + 1; n++ } } }
console.log(n, w)

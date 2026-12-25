import * as C from '../js/core.js'
import { drive } from './plan.mjs'
if (process.argv[3]) Object.assign(C.K, JSON.parse(process.argv[3]))
const a = +process.argv[2]
for (let i = a; i < a + 5; i++) { const { g } = drive(i * 91 + 3, { min: 3 }, .15); const e = g.hit; console.log(i, g.state, g.t.toFixed(1), 'ghosts', g.ghosts.length, 'score', g.score, e ? `age ${e.age.toFixed(1)} sp ${e.sp.toFixed(0)} held ${e.held.toFixed(2)} edge ${Math.min(g.x, C.W - g.x, g.y, C.H - g.y).toFixed(0)} within60 ${g.ghosts.filter(o => Math.hypot(o.x - g.x, o.y - g.y) < 60).length} rope ${g.rope.length}` : '') }

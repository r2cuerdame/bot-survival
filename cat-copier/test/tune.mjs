import { levels } from '../js/levels.js'
import { roll, plan, H } from '../js/core.js'
const li = +process.argv[2], part = +process.argv[3], base = levels[li], res = []
const vs = li ? [30, 40, 55, 75] : [35, 50, 75, 105]
let n = 0
for (const y0 of [150, 165, 180, 200]) for (const amp of [70, 80, 90, 100]) for (const left of [104, 112, 120, 128]) for (const push of [30, 60, 90]) {
  if (n++ % 4 !== part) continue
  const o = { ...base.things[0], y0, amp, cx: left + amp }, l = { ...base, push, things: [o] }
  let w = 0, row = []; for (const v of vs) { let k = 0; for (let i = 0; i < 30; i++) k += roll(l, plan(i / 30 * 6, [{ to: y0 - 4, v: 5000 }, { to: H, v }])).win; row.push(k); w += Math.min(k, 9) }
  res.push([w, y0, amp, left, push, row.join('/')])
}
res.sort((a, b) => b[0] - a[0]); console.log(res.slice(0, 5).map(r => r.join(' ')).join('\n'))

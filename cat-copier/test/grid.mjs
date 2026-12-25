import { levels } from '../js/levels.js'
import { roll, plan, H } from '../js/core.js'
const l = levels[+process.argv[2]], c = { cheese: '#', cactus: 'x', fall: '.', stuck: 'o' }, p = l.things[0].per
console.log(l.name, 'columns = start time 0..per, rows = speed')
for (const v of [25, 35, 45, 55, 70, 90, 120, 160, 250, 500]) { let s = ''; for (let k = 0; k < 40; k++) s += c[roll(l, plan(k / 40 * p, [{ to: l.things[0].y0 - 4, v: 5000 }, { to: H, v }])).why]; console.log(String(v).padStart(4), s) }

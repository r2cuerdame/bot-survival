import { play } from './bots.mjs'
const [, , k, n, h] = process.argv, a = Array.from({ length: +n }, (_, i) => play(k, 9000 + i, +h)), q = f => { const v = a.map(f).sort((x, y) => x - y); return [.1, .25, .5, .75, .9].map(p => Math.round(v[Math.floor(p * v.length)])) }
console.log(k, h, 'score', q(g => g.score), 'time', q(g => g.t), 'first bloom share', (a.filter(g => g.blooms > 0).length / n).toFixed(2))

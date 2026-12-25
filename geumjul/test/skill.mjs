import * as C from '../js/core.js'
import { drive } from './plan.mjs'
const [, , name, n = 16, flag, from = 0] = process.argv
if (flag) Object.assign(C.K, JSON.parse(flag))
const end = Date.now() + 52000
const kinds = { flee: [{ blind: true }, .15], quick: [{ quick: true }, .15], one: [{ min: 1 }, .15], three: [{ min: 3 }, .15], six: [{ min: 6 }, .15], new: [{ min: 1 }, .6, 24, 15], mid: [{ min: 3 }, .35, 18, 10] }
const T = [], S = [], M = [], G = []; let won = 0; const med = a => [...a].sort((x, y) => x - y)[a.length >> 1]
for (let i = 0; i < n && Date.now() < end; i++) { const { g, sizes } = drive((i + +from) * 91 + 3, ...kinds[name]); T.push(g.t); S.push(g.score); M.push(g.best); G.push(...sizes); won += g.state === 'won' }
if (process.argv[6]) console.log('RAW', name, flag, JSON.stringify(T.map((t, i) => [t, S[i]])))
else console.log(name.padEnd(6), T.length, flag || '', 'dawn', Math.round(won / T.length * 100) + '%', 'time', med(T).toFixed(1), `(${Math.min(...T).toFixed(0)}~${Math.max(...T).toFixed(0)})`, 'score', med(S), `(${Math.min(...S)}~${Math.max(...S)})`, 'biggest', med(M), 'avg ring', (G.reduce((a, b) => a + b, 0) / (G.length || 1)).toFixed(1), 'rings/run', (G.length / T.length).toFixed(1))

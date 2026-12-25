import { STAGES, solve, moves, advance } from '../js/hangul.js'
let bad = 0
for (const s of STAGES) {
  const p = solve(s)
  const seen = new Map(), q = [[s, advance(s, 0)]]
  while (q.length) {
    const [w, k] = q.pop(), key = w.join('') + k
    if (seen.has(key)) continue
    seen.set(key, k >= s.length || solve(w, k) !== null)
    if (k < s.length) for (const m of moves(w)) q.push([m.words, advance(m.words, k)])
  }
  const dead = [...seen.values()].filter(x => !x).length
  bad += dead + (p ? 0 : 1)
  console.log(s.join(''), 'shortest', p?.length, 'states', seen.size, 'dead', dead, p?.map(m => m.words.join('')).join(' > '))
}
process.exit(bad ? 1 : 0)

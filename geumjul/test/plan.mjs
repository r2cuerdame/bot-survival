import * as C from '../js/core.js'
const copy = g => ({ ...g, r: () => .5, next: 1e9, rope: g.rope.slice(), ghosts: g.ghosts.map(e => ({ ...e })), marks: g.marks.map(m => ({ ...m })), events: [] })
const turns = [0, 2.6, -2.6, 1.6, -1.6, 4, -4]
export const planner = ({ min = 1, look = 3.1, blind = false, quick = false, care = 6 } = {}) => {
  let plan = null
  return g => {
    const now = Math.atan2(g.fy, g.fx), list = []
    if (plan) list.push([plan.a, plan.w, true])
    for (let i = 0; i < 10; i++) for (const w of turns) if (Math.abs(w) < 3 || i % 2 === 0) list.push([now + i * .6283, w, false])
    let best = -1e9, pick = [now, 0]
    for (const [a, w, kept] of list) {
      const s = copy(g); let v = kept ? 3 : 0, t = 0, near = 999
      for (; t < look && s.state === 'play'; t += 1 / 15) {
        const had = s.rings; C.tick(s, Math.cos(a + w * t), Math.sin(a + w * t), 1 / 15)
        for (const e of s.ghosts) near = Math.min(near, Math.hypot(e.x - s.x, e.y - s.y))
        if (s.rings > had) { const n = s.events.at(-1).n; if (!blind) v += quick ? 120 * (1 - t / 4) : n >= min ? n * n * 4 * (1 - t / 6) + 10 : -6; break }
      }
      if (s.state === 'lost') v -= 900 - t * 200
      v += Math.min(60, near) * .5 - Math.hypot(s.x - C.W / 2, (s.y - C.H / 2) * .6) * .06
      if (near < 36) v -= (36 - near) * care
      for (const m of s.marks) if (Math.hypot(m.x - s.x, m.y - s.y) < 50) v -= 20
      if (v > best) { best = v; pick = [a, w] }
    }
    plan = { a: pick[0], w: pick[1] }; return plan
  }
}
export const drive = (seed, opt, shake = .1, every = 12, late = 6) => {
  const g = C.newRun(seed), bot = planner(opt), r = C.rng(seed + 9); let cur = { a: 1.57, w: 0 }, t0 = 0, wait = null, k = 0, off = 0
  const sizes = []
  while (g.state === 'play') {
    if (k % every === 0) { wait = { ...bot(g), at: k + late }; off = (r() - .5) * 2 * shake }
    if (wait && k >= wait.at) { cur = wait; t0 = wait.at - late; wait = null }
    const a = cur.a + cur.w * (k - t0) / 60 + off; C.tick(g, Math.cos(a), Math.sin(a), 1 / 60); for (const e of g.events) sizes.push(e.n); g.events.length = 0; k++
  }
  return { g, sizes }
}

import * as C from '../js/core.js'
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r())
const shake = (a, len, ang, r) => { const k = 1 + gauss(r) * len, t = gauss(r) * ang, c = Math.cos(t), s = Math.sin(t); return [(a[0] * c - a[1] * s) * k, (a[0] * s + a[1] * c) * k] }
export const best = (g, seed = 1, greed = .02, err = .03) => {
  const r = C.random(seed); let out, top = -1e9
  for (let i = 0; i < 60; i++) {
    const x = 45 + r() * 300, y = C.edge(g, x) - C.BAND * (.1 + r() * .8), a = [(x - C.START.x) / C.PULL, (y - C.START.y) / C.PULL]; let v = 0
    for (let k = 0; k < 12; k++) { const c = C.clone(g); C.launch(c, ...shake(a, err, .015, r)); C.finish(c); v += c.why === 'wet' ? -3 : c.seats - g.seats + (c.score - g.score) * greed }
    if (v > top) { top = v; out = a }
  }
  return out
}

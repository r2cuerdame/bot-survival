export const R = { body: 1.12, ball: .42, rope: 2.35, slam: 1.2, reach: 3.05, ax: 3.35, z0: -2.7, z1: 4.6 }
const TAU = Math.PI * 2
export const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const make = (seed = 1, wave = 0) => ({
  s: seed >>> 0, t: 0, wave, hp: 3, inv: 0, stun: 0, freeze: 0, phase: 'live', pt: 0, ev: [], hits: 0,
  hand: { x: 0, z: 3.2, vx: 0, vz: 0 }, ball: { x: .9, z: 4.3, vx: 0, vz: 0, cd: 0, heat: 0, spin: 0 },
  giant: { x: 0, z: -1.7, face: 0, sect: [100, 100, 100, 100, 100, 100], wound: -1, core: 2, mode: 'wake', tm: 0, side: 1, aim: { x: 0, z: 0 }, arc: 0, gap: .9, stag: 0, combo: 0, cracked: false }
})
const rnd = g => { g.s = (g.s + 0x6D2B79F5) >>> 0; let t = g.s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const set = (b, m) => { b.mode = m; b.tm = 0 }
const say = (g, k, o = {}) => g.ev.push({ k, ...o })
export const power = v => clamp((v - 6) / 14, 0, 1)
export const fist = g => {
  const b = g.giant, t = b.tm
  if (b.mode === 'stuck') return { x: b.aim.x, z: b.aim.z, y: .5 }
  if (b.mode === 'swing') { const a = b.arc + b.side * (-1.9 + 3.8 * clamp(t / .4, 0, 1)); return { x: b.x + Math.sin(a) * 2.5, z: b.z + Math.cos(a) * 2.5, y: 1.05 } }
  if (b.mode === 'wind') { const a = b.arc - b.side * 1.9; return { x: b.x + Math.sin(a) * 2.2, z: b.z + Math.cos(a) * 2.2, y: 1.5 } }
  return null
}
const hurt = (g, x, z) => {
  if (g.inv > 0 || g.phase !== 'live') return
  const h = g.hand, d = Math.hypot(h.x - x, h.z - z) || 1
  g.hp--; g.inv = 1.5; h.vx = (h.x - x) / d * 13; h.vz = (h.z - z) / d * 13; g.freeze = .11; say(g, 'hurt', { x: h.x, z: h.z, hp: g.hp })
  if (g.hp <= 0) { g.phase = 'fall'; g.pt = 0; say(g, 'fall') }
}
const recoil = (g, nx, nz, k) => { g.stun = .32 * k; g.hand.vx = nx * 7 * k; g.hand.vz = nz * 7 * k }
const strike = (g, pw, nx, nz) => {
  const b = g.giant, a = Math.atan2(nx, nz), rel = wrap(a - b.face), near = b.wound >= 0 && Math.abs(wrap(rel - b.wound * Math.PI / 3)) < .85, k = near ? b.wound : ((Math.round(rel / (Math.PI / 3)) % 6) + 6) % 6, at = { x: b.x + nx * R.body, z: b.z + nz * R.body, a, sec: k, pw }
  g.hits++; g.freeze = .025 + pw * .085
  if (b.mode === 'kneel') { if (pw > .22) { g.phase = 'finale'; g.pt = 0; g.freeze = .2; say(g, 'final', at) } else say(g, 'tink', at); return }
  if (pw < .5) { recoil(g, nx, nz, 1); say(g, 'tink', at); return }
  if (b.sect[k] <= 0) {
    if (pw < .5) { recoil(g, nx, nz, 1); say(g, 'tink', at); return }
    if (!['stuck', 'stag'].includes(b.mode)) { recoil(g, nx, nz, 1.3); say(g, 'block', at); return }
    b.core--; say(g, 'core', { ...at, left: b.core })
    if (b.core <= 0) { set(b, 'kneel'); b.stag = 0; say(g, 'kneel') } else if (b.mode !== 'stuck') { set(b, 'stag'); b.stag = .75 }
    return
  }
  const was = b.sect[k]; b.sect[k] = Math.max(0, was - pw * pw * 340)
  for (const n of [1, 5]) b.sect[(k + n) % 6] = Math.max(12, b.sect[(k + n) % 6] - pw * pw * 16)
  say(g, 'armor', { ...at, was, now: b.sect[k] })
  if (b.sect[k] <= 0) { b.wound = k; say(g, 'bare', at); if (b.mode !== 'stuck') { set(b, 'stag'); b.stag = .9 } }
}
const mind = (g, dt) => {
  const b = g.giant, h = g.hand, dx = h.x - b.x, dz = h.z - b.z, d = Math.hypot(dx, dz), ap = Math.atan2(dx, dz), fast = 1 + Math.min(.3, g.wave * .08)
  b.tm += dt * (['up', 'wind', 'idle'].includes(b.mode) ? fast : 1)
  const turn = v => { const off = { 0: 1.25, 1: .45, 5: -.45, 2: -.5, 4: .5, 3: 1.6 }[b.wound] || 0, w = wrap(ap + off - b.face); b.face = wrap(b.face + clamp(w, -v * dt, v * dt)) }
  if (b.mode === 'wake') { if (b.tm > 1) set(b, 'idle') }
  else if (b.mode === 'idle') {
    turn(1.7); const sp = d > 2.4 ? .85 : 0; b.x = clamp(b.x + dx / d * sp * dt, -1.5, 1.5); b.z = clamp(b.z + dz / d * sp * dt, -2.1, -.7)
    if (b.tm > b.gap) {
      if (rnd(g) < (d < 2.7 ? .55 : d < 3 ? .4 : 0)) { b.arc = ap; b.side = rnd(g) < .5 ? 1 : -1; set(b, 'wind'); say(g, 'wind') }
      else { b.side = wrap(ap - b.face) >= 0 ? 1 : -1; b.combo = b.core < 3 || b.wound >= 0 ? (rnd(g) < .3 ? 1 : 0) : 0; b.aim = { x: h.x, z: h.z }; set(b, 'up'); say(g, 'raise') }
    }
  }
  else if (b.mode === 'up') {
    if (b.tm < .55) { const k = Math.min(1, dt * 9); let tx = h.x + h.vx * .1, tz = h.z + h.vz * .1; const q = Math.hypot(tx - b.x, tz - b.z), m = clamp(q, 1.5, 4.1); tx = b.x + (tx - b.x) / q * m; tz = b.z + (tz - b.z) / q * m; b.aim.x += (tx - b.aim.x) * k; b.aim.z += (tz - b.aim.z) * k }
    if (b.tm > .9) { set(b, 'stuck'); b.cracked = false; b.stag = b.combo ? .42 : 2.2; g.freeze = Math.max(g.freeze, .03); say(g, 'slam', { ...b.aim }); if (Math.hypot(h.x - b.aim.x, h.z - b.aim.z) < R.slam) hurt(g, b.aim.x, b.aim.z) }
  }
  else if (b.mode === 'stuck') { if (b.tm > b.stag) { if (b.combo) { b.combo = 0; b.side *= -1; b.aim = { x: h.x, z: h.z }; set(b, 'up'); b.tm = .12; say(g, 'raise') } else { set(b, 'idle'); b.gap = .55 + rnd(g) * .6 } } }
  else if (b.mode === 'wind') { if (b.tm > .85) { set(b, 'swing'); say(g, 'swing') } }
  else if (b.mode === 'swing') {
    const f = fist(g), a = Math.atan2(f.x - b.x, f.z - b.z); if (d < R.reach && Math.abs(wrap(ap - a)) < .32) hurt(g, b.x, b.z)
    if (b.tm > .4) { set(b, 'idle'); b.gap = .7 + rnd(g) * .6 }
  }
  else if (b.mode === 'stag') { if (b.tm > b.stag) { set(b, 'idle'); b.gap = .45 + rnd(g) * .4 } }
  else if (b.mode === 'kneel') { if (b.tm > 4) { b.core = 1; set(b, 'idle'); b.gap = .5; say(g, 'rise') } }
}
export const step = (g, dt, target) => {
  g.t += dt
  if (g.freeze > 0) { g.freeze -= dt; return }
  if (g.phase !== 'live') { g.pt += dt; if (g.phase === 'finale') dt *= g.pt < 1.1 ? .16 : 1; else dt *= .6 }
  const h = g.hand, b = g.ball, m = g.giant
  g.inv = Math.max(0, g.inv - dt); g.stun = Math.max(0, g.stun - dt); b.cd = Math.max(0, b.cd - dt)
  if (g.phase !== 'fall') {
    const free = g.inv > 1.2 || g.stun > 0 ? .12 : 1, wx = clamp((target.x - h.x) * 22, -10, 10), wz = clamp((target.z - h.z) * 22, -10, 10), k = Math.min(1, dt * 34 * free)
    h.vx += (wx - h.vx) * k; h.vz += (wz - h.vz) * k
  } else { h.vx *= 1 - dt * 6; h.vz *= 1 - dt * 6 }
  h.x = clamp(h.x + h.vx * dt, -R.ax, R.ax); h.z = clamp(h.z + h.vz * dt, R.z0, R.z1)
  if (g.phase !== 'finale') { const dx = h.x - m.x, dz = h.z - m.z, d = Math.hypot(dx, dz) || 1; if (d < R.body + .34) { h.x = m.x + dx / d * (R.body + .34); h.z = m.z + dz / d * (R.body + .34) } }
  { const px = b.x - h.x, pz = b.z - h.z, q = Math.hypot(px, pz); if (q > 1) { const f = 42 * (q - 1) * dt / q; b.vx -= px * f; b.vz -= pz * f } }
  const damp = Math.exp(-dt * .55); b.vx *= damp; b.vz *= damp
  b.x += b.vx * dt; b.z += b.vz * dt
  const rx = b.x - h.x, rz = b.z - h.z, l = Math.hypot(rx, rz)
  if (l > R.rope) { const nx = rx / l, nz = rz / l, out = (b.vx - h.vx) * nx + (b.vz - h.vz) * nz; b.x = h.x + nx * R.rope; b.z = h.z + nz * R.rope; if (out > 0) { b.vx -= nx * out * 1.02; b.vz -= nz * out * 1.02 } }
  let sp = Math.hypot(b.vx, b.vz); if (sp > 25) { b.vx *= 25 / sp; b.vz *= 25 / sp; sp = 25 }
  const ang = l > .8 ? (rx * (b.vz - h.vz) - rz * (b.vx - h.vx)) / (l * l) : 0
  b.spin += (ang - b.spin) * Math.min(1, dt / .38); b.heat = clamp((Math.abs(b.spin) - 3.2) / 4.8, 0, 1)
  if (g.phase === 'live') {
    const dx = b.x - m.x, dz = b.z - m.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, inn = -(b.vx * nx + b.vz * nz)
    if (d < R.body + R.ball) {
      b.x = m.x + nx * (R.body + R.ball); b.z = m.z + nz * (R.body + R.ball)
      if (inn > 0) { const pw = sp > 5 ? clamp(b.heat * .85 + power(sp) * .15, 0, 1) : 0; if (b.cd <= 0) { b.cd = .13; strike(g, pw, nx, nz); b.spin *= .12 } b.vx += nx * inn * 1.5; b.vz += nz * inn * 1.5 }
    }
    const f = fist(g)
    if (f && b.cd <= 0 && Math.hypot(b.x - f.x, b.z - f.z) < 1.0) {
      const pw = sp > 5 ? b.heat : 0
      if (m.mode === 'stuck' && pw > .3 && !m.cracked) { m.cracked = true; m.stag += .7; m.combo = 0; b.cd = .2; b.spin *= .2; g.freeze = .05 + pw * .06; b.vx *= -.5; b.vz *= -.5; say(g, 'fist', { x: f.x, z: f.z, pw }) }
      else if (m.mode !== 'stuck' && pw > .65 && (m.mode === 'swing' || m.tm > .65)) { b.cd = .25; b.spin *= .2; set(m, 'stag'); m.stag = 1.5; g.freeze = .15; b.vx *= -.6; b.vz *= -.6; say(g, 'parry', { x: f.x, z: f.z, pw }) }
    }
    mind(g, dt)
  }
}

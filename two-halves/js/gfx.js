import { W, NEED, LAMPS } from './core.js'
const TAU = Math.PI * 2, FONT = 'BHS, sans-serif'
export const GEM = [['#d9fff6', '#25d8c0', '#0b5e6b'], ['#ffe3f4', '#ff4fa3', '#7a1457'], ['#fff3c4', '#ffb52b', '#8a4708'], ['#efe2ff', '#9a6bff', '#3b1c8c'], ['#dff1ff', '#3fa2ff', '#123f93']]
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c }
const rand = s => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647
const blob = (x, cx, cy, r, stops) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); stops.forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2) }
const crater = (x, cx, cy, r, d, l) => { x.fillStyle = d; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.fillStyle = l; x.beginPath(); x.arc(cx + r * .22, cy + r * .26, r * .78, 0, TAU); x.fill() }
const K = 3
const stone = (S, seed, base, dark, light, holes) => {
  const c = make(S * K, S * K), x = c.getContext('2d'), r = rand(seed); x.scale(K, K); x.translate(S / 2, S / 2); x.fillStyle = base; x.fillRect(-S / 2, -S / 2, S, S)
  for (let i = 0; i < 26; i++) { x.fillStyle = r() < .5 ? light : dark; x.globalAlpha = .1 + r() * .16; x.beginPath(); x.ellipse((r() - .5) * S, (r() - .5) * S, S * (.05 + r() * .16), S * (.03 + r() * .09), r() * 3, 0, TAU); x.fill() } x.globalAlpha = 1
  for (let i = 0; i < holes; i++) { const a = r() * TAU, d = Math.sqrt(r()) * S * .4; crater(x, Math.cos(a) * d, Math.sin(a) * d, S * (.03 + r() * r() * .1), dark, base) }
  for (let i = 0; i < 60; i++) { x.fillStyle = r() < .6 ? dark : light; x.globalAlpha = .5; x.fillRect((r() - .5) * S, (r() - .5) * S, 1.2, 1.2) } return c
}
const iron = S => {
  const c = make(S * K, S * K), x = c.getContext('2d'), r = rand(77); x.scale(K, K); x.translate(S / 2, S / 2); x.fillStyle = '#1a2036'; x.fillRect(-S / 2, -S / 2, S, S)
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, b = (i + 1) / 11 * TAU, q = S * .16; x.fillStyle = ['#35456f', '#1c2440', '#4a5f96', '#273355'][i * 7 % 4]; x.beginPath(); x.moveTo(Math.cos(a) * q, Math.sin(a) * q); x.lineTo(Math.cos(a) * S, Math.sin(a) * S); x.lineTo(Math.cos(b) * S, Math.sin(b) * S); x.lineTo(Math.cos(b) * q, Math.sin(b) * q); x.fill() }
  x.fillStyle = '#4b5d8d'; x.beginPath(); for (let i = 0; i < 11; i++) x.lineTo(Math.cos(i / 11 * TAU) * S * .16, Math.sin(i / 11 * TAU) * S * .16); x.fill(); x.fillStyle = '#8fa9dd'; x.beginPath(); x.moveTo(-S * .1, -S * .08); x.lineTo(S * .05, -S * .13); x.lineTo(-S * .02, 0); x.fill()
  for (let i = 0; i < 30; i++) { x.fillStyle = '#0c1020'; x.fillRect((r() - .5) * S, (r() - .5) * S, 2, 1.4) } return c
}
const ember = S => {
  const c = make(S * K, S * K), x = c.getContext('2d'), r = rand(31); x.scale(K, K); x.translate(S / 2, S / 2); x.fillStyle = '#3a0f14'; x.fillRect(-S / 2, -S / 2, S, S); blob(x, 0, 0, S * .4, [[0, '#ffdf6e'], [.3, '#ff7a1f'], [1, 'rgba(120,20,10,0)']])
  x.fillStyle = '#2b0a12'; for (let i = 0; i < 22; i++) { const a = r() * TAU, d = Math.sqrt(r()) * S * .46, q = S * (.05 + r() * .06); x.beginPath(); for (let j = 0; j < 6; j++) x.lineTo(Math.cos(a) * d + Math.cos(j + r()) * q, Math.sin(a) * d + Math.sin(j + r()) * q); x.fill() } return c
}
const slab = b => {
  const w = b.tw, h = b.th, c = make(w * K, h * K), x = c.getContext('2d'), r = rand(9 + w); x.scale(K, K); const card = b.kind === 'card', g = x.createLinearGradient(0, 0, w * .4, h); g.addColorStop(0, '#fff6e2'); g.addColorStop(1, '#dcbfa8'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  for (let i = 0; i < 16; i++) { x.fillStyle = '#b48a7c'; x.globalAlpha = .12; x.beginPath(); x.ellipse(r() * w, r() * h, 10 + r() * 34, 5 + r() * 14, r() * 3, 0, TAU); x.fill() } x.globalAlpha = 1
  x.strokeStyle = '#2a0f22'; x.lineWidth = 7; x.strokeRect(3, 3, w - 6, h - 6); x.lineWidth = 1.5; x.strokeRect(11, 11, w - 22, h - 22); x.fillStyle = '#240b1f'; x.textAlign = 'center'; x.textBaseline = 'middle'
  if (card) { x.font = `27px ${FONT}`; x.fillText(b.text, w / 2, h * .66); x.font = `14.5px ${FONT}`; x.fillStyle = '#7a3a44'; x.fillText(b.sub, w / 2, h * .83); x.translate(w / 2, h * .32); icon(x, b.card) } else { let z = h * .74; x.font = `${z}px ${FONT}`; const m = x.measureText(b.text).width; if (m > w - 46) { z *= (w - 46) / m; x.font = `${z}px ${FONT}` } x.fillText(b.text, w / 2, h * .54) }
  return c
}
const icon = (x, k) => {
  const half = (cx, cy, r, a, col) => { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = col; x.beginPath(); x.arc(0, 0, r, 0, Math.PI); x.fill(); x.restore() }, line = (...p) => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke() }; x.lineWidth = 5; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#d8334a'
  if (k === 'bounce') { line([44, -30], [44, 30]); line([-34, -22], [36, 0], [-16, 22]); half(-22, 20, 15, .6, '#240b1f') } else if (k === 'pierce') { line([-48, 0], [46, 0]); half(-18, 0, 22, 1.57, '#240b1f'); half(6, 0, 22, -1.57, '#9a6bff') } else if (k === 'burst') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; line([Math.cos(a) * 15, Math.sin(a) * 15], [Math.cos(a) * (i % 2 ? 24 : 36), Math.sin(a) * (i % 2 ? 24 : 36)]) }
  else if (k === 'blast') { x.fillStyle = '#ff7a1f'; x.beginPath(); x.arc(0, 0, 32, 0, TAU); x.fill(); x.fillStyle = '#ffdf6e'; x.beginPath(); x.arc(0, 0, 17, 0, TAU); x.fill() } else if (k === 'edge') { x.strokeStyle = '#240b1f'; x.lineWidth = 9; line([-40, 24], [38, -26]); x.strokeStyle = '#fff'; x.lineWidth = 3; line([-36, 20], [38, -26]) } else lamp(x, 0, 0, 1.7, true)
}
const lamp = (x, cx, cy, s, on) => { x.save(); x.translate(cx, cy); x.scale(s, s); x.fillStyle = on ? '#ff9a2e' : '#2a1626'; x.beginPath(); x.ellipse(0, 0, 9, 11, 0, 0, TAU); x.fill(); if (on) { x.fillStyle = '#fff0b0'; x.beginPath(); x.ellipse(0, 1, 4.6, 7.5, 0, 0, TAU); x.fill() } x.fillStyle = '#17060f'; x.fillRect(-5, -13, 10, 3); x.fillRect(-5, 10, 10, 3); x.restore() }
const eave = (x, cx, y, w, h) => { x.beginPath(); x.moveTo(cx - w / 2 - 12, y + 3); x.quadraticCurveTo(cx - w * .34, y - 1, cx - w * .24, y - h); x.lineTo(cx + w * .24, y - h); x.quadraticCurveTo(cx + w * .34, y - 1, cx + w / 2 + 12, y + 3); x.quadraticCurveTo(cx, y + 12, cx - w / 2 - 12, y + 3); x.fill() }

export const create = canvas => {
  const ctx = canvas.getContext('2d', { alpha: false }); if (!ctx) return null
  let H = 844, D = 2, sky, town, glow, shade, tex, moon, snap = make(4, 4); const cards = new Map()
  const back = () => {
    sky = make(W * D, H * D); let x = sky.getContext('2d'); x.scale(D, D); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#230a3a'); g.addColorStop(.28, '#6d1445'); g.addColorStop(.58, '#d63a3a'); g.addColorStop(.82, '#ff8a42'); g.addColorStop(1, '#ffd08a'); x.fillStyle = g; x.fillRect(0, 0, W, H)
    const r = rand(5); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,230,210,${.15 + r() * .5})`; x.fillRect(r() * W, r() * H * .4, 1.4, 1.4) }
    town = make(W * D, H * D); x = town.getContext('2d'); x.scale(D, D); const G = H - 92
    const hill = (y, amp, col, s) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 6) x.lineTo(i, y - Math.abs(Math.sin(i * .011 * s + s)) * amp - Math.sin(i * .043 + s * 3) * amp * .16); x.lineTo(W, H); x.fill() }
    hill(G - 22, 96, 'rgba(150,30,62,.55)', 1.3); hill(G - 4, 66, 'rgba(92,16,54,.8)', 2.1); x.fillStyle = '#17060f'; x.fillRect(0, G + 32, W, 80)
    x.fillStyle = '#3a0d2c'; eave(x, 40, G + 18, 96, 22); eave(x, 350, G + 18, 96, 22); x.fillRect(4, G + 18, 72, 40); x.fillRect(314, G + 18, 72, 40); x.fillStyle = '#240819'; eave(x, 195, G + 14, 164, 26); x.fillRect(130, G + 14, 130, 50); eave(x, 108, G + 38, 92, 18); eave(x, 282, G + 38, 92, 18); x.fillRect(68, G + 38, 80, 40); x.fillRect(242, G + 38, 80, 40); x.fillStyle = '#17060f'; x.fillRect(0, G + 62, W, 60)
    x.strokeStyle = 'rgba(255,170,90,.55)'; x.lineWidth = 1.6; [[195, 14, 164, 26], [40, 18, 96, 22], [350, 18, 96, 22]].forEach(([cx, y, w, h]) => { x.beginPath(); x.moveTo(cx - w * .24, G + y - h); x.lineTo(cx + w * .24, G + y - h); x.stroke() })
    x.strokeStyle = '#17060f'; x.lineWidth = 2; x.beginPath(); x.moveTo(20, G + 40); x.quadraticCurveTo(195, G + 66, 370, G + 40); x.stroke()
  }
  const build = () => {
    tex = { rock: [stone(140, 3, '#efe0d2', '#b793a0', '#fffaf0', 9), stone(140, 19, '#e4d2cf', '#a582a0', '#fff4ec', 6), stone(140, 44, '#f4e6cf', '#c39b91', '#ffffff', 12)], iron: iron(88), ember: ember(92), boss: [stone(186, 8, '#c9a2b8', '#7d4f80', '#f2d5df', 12), stone(202, 12, '#9fb6c9', '#51668f', '#dcecf5', 14), stone(236, 21, '#fff0d2', '#d9b38e', '#ffffff', 20)] }
    glow = GEM.concat([['', '#ffffff', ''], ['', '#ff7a1f', '']]).map(c => { const o = make(128, 128), x = o.getContext('2d'); x.globalAlpha = 1; blob(x, 64, 64, 64, [[0, c[1]], [.25, c[1] + 'aa'], [.55, c[1] + '33'], [1, c[1] + '00']]); return o })
    shade = make(128, 128); const x = shade.getContext('2d'), g = x.createRadialGradient(46, 40, 8, 64, 64, 66); g.addColorStop(0, 'rgba(255,240,220,.35)'); g.addColorStop(.42, 'rgba(120,20,70,0)'); g.addColorStop(1, 'rgba(66,6,58,.72)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128)
    moon = make(520, 520); const m = moon.getContext('2d'); blob(m, 260, 260, 260, [[0, 'rgba(255,214,170,.75)'], [.6, 'rgba(255,190,140,.4)'], [1, 'rgba(255,150,110,0)']]); m.save(); m.beginPath(); m.arc(260, 260, 170, 0, TAU); m.clip(); m.drawImage(tex.boss[2], 80, 80, 360, 360); m.drawImage(shade, 80, 80, 360, 360); m.restore()
  }
  const size = (w, h, H2, d) => { const re = H !== H2 || D !== d || !sky; H = H2; D = d; if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h; if (re) back(); if (!tex) build() }
  const edge = b => b.cuts.map((s, i) => {
    const [p, q] = s, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, dx = (q[0] - p[0]) / L, dy = (q[1] - p[1]) / L, mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, sg = -mx * -dy - my * dx > 0 ? 1 : -1, nx = -dy * sg, ny = dx * sg, dep = Math.min(b.R > 60 ? 30 : 17, b.r * .7), r = rand(b.seed + i * 97 + 1), n = Math.max(3, Math.round(L / (dep * .55))), dark = new Path2D(), mid = new Path2D(), lit = new Path2D()
    dark.moveTo(p[0], p[1]); for (let j = 0; j <= n * 2; j++) { const t = j / n / 2 * L, z = dep * (j % 2 ? 1.05 : .72) * (.85 + r() * .3); dark.lineTo(p[0] + dx * t + nx * z, p[1] + dy * t + ny * z) } dark.lineTo(q[0], q[1]); dark.closePath()
    for (let j = 0; j < n; j++) { const t0 = j / n * L, t1 = (j + 1) / n * L, tm = (t0 + t1) / 2 + (r() - .5) * dep * .4, z = dep * (.45 + r() * .5), P = (t, k) => [p[0] + dx * t + nx * k, p[1] + dy * t + ny * k]; mid.moveTo(...P(t0, 0)); mid.lineTo(...P(tm, z)); mid.lineTo(...P(t1, 0)); mid.closePath(); lit.moveTo(...P(t0, 0)); lit.lineTo(...P(tm, z)); lit.lineTo(...P(tm, 0)); lit.closePath() }
    return { p, q, dark, mid, lit }
  })
  const image = b => b.tw ? cards.get(b.text) || (cards.set(b.text, slab(b)), cards.get(b.text)) : b.kind === 'boss' ? tex.boss[b.act] : b.kind === 'rock' ? tex.rock[b.look] : tex[b.kind]
  const body = (x, b, time) => {
    if (b.y < -b.r - 90) return; const S = b.tw || (b.kind === 'boss' ? [186, 202, 236][b.act] : b.kind === 'rock' ? 140 : b.kind === 'iron' ? 88 : 92), T = b.th || S, fade = b.life && !b.grand ? Math.min(1, b.life * 3) : 1
    if (b.kind === 'ember' && !b.crumb) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .5 + Math.sin(time * 9 + b.id) * .16; x.drawImage(glow[6], b.x - 62, b.y - 62, 124, 124); x.globalCompositeOperation = 'source-over' }
    if (b.hot && !b.paper) { const v = Math.hypot(b.vx, b.vy) || 1, l = Math.min(v * .16, 90) * (b.shard ? .55 : 1), nx = -b.vy / v * b.r * .8, ny = b.vx / v * b.r * .8; x.globalCompositeOperation = 'lighter'; x.globalAlpha = b.shard ? .35 : .6; x.fillStyle = GEM[b.hue][1]; x.beginPath(); x.moveTo(b.x + nx, b.y + ny); x.lineTo(b.x - b.vx / v * l, b.y - b.vy / v * l); x.lineTo(b.x - nx, b.y - ny); x.fill(); if (!b.shard) x.drawImage(glow[b.hue], b.x - b.r * 2, b.y - b.r * 2, b.r * 4, b.r * 4); x.globalCompositeOperation = 'source-over' }
    x.globalAlpha = fade; x.save(); x.translate(b.x, b.y); x.rotate(b.a); if (!b.path) { b.path = new Path2D(); b.poly.forEach((p, i) => i ? b.path.lineTo(p[0], p[1]) : b.path.moveTo(p[0], p[1])); b.path.closePath(); b.gems = edge(b) }
    x.save(); x.clip(b.path); x.drawImage(image(b), -b.ox - S / 2, -b.oy - T / 2, S, T); if (!b.tw) { x.save(); x.rotate(-b.a); const z = b.kind === 'boss' ? b.R * 1.12 : b.r * 1.35; x.drawImage(shade, -z, -z, z * 2, z * 2); x.restore() }
    const c = GEM[b.hue]; for (const e of b.gems) { x.fillStyle = c[2]; x.fill(e.dark); x.fillStyle = c[1]; x.fill(e.mid); x.fillStyle = c[0]; x.fill(e.lit); x.strokeStyle = '#fff'; x.lineWidth = b.age < .16 ? 9 : 3; x.beginPath(); x.moveTo(...e.p); x.lineTo(...e.q); x.stroke() } x.restore()
    x.strokeStyle = b.kind === 'iron' ? '#9db6ea' : b.kind === 'ember' ? '#ffb04a' : '#2a0c26'; x.lineWidth = b.kind === 'iron' ? 2.4 : 2.2; x.lineJoin = 'round'; x.stroke(b.path)
    if (b.plates) { const n = b.plates.length, sp = TAU / n * .43; for (const p of b.plates) if (p.hp > 0) { x.lineCap = 'butt'; for (const [w, col, o] of [[25, '#0c1020', 0], [19, p.hit > 0 ? '#fff' : '#2b365a', 0], [5, '#8fa9dd', 5]]) { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.arc(0, 0, b.R + 7 + o, p.a - sp, p.a + sp); x.stroke() } for (const o of [-.6, 0, .6]) { x.fillStyle = '#cfe0ff'; x.beginPath(); x.arc(Math.cos(p.a + o * sp) * (b.R + 5), Math.sin(p.a + o * sp) * (b.R + 5), 2.4, 0, TAU); x.fill() } } }
    x.restore(); x.globalAlpha = 1
    if (b.open) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .4 + Math.sin(time * 8) * .2; x.drawImage(glow[5], b.x - b.R * 1.9, b.y - b.R * 1.9, b.R * 3.8, b.R * 3.8); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over' }
  }
  const man = (x, cx, cy, time, act, dir = 1) => {
    x.save(); x.translate(cx, cy); if (act) { x.rotate(Math.atan2(act.dy, act.dx)); x.scale(1, act.dx < 0 ? -1 : 1) } else x.scale(dir, 1); x.fillStyle = x.strokeStyle = '#12040d'; x.lineCap = 'round'; x.lineJoin = 'round'
    const wave = i => Math.sin(time * (act ? 30 : 7) - i * .9) * i * (act ? 1 : 1.5); x.fillStyle = '#ff2f4d'; x.beginPath(); x.moveTo(-2, act ? -3 : -21); for (let i = 1; i < 7; i++) x.lineTo(-2 - i * (act ? 9 : 5), (act ? -4 : -22) + wave(i)); for (let i = 6; i > 0; i--) x.lineTo(-2 - i * (act ? 9 : 5), (act ? -4 : -22) + wave(i) + 6 - i * .5); x.lineTo(-2, act ? 2 : -16); x.fill(); x.fillStyle = '#12040d'
    if (act) { x.beginPath(); x.ellipse(-6, 0, 15, 6, 0, 0, TAU); x.fill(); x.beginPath(); x.arc(10, -3, 6, 0, TAU); x.fill(); x.lineWidth = 5; x.beginPath(); x.moveTo(-14, 2); x.lineTo(-30, 7); x.moveTo(-14, 0); x.lineTo(-27, -5); x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(12, 3); x.lineTo(48, 1); x.stroke() }
    else { x.beginPath(); x.moveTo(-6, -20); x.lineTo(6, -20); x.lineTo(10, 0); x.lineTo(-10, 0); x.fill(); x.beginPath(); x.arc(0, -26, 6, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-13, -28); x.lineTo(0, -38); x.lineTo(13, -28); x.fill(); x.lineWidth = 3; x.beginPath(); x.moveTo(-14, -4); x.lineTo(13, -16); x.stroke() } x.restore()
  }
  const text = (x, s, cx, cy, z, col, a = 1) => { x.globalAlpha = a; x.font = `${z}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.strokeStyle = '#2a0820'; x.lineWidth = z * .2; x.strokeText(s, cx, cy); x.fillStyle = col; x.fillText(s, cx, cy); x.globalAlpha = 1 }
  const shapes = { tri: (x, p, a) => { x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.beginPath(); x.moveTo(p.s, 0); x.lineTo(-p.s * .7, p.s * .6); x.lineTo(-p.s * .5, -p.s * .8); x.fill(); x.restore() }, puff: (x, p, a) => { x.globalAlpha = a * .5; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s * (1.7 - a), 0, TAU); x.fill() }, ring: (x, p, a) => { x.globalAlpha = a; x.strokeStyle = p.c; x.lineWidth = 11 * a; x.beginPath(); x.arc(p.x, p.y, p.s * (1 - a * a * .75), 0, TAU); x.stroke() }, line: (x, p, a) => { x.strokeStyle = p.c; x.lineWidth = p.s * a; x.lineCap = 'round'; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); x.stroke() }, glow: (x, p, a) => { x.globalCompositeOperation = 'lighter'; x.globalAlpha = a; x.drawImage(glow[p.g], p.x - p.s, p.y - p.s, p.s * 2, p.s * 2); x.globalCompositeOperation = 'source-over' } }
  const scene = v => {
    const x = ctx, g = v.game, G = g.G, u = canvas.width / W; x.setTransform(u, 0, 0, u, v.shake[0] * u, v.shake[1] * u); x.drawImage(sky, -14, -14, W + 28, H + 28)
    const act = v.act, mr = [66, 92, 128][act], hide = act === 2 && ['boss', 'finale', 'win'].includes(g.phase); if (!hide) { const s = mr * Math.pow(g.k, 1.4) * 520 / 340; x.drawImage(moon, [282, 250, 195][act] - s, H * [.2, .2, .22][act] - s, s * 2, s * 2) }
    x.fillStyle = 'rgba(255,190,150,.13)'; for (let i = 0; i < 5; i++) { const cx = (v.time * (5 + i * 2) + i * 137) % 640 - 120, cy = H * (.13 + i * .13); x.beginPath(); x.ellipse(cx, cy, 120 - i * 9, 5 + i * 1.6, 0, 0, TAU); x.ellipse(cx + 44, cy + 9, 80, 4, 0, 0, TAU); x.fill() }
    x.drawImage(town, -16, 0, W + 32, H); x.fillStyle = '#17060f'; x.fillRect(-20, H - 2, W + 40, 30); if (!v.ghost) man(x, 195, G - 10, v.time, null, v.dir)
    for (let i = 0; i < LAMPS; i++) { const cx = 50 + i * 72.5, cy = G + 56 - Math.pow(i - 2, 2) * 2.4, on = i < g.lights; if (on) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = .55 + Math.sin(v.time * 3 + i) * .08; x.drawImage(glow[6], cx - 40, cy - 40, 80, 80); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over' } lamp(x, cx, cy, 1.1, on) }
    for (const b of g.bodies) if (b.kind === 'boss' && !b.grand) body(x, b, v.time); for (const b of g.bodies) if (b.crumb && !b.grand) body(x, b, v.time); for (const b of g.bodies) if (!b.crumb && b.kind !== 'boss') body(x, b, v.time); for (const b of g.bodies) if (b.grand) body(x, b, v.time)
    if (v.guide) for (const b of g.bodies) if (b.kind === 'rock' && !b.crumb && !b.hot && b.y > 20) { const q = (v.time * 1.3) % 1, l = b.r * 1.9; x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3.5; x.lineCap = 'round'; x.setLineDash([7, 8]); x.beginPath(); x.moveTo(b.x, b.y - l); x.lineTo(b.x, b.y + l); x.stroke(); x.setLineDash([]); x.fillStyle = '#fff'; x.beginPath(); x.arc(b.x, b.y - l + l * 2 * q, 9, 0, TAU); x.fill(); break }
    if (g.boss?.open) { const b = g.boss, q = (v.time * 1.5) % 1, l = b.R * 1.45; x.strokeStyle = '#fff'; x.lineWidth = 4; x.setLineDash([10, 10]); x.beginPath(); x.moveTo(b.x - l * .8, b.y + l * .6); x.lineTo(b.x + l * .8, b.y - l * .6); x.stroke(); x.setLineDash([]); x.fillStyle = '#fff'; x.beginPath(); x.arc(b.x - l * .8 + l * 1.6 * q, b.y + l * .6 - l * 1.2 * q, 11, 0, TAU); x.fill() }
    for (const p of v.parts) { const a = Math.max(0, p.l / p.m); x.globalAlpha = Math.min(1, a * 2); shapes[p.k](x, p, a); x.globalAlpha = 1 }
    if (v.trail.length > 1) { const t = v.trail, n = t.length; x.globalCompositeOperation = 'lighter'; for (const [w, c] of [[17, v.full ? 'rgba(255,190,60,.55)' : 'rgba(80,210,255,.45)'], [7, '#ffffff']]) { const L = [], R = []; for (let i = 0; i < n; i++) { const a = t[Math.max(0, i - 1)], b = t[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = w * .5 * Math.sin(Math.PI * Math.min(1, (i + .15) / (n - .7))) * (v.full ? 1.5 : 1); L.push([t[i][0] - (b[1] - a[1]) / d * k, t[i][1] + (b[0] - a[0]) / d * k]); R.unshift([t[i][0] + (b[1] - a[1]) / d * k, t[i][1] - (b[0] - a[0]) / d * k]) } x.fillStyle = c; x.beginPath(); L.concat(R).forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.fill() } x.globalCompositeOperation = 'source-over' }
    if (v.ghost) man(x, v.ghost.x, v.ghost.y, v.time, v.ghost)
    const gy = H - 20, gl = 116, f = Math.min(1, g.gauge / (g.has.edge ? 9 : NEED)); if (!['title', 'win'].includes(g.phase)) { const path = () => { x.beginPath(); x.moveTo(195 - gl, gy - 5); x.lineTo(195 + gl - 16, gy - 5); x.lineTo(195 + gl, gy + 5); x.lineTo(195 - gl, gy + 5); x.closePath() }; path(); x.fillStyle = '#4a2140'; x.fill(); x.save(); x.beginPath(); x.rect(195 - gl, gy - 8, gl * 2 * f, 16); x.clip(); path(); x.fillStyle = g.full ? (Math.sin(v.time * 14) > 0 ? '#fff' : '#ffd34d') : '#7fe9ff'; x.fill(); x.restore(); x.fillStyle = '#ff2f4d'; x.fillRect(195 - gl - 24, gy - 4, 20, 8); x.fillStyle = '#ffd08a'; x.fillRect(195 - gl - 5, gy - 9, 4, 18) }
    for (const t of v.texts) text(x, t.s, Math.max(40 + t.z * .5, Math.min(W - 40 - t.z * .5, t.x)), Math.max(104, t.y), t.z * (1 + Math.max(0, t.l - t.m + .12) * 5), t.c, Math.min(1, t.l * 4))
    if (v.red > 0) { const q = x.createRadialGradient(195, H / 2, H * .25, 195, H / 2, H * .62); q.addColorStop(0, 'rgba(255,0,40,0)'); q.addColorStop(1, `rgba(255,0,40,${v.red * .8})`); x.fillStyle = q; x.fillRect(-20, -20, W + 40, H + 40) }
    if (v.white > 0) { x.fillStyle = `rgba(255,255,255,${Math.min(1, v.white)})`; x.fillRect(-20, -20, W + 40, H + 40) }
  }
  const torn = (t, k) => {
    const x = ctx, u = canvas.width / W, far = 1400, { x: cx, y: cy, dx, dy } = t, e = 1 - Math.pow(1 - Math.min(1, k * 2.6), 3), back = k > .8 ? (k - .8) / .2 : 0, gap = 13 * e * (1 - back), slip = 30 * e * (1 - back), band = (w, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(cx - dx * far - dy * w, cy - dy * far + dx * w); x.lineTo(cx + dx * far - dy * w, cy + dy * far + dx * w); x.lineTo(cx + dx * far + dy * w, cy + dy * far - dx * w); x.lineTo(cx - dx * far + dy * w, cy - dy * far - dx * w); x.fill() }
    x.setTransform(u, 0, 0, u, 0, 0); x.drawImage(snap, 0, 0, W, H)
    for (const s of [1, -1]) { const nx = -dy * s, ny = dx * s; x.save(); x.translate(nx * gap + dx * slip * s, ny * gap + dy * slip * s); x.beginPath(); x.moveTo(cx - dx * far, cy - dy * far); x.lineTo(cx + dx * far, cy + dy * far); x.lineTo(cx + dx * far + nx * far, cy + dy * far + ny * far); x.lineTo(cx - dx * far + nx * far, cy - dy * far + ny * far); x.clip(); x.drawImage(snap, 0, 0, W, H); x.restore() }
    x.fillStyle = `rgba(24,4,34,${.5 * (1 - back)})`; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'; band(gap * 3.4 + 3, 'rgba(120,60,200,.28)'); band(gap * 2 + 3, 'rgba(255,90,150,.4)'); x.globalCompositeOperation = 'source-over'; band(gap + 1.5, '#fff')
    if (k < .1) { x.fillStyle = `rgba(255,255,255,${(.1 - k) * 8})`; x.fillRect(0, 0, W, H) }
  }
  return {
    size, frame(v) {
      if (v.tear && v.tear.shot) { torn(v.tear, v.tear.k); return } scene(v)
      if (v.tear) { if (snap.width !== canvas.width || snap.height !== canvas.height) { snap.width = canvas.width; snap.height = canvas.height } snap.getContext('2d').drawImage(canvas, 0, 0); v.tear.shot = true; torn(v.tear, 0) }
    }
  }
}

import { C, TAU, lerp, clamp, near, circ, ell, box, poly, line, arc, at, eye, mouse, cat, mole, drop, stream } from './draw.js'
import * as S from './sound.js'
const E = 1600
const dist = (a, b, c, d) => Math.hypot(a - c, b - d)
const inEll = (x, y, a, b) => (x / a) ** 2 + (y / b) ** 2 < 1
const hole = (host, x, y, r) => ({ host, x, y, r, now: r })

const letters = (g, x, y, k, w, f) => {
  const l = (ox, pts) => line(g, pts.map(([a, b]) => [x + (ox + a) * k, y + b * k]), w * k, f)
  l(0, [[8, 8], [54, 8], [54, 27]]); l(0, [[3, 38], [61, 38]]); l(0, [[32, 38], [32, 61]])
  l(70, [[6, 5], [30, 5], [30, 27], [6, 27], [6, 5]]); l(70, [[56, 1], [56, 33]]); l(70, [[40, 16], [56, 16]])
  l(140, [[5, 9], [33, 9], [28, 34], [8, 56]]); l(140, [[48, 2], [48, 62]]); l(140, [[48, 31], [61, 31]])
  l(210, [[3, 12], [24, 12], [19, 36], [5, 52]]); l(210, [[40, 5], [40, 59]]); l(210, [[27, 31], [40, 31]]); l(210, [[57, 2], [57, 62]])
}

const title = () => {
  const s = { name: 'title', say: '', hintAfter: 1.4, open: 0, t: 0 }
  s.holes = [hole('board', -39, 33, 15)]
  s.back = (g, t) => {
    box(g, -E, -E, 2 * E, 2 * E, 0, C.ink)
    for (let i = 0; i < 24; i++) circ(g, (i * 97) % 520 - 60, (i * 61) % 170 - 60, 1.4 + Math.sin(t * 2 + i) * .5, C.cream)
    box(g, -E, 560, 2 * E, E, 0, '#141a35')
    box(g, 18, 130, 354, 436, 8, C.teal); box(g, 18, 540, 354, 26, 0, C.dteal)
    box(g, 48, 158, 294, 90, 4, C.gold)
    box(g, 122, 356, 146, 206, 4, C.gold); box(g, 122, 356, 146, 206, 4, '#ffdc88')
    for (let i = 0; i < 3; i++) { box(g, 122, 396 + i * 40, 146, 5, 0, C.amber); for (let j = 0; j < 4; j++) arc(g, 143 + j * 35, 386 + i * 40, 7, 0, TAU, 4, [C.red, C.teal, C.ink][(i + j) % 3]) }
    mole(g, 195, 511, t, { look: Math.sin(t) * 3 })
  }
  s.things = [
    { id: 'board', x: 195, y: 203, rim: C.cream, rw: 9, px: 0, py: 0, hit: (x, y) => Math.abs(x) < 170 && Math.abs(y) < 60, slot: () => ({ x: -39, y: 33, r: 15 }), draw: g => { box(g, -164, -56, 334, 116, 10, '#141a3566'); box(g, -167, -60, 334, 116, 10, C.red); box(g, -159, -52, 318, 100, 7, C.deep); box(g, -157, -50, 314, 96, 6, C.red); letters(g, -146, -38, 1.06, 9.5, C.cream) } },
    { id: 'awn', x: 195, y: 268, draw: g => { for (let i = 0; i < 10; i++) { const a = -185 + i * 37; box(g, a, 0, 37.5, 52, 0, i % 2 ? C.cream : C.red); ell(g, a + 18.7, 52, 18.7, 12, i % 2 ? C.cream : C.red) } box(g, -185, 0, 370, 7, 0, '#1f274733') } },
    { id: 'win1', x: 0, y: 0, draw: g => { for (const x of [36, 282]) { box(g, x, 362, 72, 120, 4, C.dteal); box(g, x + 6, 368, 60, 108, 2, '#ffdc88'); box(g, x + 33, 368, 6, 108, 0, C.dteal); arc(g, x + 36, 430, 14, 0, TAU, 9, x < 99 ? C.red : C.brown) } } },
    { id: 'door', x: 195, y: 458, rim: C.gold, rw: 5, px: 0, py: 0, hit: (x, y) => s.open < .1 && Math.abs(x) < 76 && Math.abs(y) < 106, slot: () => ({ x: 0, y: 40, r: 42 }), draw: g => { const w = 146 * (1 - s.open); box(g, -73, -102, w, 206, 4, C.brown); box(g, -73 + w * .09, -90, w * .82, 182, 3, C.dbrown); box(g, -73 + w * .13, -84, w * .74, 170, 2, C.brown); if (w > 40) circ(g, -73 + w * .9, 8, 6, C.gold) } }
  ]
  s.step = (dt, a) => {
    if (a.on('door').length) s.t += dt; else s.t = 0
    if (s.t > 1) { s.open = near(s.open, .93, dt * 2.2); a.on('door').forEach(h => { h.r = Math.max(0, 42 * (1 - s.open * 1.1)) }) }
    if (s.t > 1.9) s.done = true
  }
  s.hint = () => [156, 236, 195, 490]
  s.tip = () => s.t ? '어서 오세요!' : s.held ? '문에 붙여 보세요' : '간판의 구멍을 끌어 보세요'
  return s
}

const donut = () => {
  const s = { name: 'donut', say: '벽 속에 갇혔어요. 배고파요!', thanks: '잘 먹을게요!', who: '생쥐', hintAfter: 3, st: 'in', x: 292, y: 330, v: 0, eat: 0, face: 1 }
  s.holes = [hole('donut', 0, 0, 16)]
  s.back = (g, t) => {
    box(g, -E, -E, 2 * E, 2 * E, 0, '#3b2430')
    for (let i = -10; i < 14; i++) { box(g, i * 96 + 6, -E, 18, 2 * E, 0, '#54343b'); box(g, i * 96 + 24, 250 + (i % 2) * 60, 78, 13, 0, '#54343b') }
    line(g, [[-E, 200], [150, 200], [150, 470], [E, 470]], 13, '#7a8296'); line(g, [[-E, 197], [147, 197]], 3, '#b9c0d0')
    circ(g, 70, 330, 12, '#1a1020'); for (let i = 0; i < 4; i++) { line(g, [[70, 330], [50 - i * 2, 316 + i * 9]], 2, '#1a1020'); line(g, [[70, 330], [90 + i * 2, 316 + i * 9]], 2, '#1a1020') } line(g, [[70, 318], [70, 200]], 1.5, '#c9b9c0'); circ(g, 66, 328, 3, '#fff'); circ(g, 75, 328, 3, '#fff')
    box(g, -E, 546, 2 * E, E, 0, '#c98a5a'); for (let i = 0; i < 9; i++) box(g, -E, 572 + i * 34, 2 * E, 3, 0, '#b27548')
    if (s.st === 'in') mouse(g, s.x, s.y, t, { walk: s.run, face: s.face })
  }
  s.things = [
    { id: 'wall', x: 0, y: 0, rim: '#fff3dc', rw: 4, hit: (x, y) => y < 540, slot: (x, y) => ({ x: clamp(x, 44, 346), y: clamp(y, 140, 492), r: 38 }), draw: g => { box(g, -E, -E, 2 * E, E + 546, 0, C.pink); for (let i = -20; i < 24; i++) for (let j = 0; j < 14; j++) circ(g, i * 48 + (j % 2) * 24, 20 + j * 40, 4, '#ee958d'); box(g, -E, 522, 2 * E, 24, 0, C.cream); box(g, -E, 542, 2 * E, 4, 0, '#1f274722'); box(g, 236, 150, 90, 74, 3, C.brown); box(g, 243, 157, 76, 60, 1, C.sky); poly(g, [[243, 217], [270, 180], [290, 202], [303, 190], [319, 217]], C.green) } },
    { id: 'table', x: 0, y: 0, draw: g => { ell(g, 110, 600, 110, 12, '#1f274722'); box(g, 34, 480, 14, 118, 3, C.dteal); box(g, 172, 480, 14, 118, 3, C.dteal); box(g, 12, 468, 196, 18, 6, C.teal); ell(g, 92, 466, 56, 8, C.cream) } },
    { id: 'donut', x: 90, y: 420, rim: '#b9702f', rw: 4, hit: (x, y) => dist(x, y, 0, 0) < 52, slot: () => ({ x: 0, y: 0, r: 16 }), draw: g => { const n = s.holes[0].host === 'donut'; circ(g, 0, 0, n ? 46 : 48, '#d9924b'); g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 38 + Math.sin(a * 7) * 3; g.lineTo(Math.cos(a) * r, Math.sin(a) * r) } g.fillStyle = n ? '#f47f9b' : '#e8a55c'; g.fill(); if (n) for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 23 + (i % 3) * 5; at(g, Math.cos(a) * r, Math.sin(a) * r, i, 1, 1, () => box(g, -4, -1.5, 8, 3, 1.5, [C.cream, C.gold, C.teal][i % 3])) } else { ell(g, -14, -18, 14, 6, '#f3c386', -.6); for (let i = 0; i < 9; i++) ell(g, Math.cos(i * 2.4) * (8 + i * 2), -8 + Math.sin(i * 2.4) * (6 + i * 1.4), 3, 1.8, C.cream, i) } if (s.eat > 0) for (const [a, b] of [[40, -14], [44, 4], [36, 20]].slice(0, Math.ceil(s.eat * 3))) circ(g, a, b, 12, '#f7e2b8') } }
  ]
  s.over = (g, t) => { if (s.st !== 'in') mouse(g, s.x, s.y, t, { walk: s.st === 'walk', face: s.face, happy: s.st === 'eat' }) }
  s.step = (dt, a) => {
    const h = a.on('wall')[0]; s.run = false
    if (s.st === 'in' && h) { const tx = h.x, ty = h.y + 24, d = dist(s.x, s.y, tx, ty); s.face = tx < s.x ? -1 : 1; s.run = d > 5; const k = Math.min(1, dt * 210 / (d || 1)); s.x = lerp(s.x, tx, k); s.y = lerp(s.y, ty, k); if (d < 5) { s.st = 'fall'; s.v = -190; S.boing() } }
    else if (s.st === 'fall') { s.v += dt * 900; s.y += s.v * dt; if (s.y > 612) { s.y = 612; s.st = 'walk' } }
    else if (s.st === 'walk') { s.face = s.x > 236 ? -1 : 1; s.x = near(s.x, 236, dt * 170); if (Math.abs(s.x - 236) < 1) { s.st = 'hop'; s.v = 0; s.face = -1; S.boing() } }
    else if (s.st === 'hop') { s.v += dt * 2.2; const k = Math.min(1, s.v); s.x = lerp(236, 162, k); s.y = lerp(612, 468, k) - Math.sin(k * 3.14) * 70; if (k === 1) { s.st = 'eat'; s.v = 0 } }
    else if (s.st === 'eat') { s.eat = near(s.eat, 1, dt); if (s.eat === 1) s.done = true }
  }
  s.hint = () => s.holes[0].host === 'donut' ? [90, 420, 280, 330] : null
  s.tip = () => s.held ? '벽에 대면 속이 비쳐요' : s.holes[0].host === 'donut' ? '도넛에서 구멍을 빼 보세요' : ''
  return s
}

const boat = () => {
  const s = { name: 'boat', say: '배가 새고 비까지 와요!', thanks: '이제 볕이 드네요.', who: '고양이', hintAfter: 9, lv: 470, sink: 6, ok: 0, wet: 1, sun: 0 }
  s.holes = [hole('boat', -42, -8, 13)]
  s.back = (g, t) => {
    box(g, -E, -E, 2 * E, 2 * E, 0, lerp(0, 1, s.sun) > .5 ? '#a9dcdc' : '#8fbfc6')
    circ(g, 195, 190, 62, C.gold); at(g, 195, 190, t * .2, 1, 1, () => { for (let i = 0; i < 12; i++) at(g, 0, 0, i / 12 * TAU, 1, 1, () => poly(g, [[74, -8], [74, 8], [98, 0]], C.gold)) })
    const q = g.createLinearGradient(0, s.lv, 0, s.lv + 170); q.addColorStop(0, '#3a8ea6'); q.addColorStop(1, '#17405a');
    poly(g, [[-E, s.lv + 12], ...Array.from({ length: 81 }, (_, i) => [-E + i * 40, s.lv + Math.sin(i * 1.7 + t * 1.4) * 6]), [E, E], [-E, E]], q); box(g, -E, 664, 2 * E, E, 0, '#d8b47c'); ell(g, 70, 666, 60, 20, '#c9a067'); ell(g, 320, 668, 80, 26, '#c9a067')
    for (const x of [30, 250, 365]) line(g, [[x, 664], [x + Math.sin(t + x) * 8, 636], [x - Math.sin(t + x) * 5, 612]], 7, C.dteal)
  }
  s.things = [
    { id: 'boat', x: 195, y: 470, rim: C.cream, rw: 3, hit: (x, y) => Math.abs(x) < 100 && y > -52 && y < 34, slot: () => ({ x: -42, y: -8, r: 13 }), draw: (g, t) => { cat(g, 18, -30, t, { wet: s.wet, sad: s.wet > .5, happy: s.sun > .8 }); if (s.wet > .3) for (let i = 0; i < 3; i++) drop(g, 0 + i * 16, -70 + ((t * 40 + i * 13) % 40), 2.5); poly(g, [[-104, -40], [104, -40], [76, 32], [-76, 32]], C.red); box(g, -110, -46, 220, 13, 5, C.cream); line(g, [[-90, -12], [90, -12]], 2, C.deep); line(g, [[-82, 10], [82, 10]], 2, C.deep) } },
    { id: 'sea', x: 0, y: 0, rim: '#bfe6ee', rw: 4, hit: (x, y) => y > s.lv + 30, slot: (x, y) => ({ x: clamp(x, 50, 340), y: clamp(y, 610, 650), r: 32 }), draw: (g, t) => { g.globalAlpha *= .8; poly(g, [[-E, E], ...Array.from({ length: 81 }, (_, i) => [-E + i * 40, s.lv + 16 + Math.sin(i * 1.3 - t * 1.8) * 6]), [E, E]], '#2f7f9c'); g.globalAlpha /= .8 } },
    { id: 'fish', x: 90, y: 570, rim: C.deep, rw: 3, px: 0, py: 0, hit: (x, y) => inEll(x, y, 46, 30), slot: () => ({ x: -2, y: 0, r: 12 }), draw: (g, t) => at(g, 0, 0, 0, s.ff || 1, 1, () => { const w = Math.sin(t * 9) * 8; poly(g, [[-26, 0], [-50, -18 + w], [-50, 18 + w]], C.amber); ell(g, 0, 0, 34, 22, C.gold); ell(g, -4, 8, 10, 5, C.amber, .5); eye(g, 20, -5, 4) }) },
    { id: 'cloud', x: 195, y: 190, rim: '#fff', rw: 5, px: 0, py: 0, hit: (x, y) => inEll(x, y, 160, 82), slot: (x, y) => ({ x: clamp(x, -30, 30), y: clamp(y, -12, 12), r: 45 }), draw: g => { const p = [[-108, 20, 44], [-62, -14, 56], [0, -26, 72], [66, -10, 58], [112, 20, 42], [0, 26, 60], [-56, 30, 46], [56, 30, 48]]; for (const [x, y, r] of p) circ(g, x, y + 5, r, '#5c6a86'); for (const [x, y, r] of p) circ(g, x, y - 3, r - 4, s.sun > .5 ? '#f4f1ea' : '#7e8ca8') } }
  ]
  s.step = (dt, a, t) => {
    const leak = a.on('boat').length, sea = a.on('sea').length, sun = a.on('cloud').length
    s.lv = near(s.lv, sea ? 590 : 470, dt * 70); s.sink = near(s.sink, leak ? 26 : 0, dt * (leak ? 5 : 40)); s.sun = near(s.sun, sun ? 1 : 0, dt * 2); s.wet = near(s.wet, sun ? 0 : 1, dt)
    const b = s.things[0]; b.y = s.lv + s.sink + Math.sin(t * 1.6) * 4; b.rot = Math.sin(t * 1.3) * .04 - s.sink * .003
    const f = s.things[2], px = f.x; if (s.held !== 'fish') f.x = 195 + Math.sin(t * .55 - 1.2) * 130; s.ff = f.x >= px ? 1 : -1; f.y = lerp(570, 640, (s.lv - 470) / 120) + Math.sin(t * 2) * 5
    S.setWater(leak ? .5 : sea ? 1 : sun ? 0 : .22); s.ok = sun && s.sink < 3 ? s.ok + dt : 0; if (s.ok > 1.6) s.done = true
  }
  s.over = (g, t) => {
    const h = s.holes[0], b = s.things[0]
    if (h.host === 'boat') { const x = b.x + h.x; for (let i = 0; i < 6; i++) { const k = (t * 1.5 + i / 6) % 1; circ(g, x + 14 + k * 34, b.y - 12 - Math.sin(k * 3.1) * 30, 5 * (1 - k) + 1.5, '#9ed4e6') } }
    if (s.sun < 1) { g.globalAlpha = 1 - s.sun; for (let i = 0; i < 36; i++) { const k = (t * 1.3 + i * .377) % 1, x = 60 + (i * 53) % 270; line(g, [[x, 255 + k * (s.lv - 255)], [x - 2, 267 + k * (s.lv - 255)]], 2.5, '#d9eef2') } g.globalAlpha = 1 }
    if (s.sun > 0 && h.host === 'cloud') { const x = 195 + h.x, y = 190 + h.y; g.globalAlpha = .38 * s.sun; poly(g, [[x - 41, y + 22], [x, y + 48], [x + 41, y + 22], [x + 110, b.y - 34], [x - 110, b.y - 34]], '#ffe9a6'); g.globalAlpha = 1 }
    if (h.host === 'sea') for (let i = 0; i < 3; i++) arc(g, h.x, h.y, 40 + i * 10, t * 5 + i, t * 5 + i + 4, 3, '#bfe6ee')
  }
  s.hint = () => s.holes[0].host === 'boat' ? [153, 470, 195, 190] : null
  s.tip = () => s.held ? '' : s.holes[0].host === 'sea' ? '바다가 새고 있어요!' : s.holes[0].host === 'fish' ? '물고기가 어리둥절해요' : ''
  return s
}

const pot = () => {
  const s = { name: 'pot', say: '지하 화분에 물을 주세요', thanks: '꽃이 피었어요!', who: '새싹', hintAfter: 14, tub: 1, pool: 0, grow: 0, fl: 0, wet: 0, step2: 0 }
  s.holes = [hole('sock', 14, 58, 12)]
  const leaf = (g, x, y, k, t) => {
    const h = 14 + k * 78, w = Math.sin(t * 1.5) * 3 * k
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 6, y - h / 2, x + w, y - h); g.lineWidth = 6; g.lineCap = 'round'; g.strokeStyle = C.green; g.stroke()
    ell(g, x - 11, y - h * .45, 13, 6, C.green, .5); ell(g, x + 11, y - h * .6, 13, 6, C.green, -.5)
    if (k > .9) { const r = (k - .9) * 10; for (let i = 0; i < 7; i++) circ(g, x + w + Math.cos(i / 7 * TAU) * 17 * r, y - h + Math.sin(i / 7 * TAU) * 17 * r, 11 * r, C.red); circ(g, x + w, y - h, 10 * r, C.gold) }
  }
  s.back = (g, t) => {
    box(g, -E, -E, 2 * E, 2 * E, 0, C.dbrown); box(g, 12, 70, 366, 346, 0, C.sky); for (let i = 0; i < 8; i++) box(g, 12 + i * 48, 70, 24, 346, 0, '#9fd2d3')
    box(g, 12, 430, 366, 222, 0, '#5a4a63'); for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) box(g, 18 + i * 64 + (j % 2) * 28 - 14, 440 + j * 31, 56, 25, 3, '#655570'); box(g, 378, 60, E, E, 0, C.dbrown); box(g, -E, 60, E + 12, E, 0, C.dbrown)
    line(g, [[12, 122], [100, 132], [190, 118]], 3, C.ink); box(g, 186, 70, 6, 52, 0, C.ink)
    line(g, [[210, 70], [210, 214]], 3, C.ink); line(g, [[336, 70], [336, 214]], 3, C.ink)
    box(g, 356, 128, 26, 12, 3, '#7a8296'); box(g, 312, 128, 50, 12, 6, '#7a8296'); box(g, 312, 128, 12, 24, 4, '#7a8296'); circ(g, 342, 122, 8, C.red)
    if (s.tub < 1) stream(g, 318, 152, 290 - s.tub * 52, 2, t); else drop(g, 318, 158 + (t * 60 % 60), 3)
    box(g, -E, 648, 2 * E, E, 0, '#3d2733')
  }
  const mid = (g, t) => {
    if (s.fl && s.fl < 3) { const x = s.sx; stream(g, x, 440, s.fl === 1 ? 590 : s.fl === 2 ? 588 : 646, 6, t) }
  }
  s.things = [
    { id: 'sock', x: 96, y: 128, rim: C.deep, rw: 3, px: 0, py: 40, hit: (x, y) => x > -34 && x < 52 && y > -10 && y < 86, slot: () => ({ x: 14, y: 58, r: 12 }), draw: g => { g.beginPath(); g.moveTo(-20, 0); g.lineTo(14, 0); g.lineTo(15, 38); g.quadraticCurveTo(46, 40, 44, 62); g.quadraticCurveTo(42, 78, 16, 78); g.quadraticCurveTo(-20, 80, -20, 52); g.closePath(); g.fillStyle = C.red; g.fill(); box(g, -20, 14, 35, 8, 0, C.cream); box(g, -20, 28, 35, 8, 0, C.cream); box(g, -22, -4, 38, 10, 3, C.deep); box(g, -8, -13, 6, 16, 2, C.amber) } },
    { id: 'tub', x: 273, y: 252, rim: C.dteal, rw: 3, px: 0, py: 0, hit: (x, y) => Math.abs(x) < 88 && y > -50 && y < 58, slot: () => ({ x: 0, y: 30, r: 13 }), draw: (g, t) => { const h = 52 * s.tub; if (h > 2) { box(g, -64, 36 - h, 128, h, 3, '#5fb4d6'); box(g, -64, 36 - h, 128, 5, 2, '#bfe6ee') } g.beginPath(); g.moveTo(-80, -30); g.lineTo(-66, 40); g.lineTo(66, 40); g.lineTo(80, -30); g.lineTo(68, -30); g.lineTo(58, 22); g.lineTo(-58, 22); g.lineTo(-68, -30); g.closePath(); g.fillStyle = C.cream; g.fill(); box(g, -84, -36, 22, 10, 4, C.gold); box(g, 62, -36, 22, 10, 4, C.gold); at(g, 10 + Math.sin(t) * 12, 30 - h, Math.sin(t * 2) * .1, 1, 1, () => { ell(g, 0, -8, 17, 11, C.gold); circ(g, 12, -21, 9, C.gold); poly(g, [[19, -23], [29, -19], [19, -16]], C.red); eye(g, 14, -23, 2) }) } },
    { id: 'floor', x: 0, y: 0, rim: C.cream, rw: 3, hit: (x, y) => y > 368 && y < 468, slot: x => ({ x: clamp(x, 40, 350), y: 423, r: 19 }), draw: g => { box(g, 12, 406, 366, 34, 0, C.brown); box(g, 12, 406, 366, 7, 0, '#b0764f'); for (let i = 0; i < 6; i++) box(g, 58 + i * 60, 406, 2, 34, 0, C.dbrown) } }
  ]
  s.over = (g, t) => {
    const u = s.holes[0], inTub = u.host === 'tub' && s.tub > 0
    if (s.pool > .01) { const h = 24 * s.pool; box(g, 12, 406 - h, 366, h, 0, '#5fb4d6cc'); box(g, 12, 406 - h, 366, 3, 0, '#bfe6ee') }
    if (inTub) stream(g, 273, 290, 404 - 24 * s.pool, 6, t)
    if (u.host === 'floor' && s.pool > .01) stream(g, u.x, 408, 442, 9, t)
    mid(g, t)
    cat(g, 88, 648, t, { fur: '#c9ccdb', sleep: !s.wet, sad: s.wet > .1, wet: s.wet })
    if (!s.wet) for (let i = 0; i < 2; i++) { const k = (t * .4 + i * .5) % 1; g.globalAlpha = 1 - k; g.fillStyle = C.cream; g.font = `${14 + k * 8}px Jua`; g.fillText('z', 112 + k * 16, 590 - k * 34); g.globalAlpha = 1 }
    leaf(g, 300, 606, s.grow, t); poly(g, [[270, 604], [330, 604], [322, 648], [278, 648]], C.amber); box(g, 264, 598, 72, 12, 3, '#f0ac46')
  }
  s.step = (dt, a) => {
    const tb = a.on('tub').length, fh = a.on('floor')[0]; s.fl = 0; let flow = 0
    if (tb) { const q = Math.min(s.tub, dt * .55); s.tub -= q; s.pool = Math.min(1, s.pool + q); flow = q ? 1 : 0 } else s.tub = Math.min(1, s.tub + dt * .14)
    if (fh && s.pool > 0) { const q = Math.min(s.pool, dt * .42); s.pool -= q; s.sx = fh.x; flow = 1; s.fl = Math.abs(fh.x - 300) < 42 ? 1 : Math.abs(fh.x - 88) < 40 ? 2 : 2.9; if (s.fl === 1) s.grow = Math.min(1, s.grow + q * 1.12); if (s.fl === 2) s.wet = 1 }
    s.wet = near(s.wet, 0, dt * .3); if (s.grow > .93) s.grow = near(s.grow, 1, dt); S.setWater(flow); if (s.grow >= 1) s.done = true
  }
  s.hint = () => s.pool > .5 ? [s.holes[0].host === 'tub' ? 273 : 110, s.holes[0].host === 'tub' ? 282 : 186, 300, 423] : s.holes[0].host === 'sock' ? [110, 186, 273, 282] : null
  s.tip = () => s.held ? '' : s.wet > .2 ? '그쪽은 자던 고양이예요!' : s.holes[0].host === 'tub' && s.pool > .6 ? '물이 바닥에 고였어요' : s.holes[0].host === 'floor' && s.pool < .01 && s.grow < .9 ? '바닥이 말라 있어요' : ''
  return s
}

const flute = () => {
  const N = [659, 587, 494, 440, 392], slots = [96, 142, 188, 234, 280], ch = [[-52, 14], [8, -10], [56, 22]]
  const s = { name: 'flute', say: '피리가 삑 소리도 안 나요', thanks: '춤이 절로 나네요!', who: '뱀', hintAfter: 9, up: 0, beat: 0, n: 0, puff: [] }
  s.holes = ch.map(([x, y]) => hole('cheese', x, y, 17))
  const free = (list, host, h) => list.filter(p => !s.holes.some(o => o !== h && o.host === host && dist(o.x, o.y, p[0], p[1]) < 4))
  const best = (list, x, y) => list.sort((a, b) => dist(a[0], a[1], x, y) - dist(b[0], b[1], x, y))[0]
  s.back = (g, t) => {
    box(g, -E, -E, 2 * E, 2 * E, 0, '#f2c777'); circ(g, 320, 150, 40, C.red)
    poly(g, [[-E, 470], [-60, 430], [90, 350], [230, 440], [330, 380], [520, 470], [E, 430], [E, E], [-E, E]], '#e5a95a'); box(g, -E, 560, 2 * E, E, 0, '#d18f4c')
    ell(g, 210, 640, 170, 34, C.dteal); ell(g, 210, 638, 158, 29, C.red); ell(g, 210, 637, 142, 24, C.dteal)
    box(g, 60, 262, 270, 13, 4, C.brown); poly(g, [[90, 275], [104, 275], [90, 310]], C.dbrown); poly(g, [[300, 275], [286, 275], [300, 310]], C.dbrown)
  }
  s.things = [
    { id: 'mole', x: 36, y: 408, draw: (g, t) => mole(g, 0, Math.sin(t * (s.play ? 9 : 2)) * 3, t, { look: 3 }) },
    { id: 'flute', x: 60, y: 408, rim: C.dbrown, rw: 3, px: 160, py: 0, hit: (x, y) => x > 20 && x < 330 && Math.abs(y) < 46, slot: (x, y, h) => { const p = best(free(slots.map(v => [v, 0]), 'flute', h), x, y); return p && { x: p[0], y: 0, r: 11, tag: slots.indexOf(p[0]) } }, draw: g => { box(g, 0, -13, 318, 34, 14, '#1f274733'); box(g, 0, -18, 318, 36, 14, C.brown); box(g, 10, -13, 296, 6, 3, '#b0764f'); box(g, 34, -20, 12, 40, 3, C.gold); box(g, 296, -20, 12, 40, 3, C.gold); for (const v of slots) arc(g, v, 0, 12, 0, TAU, 1.5, C.dbrown) } },
    { id: 'cheese', x: 195, y: 218, rim: '#d38f22', rw: 4, px: 0, py: 0, hit: (x, y) => Math.abs(x) < 112 && y > -70 && y < 56, slot: (x, y, h) => { const p = best(free([...ch], 'cheese', h), x, y); return p && { x: p[0], y: p[1], r: 17 } }, draw: g => { poly(g, [[-104, -8], [60, -62], [106, -14], [106, 44], [-104, 44]], C.gold); poly(g, [[-104, -8], [60, -62], [106, -14]], '#ffe08e'); box(g, -104, 38, 210, 6, 0, C.amber) } }
  ]
  s.over = (g, t) => {
    const k = s.up, sw = s.play ? Math.sin(t * 6) : 0
    if (k > .02) { g.beginPath(); g.moveTo(210, 610); g.bezierCurveTo(210 + 34 * sw, 590 - 40 * k, 210 - 40 * sw, 560 - 60 * k, 210 + 24 * sw, 600 - 128 * k); g.lineWidth = 25; g.lineCap = 'round'; g.strokeStyle = C.teal; g.stroke(); g.lineWidth = 9; g.setLineDash([2, 17]); g.strokeStyle = C.gold; g.stroke(); g.setLineDash([]) }
    at(g, 210 + 24 * sw * k, 600 - 128 * k, sw * .16, 1, 1, () => { if (k < .05) { eye(g, -10, -16, 5); eye(g, 10, -16, 5) } else { ell(g, 0, -6, 25, 20, C.teal); eye(g, -9, -10, 4.5, k > .9 ? 0 : 1); eye(g, 9, -10, 4.5, k > .9 ? 0 : 1); line(g, [[0, 10], [0, 18 + sw * 3]], 2.5, C.red); circ(g, -17, -2, 4, C.pink); circ(g, 17, -2, 4, C.pink) } })
    poly(g, [[148, 594], [272, 594], [258, 652], [162, 652]], C.amber); box(g, 142, 586, 136, 14, 6, '#c9802a'); for (let i = 0; i < 4; i++) line(g, [[156 + i * 3, 612 + i * 11], [264 - i * 3, 612 + i * 11]], 2.5, '#c9802a')
    for (const p of s.puff) { g.globalAlpha = 1 - p.k; circ(g, p.x + Math.sin(p.k * 7) * 9, p.y - p.k * 80, 7, C.ink); line(g, [[p.x + 6 + Math.sin(p.k * 7) * 9, p.y - p.k * 80], [p.x + 6 + Math.sin(p.k * 7) * 9, p.y - 24 - p.k * 80]], 3, C.ink); g.globalAlpha = 1 }
  }
  s.step = (dt, a) => {
    const on = a.on('flute').sort((p, q) => p.x - q.x), full = on.length === 3
    if (!full) { s.play = false; s.n = 0; s.beat = 0 } else {
      s.beat += dt; if (s.beat > .7) s.play = true
      if (s.play && s.beat > .7 + s.n * .24) { const h = on[[0, 1, 2, 1, 0, 2, 1, 2][s.n % 8]]; S.flute(N[slots.indexOf(h.x)]); s.puff.push({ x: 60 + h.x, y: 386, k: 0 }); h.now = h.r * 1.5; s.n++ }
      if (s.n >= 16) s.done = true
    }
    s.up = near(s.up, s.play ? 1 : on.length * .12, dt * 1.3); s.puff = s.puff.filter(p => (p.k += dt * .8) < 1)
  }
  s.drop = h => { if (h.host === 'flute') { S.flute(N[slots.indexOf(h.x)], .05, .4); s.puff.push({ x: 60 + h.x, y: 386, k: 0 }) } }
  s.hint = () => { const h = s.holes.find(o => o.host === 'cheese'); return h ? [195 + h.x, 218 + h.y, 60 + (best(free(slots.map(v => [v, 0]), 'flute', h), 188, 0) || [188])[0], 408] : null }
  s.tip = () => { const n = s.holes.filter(h => h.host === 'flute').length; return s.play || s.held ? '' : n === 1 ? '두 개만 더!' : n === 2 ? '하나만 더!' : '' }
  return s
}

const moon = () => {
  const s = { name: 'moon', say: '방이 너무 깜깜해서 못 자겠어요', thanks: '밝으니 잠이 솔솔 와요', who: '아이', hintAfter: 9, ok: 0, dark: 0 }
  s.holes = [hole('night', 285, 178, 38)]
  const land = (g, t, d) => {
    const c = (a, b) => d ? a : b
    box(g, -E, -E, 2 * E, 2 * E, 0, c('#ffe9b0', '#1b2350'))
    if (d) { for (const [x, y] of [[80, 130], [130, 160], [330, 250], [210, 290]]) { const w = Math.sin(t * 7 + x) * 5; line(g, [[x - 13, y - 6 + w], [x, y], [x + 13, y - 6 + w]], 3, C.brown) } for (const [x, y] of [[70, 260], [300, 330]]) { ell(g, x, y, 44, 14, '#fff'); circ(g, x - 8, y - 10, 18, '#fff'); circ(g, x + 14, y - 7, 14, '#fff') } } else for (let i = 0; i < 46; i++) circ(g, (i * 83) % 560 - 85, (i * 47) % 380 - 40, 1.3 + Math.sin(t * 2 + i * 3) * .6, '#cfd8ff')
    poly(g, [[-E, 470], [-80, 440], [120, 380], [300, 440], [470, 390], [E, 450], [E, E], [-E, E]], c('#9fcb7a', '#26346a')); ell(g, 330, 660, 260, 130, c('#7db765', '#202c5c')); box(g, -E, 588, 2 * E, E, 0, c('#7db765', '#202c5c'))
    box(g, 335, 420, 14, 110, 3, c(C.brown, '#151b3c')); circ(g, 342, 400, 44, c(C.green, '#1a2450')); circ(g, 312, 424, 28, c(C.green, '#1a2450')); circ(g, 370, 426, 30, c(C.green, '#1a2450'))
    if (d) { for (const [x, y] of [[325, 395], [352, 380], [366, 420], [310, 428]]) circ(g, x, y, 6, C.red); ell(g, 342, 405, 11, 14, C.dbrown); eye(g, 337, 400, 3, 0); eye(g, 347, 400, 3, 0) } else { circ(g, 336, 400, 7, C.gold); circ(g, 350, 400, 7, C.gold); circ(g, 336, 400, 3, C.ink); circ(g, 350, 400, 3, C.ink) }
    for (const [x, y, f] of [[270, 590, 1], [330, 625, -1]]) at(g, x, y, 0, f, 1, () => { const b = d ? Math.abs(Math.sin(t * 4 + x)) * 9 : 0, w = c('#fff', '#55639a'), k = c(C.ink, '#151b3c'); if (d) for (const l of [-12, 10]) box(g, l, 4 - b, 5, 16, 2, k); ell(g, 0, -b, 25, 16, w); circ(g, -14, -9 - b, 11, w); circ(g, 4, -13 - b, 12, w); ell(g, 25, -4 - b + (d ? -6 : 6), 11, 8, k); if (d) circ(g, 28, -12 - b, 2, '#fff') })
    poly(g, [[20, 402], [122, 330], [224, 402]], c(C.red, '#3a2550')); box(g, 180, 330, 22, 56, 0, c(C.deep, '#2d1c42')); box(g, 34, 400, 176, 190, 0, c(C.cream, '#2c3568')); box(g, 46, 412, 152, 166, 3, c('#ffd98a', '#0e1430'))
    box(g, 56, 548, 134, 12, 3, c(C.brown, '#1d2550')); box(g, 56, 500, 9, 76, 3, c(C.brown, '#1d2550')); box(g, 181, 530, 9, 46, 3, c(C.brown, '#1d2550')); ell(g, 86, 538, 24, 11, c('#fff', '#33407c'))
    const sh = d ? 0 : Math.sin(t * 26) * 1.2
    circ(g, 90 + sh, 518, 20, c('#f2bd91', '#46538c')); g.beginPath(); g.arc(90 + sh, 514, 21, Math.PI * .95, TAU * 1.02); g.fillStyle = c(C.dbrown, '#1a2146'); g.fill()
    if (d) { eye(g, 83, 521, 3.4, 0); eye(g, 98, 521, 3.4, 0); arc(g, 90, 526, 4, .3, 2.8, 2, C.deep) } else { circ(g, 83 + sh, 519, 5.5, '#fff'); circ(g, 98 + sh, 519, 5.5, '#fff'); circ(g, 84 + sh, 519, 2.2, C.ink); circ(g, 97 + sh, 519, 2.2, C.ink) }
    g.beginPath(); g.moveTo(74 + sh, 550); g.quadraticCurveTo(82, 530, 112, 532); g.quadraticCurveTo(170, 530, 184, 550); g.closePath(); g.fillStyle = c(C.teal, '#28356e'); g.fill()
    if (d) { box(g, 130, 430, 44, 40, 2, C.sky); circ(g, 162, 442, 7, C.gold) }
  }
  s.back = (g, t) => land(g, t, true)
  s.things = [{ id: 'night', x: 0, y: 0, rim: '#fff6d8', rw: 4, hit: () => true, slot: (x, y) => dist(x, y, 105, 500) < 74 ? { x: 106, y: 508, r: 58 } : { x: clamp(x, 40, 350), y: clamp(y, 120, 640), r: 38 }, draw: (g, t) => { land(g, t, false); if (s.dark > 0) { g.globalAlpha = s.dark * .45; box(g, -E, -E, 2 * E, 2 * E, 0, '#070a1c'); g.globalAlpha = 1 } } }]
  s.over = (g) => {
    const h = s.holes[0], x = s.hp?.[0] ?? h.x, y = s.hp?.[1] ?? h.y, r = h.now
    if (r > 300) return
    g.beginPath(); g.arc(x, y, r * 2.6, 0, TAU); g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU, true); const q = g.createRadialGradient(x, y, r, x, y, r * 2.6); q.addColorStop(0, '#fff0b866'); q.addColorStop(1, '#fff0b800'); g.fillStyle = q; g.fill()
  }
  s.step = (dt, a) => {
    const h = s.holes[0], kid = h.host === 'night' && h.r >= 58; s.dark = near(s.dark, !kid && h.host === 'night' && h.y < 340 ? 0 : 1, dt * 3)
    s.ok = kid ? s.ok + dt : 0
    if (s.ok > 1.6) { if (!s.grew) { s.grew = 1; s.lock = true; S.win() } h.r = Math.min(1500, h.r * (1 + dt * 2.3)); h.now = h.r }
    if (h.r > 1100) s.done = true
  }
  s.hint = () => s.ok ? null : [s.holes[0].x, s.holes[0].y, 106, 508]
  s.tip = () => s.ok > 1.6 ? '' : s.held ? '밤 너머에 낮이 있어요' : s.ok ? '쉿!' : s.holes[0].y > 340 ? '여기는 벌써 낮이네요' : ''
  return s
}

export const scenes = [title, donut, boat, pot, flute, moon]

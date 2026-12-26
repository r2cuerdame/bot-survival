import { make, W, KINDS, EVENTS, ACTS, rank, GRAZE } from './core.js'
import { create, HUES, LIME, S } from './gfx.js'
import { wake, setOn, sleep, fx, cheer, tick } from './sound.js'
const $ = id => document.getElementById(id), qa = new URLSearchParams(location.search), stage = $('stage'), WHITE = [1, 1, 1], GOLD = [1, .86, .5], DARK = [.02, .015, .06]
let gfx = create($('c')), drawn = ''
const fit = (w, h) => { const k = w + 'x' + h; if (!gfx) return; if (drawn && drawn !== k) { const old = $('c'), c = old.cloneNode(); old.replaceWith(c); gfx.drop(); gfx = create(c) } drawn = k; gfx?.size(w, h, H) }
const load = k => { try { return JSON.parse(localStorage.getItem('firefly.' + k)) } catch { return null } }, save = (k, v) => { try { localStorage.setItem('firefly.' + k, JSON.stringify(v)) } catch { } }
let g, mode = 'title', H = 844, scale = 1, best = load('best') || 0, far = load('act') || 0, seen = load('seen') || {}, sound = true, finger = null, stop = 0, slow = 0, slowTo = 1, shake = 0, time = 0, speed = 1, bloomK = 0, actK = 0, parts = [], lights = [], quality = 2, meter = [], overAt = 0, runs = 0, frames = 0, lastMult = 1, shown = 0, demo = 0, ringK = 0, flap = 0, lean = 0, painted = {}, tipT = 0
const NAMES = ['여는 불꽃', '강바람 불꽃', '대단원'], R = (a, b) => a + Math.random() * (b - a)
const crowd = Array.from({ length: 51 }, (_, i) => { const row = Math.floor(i / 17); return { row, x: (i % 17 + .5) * 24.5 + (row % 2) * 12 - 13 + R(-5, 5), s: [44, 56, 72][row] * R(.92, 1.08), a: Math.random(), ph: R(0, .35), phone: Math.random() < .16, kid: Math.random() < .3, flip: Math.random() < .5 } })

const layout = () => {
  const w = innerWidth, h = innerHeight, busy = g && mode !== 'title', aw = busy ? Math.min(w, h * W / H) : Math.min(w, h * .62); scale = aw / W; if (!busy) H = Math.round(h / scale); const tall = Math.min(h, H * scale); stage.style.width = aw + 'px'; stage.style.height = tall + 'px'
  const d = Math.min(devicePixelRatio || 1, quality); fit(Math.round(aw * d), Math.round(tall * d))
}
const fresh = (act = 0, encore = 0) => { const s = innerHeight / (Math.min(innerWidth, innerHeight * .62) / W); if (Math.abs(s - H) > 2) { const m = mode; mode = 'title'; layout(); mode = m } g = make({ seed: qa.has('seed') ? +qa.get('seed') : Math.floor(Math.random() * 1e9), h: H, act, encore }) }
const text = (el, v) => { if (painted[el] !== v) { painted[el] = v; $(el).textContent = v } }
const pool = Array.from({ length: 12 }, () => $('floats').appendChild(document.createElement('span'))); let pi = 0
const float = (x, y, t, c = '#fff', size = 18) => { const e = pool[pi = (pi + 1) % 12]; e.textContent = t; e.style.color = c; e.style.fontSize = size + 'px'; const X = Math.max(40, Math.min(W - 40, x)) * scale, Y = Math.max(110, y) * scale; e.getAnimations?.().forEach(a => a.cancel()); e.animate?.([{ transform: `translate(${X}px,${Y}px) translate(-50%,-50%) scale(.6)`, opacity: 0 }, { transform: `translate(${X}px,${Y - 10}px) translate(-50%,-50%) scale(1.15)`, opacity: 1, offset: .18 }, { transform: `translate(${X}px,${Y - 20}px) translate(-50%,-50%)`, opacity: 1, offset: .65 }, { transform: `translate(${X}px,${Y - 40}px) translate(-50%,-50%)`, opacity: 0 }], { duration: 850 }) }
const tip = (t, s = 2.4) => { $('tip').textContent = t; $('tip').classList.add('on'); tipT = s }
const teach = (k, t, s) => { if ((seen[k] || 0) < 2 && mode === 'play') { seen[k] = (seen[k] || 0) + 1; save('seen', seen); tip(t, s) } }
const part = (x, y, vx, vy, life, c, size, o = {}) => { if (parts.length < 520) parts.push({ x, y, vx, vy, life, max: life, c, size, drag: 2, grav: 40, cell: S.glow, ...o }) }
const puff = (x, y, n, sp, c, size = 9, life = .7, o) => { for (let i = 0; i < n; i++) { const a = R(0, 6.283), v = sp * R(.25, 1); part(x, y, Math.cos(a) * v, Math.sin(a) * v, life * R(.5, 1), c, size * R(.6, 1.3), o) } }
const light = (x, y, c, i, d = 3) => { lights.push({ x, y, c, i, d }); if (lights.length > 7) lights.shift() }
const hold = ms => { stop = Math.max(stop, ms / 1000) }, buzz = v => { try { navigator.vibrate?.(v) } catch { } }

const on = {
  rise: () => fx.rise(),
  boom: e => { fx.boom(); light(e.x, e.y, HUES[e.hue], 1.1); puff(e.x, e.y, 54, 420, HUES[e.hue].map(v => v * .8), 6, 1.1, { drag: 3.2, grav: 55 }); puff(e.x, e.y, 16, 300, GOLD, 4, 1.5, { drag: 2.6, grav: 60, tw: 1 }); puff(e.x, e.y, 8, 60, WHITE, 26, .22, { grav: 0 }); shake = Math.max(shake, 2.2) },
  crack: e => { fx.crack(); puff(e.x, e.y, 5, 70, WHITE, 6, .3); light(e.x, e.y, HUES[e.hue], .25, 5) },
  pop: e => { fx.pop(); light(e.x, e.y, HUES[e.hue], .4, 5) },
  shoot: e => { fx.shoot(); if (e.mode !== 1) light(e.x, e.y, HUES[e.hue], .3, 4) },
  plop: e => { if (Math.random() < .6) part(e.x, g.floor + 4, R(-14, 14), R(-46, -20), .35, HUES[e.hue], 6, { grav: 160 }) },
  graze: e => { fx.graze(e.gauge, e.close); const p = g.p; for (let i = 0; i < (e.close ? 7 : 3); i++) part(e.x, e.y, R(-90, 90), R(-90, 90), R(.25, .5), LIME, e.close ? 9 : 6, { home: true, grav: 0 }); if (e.close) { hold(14); ringK = 1; if (Math.random() < .4 || g.near < 4) float(p.x, p.y - 34, '아슬!', '#d6ff9a', 17) } teach('graze', '스칠 때마다 빛이 찬다', 2) },
  bloom: e => { fx.bloom(); hold(70); slow = .3; slowTo = .3; light(e.x, e.y, LIME, 1.5, 2); puff(e.x, e.y, 34, 330, LIME, 10, .7); shake = 5; buzz(25); float(e.x, e.y - 50, '만개!', '#e4ffb0', 34); teach('bloom', '지금이다! 불꽃을 먹어라', 2.2) },
  eat: e => { fx.eat(e.n); for (let i = 0; i < 3; i++) part(e.x, e.y, R(-150, 150), R(-150, 150), .35, LIME, 8, { home: true, grav: 0 }); if (e.n % 10 === 0) { float(g.p.x, g.p.y - 42, e.n + ' 연속', '#d6ff9a', 20 + Math.min(14, e.n / 6)); light(g.p.x, g.p.y, LIME, .5, 4); shake = Math.max(shake, 2) } },
  green: e => { fx.green(); hold(40); light(e.x, e.y, LIME, 1.2); puff(e.x, e.y, 40, 340, LIME, 10, .8); shake = 6; float(e.x, e.y, '터뜨렸다!', '#d6ff9a', 22) },
  bloomEnd: e => { fx.end(); puff(e.x, e.y, 12, 90, LIME, 7, .5); if (e.n > 9) float(e.x, e.y - 40, e.n + '개 냠!', '#ffd98a', 26) },
  ram: e => { fx.ram(e.left); hold(95); shake = 11; light(e.x, e.y, WHITE, 1.1, 5); puff(e.x, e.y, 34, 380, GOLD, 10, .7); puff(e.x, e.y, 10, 190, [1, .4, .6], 17, .9, { cell: S.petal, spin: 1, grav: 130 }); buzz(35); float(e.x, e.y - 30, e.left > 0 ? '쾅!' : '', '#fff', 32) },
  shut: e => { fx.shut(); shake = Math.max(shake, 3); puff(e.x, e.y, 10, 150, WHITE, 7, .35); float(e.x, e.y - 44, '꽃잎을 닫았다', '#ffd98a', 20) },
  turn: e => { if (e.score) { for (let i = 0; i < 2; i++) part(e.x, e.y, R(-60, 60), R(-120, 10), R(.4, .8), GOLD, 8) } else puff(e.x, e.y, 2, 50, HUES[e.hue], 6, .3) },
  hurt: e => { fx.hurt(); hold(110); slow = .5; slowTo = .35; shake = 13; light(e.x, e.y, [1, .3, .25], 1.2, 3); puff(e.x, e.y, 26, 260, [1, .5, .3], 9, .6); buzz([40, 30, 60]); if (e.left > 0) float(e.x, e.y - 40, '앗 뜨거!', '#ff9d8a', 24) },
  wind: e => tip(e.to > 0 ? '강바람  >>>' : '<<<  강바람', 1.6),
  act: e => { $('card').hidden = true; void $('card').offsetWidth; $('card').hidden = mode !== 'play'; text('cardAct', g.encore ? `앙코르 ${g.encore} · ${e.act + 1}막` : `${e.act + 1}막`); text('cardName', NAMES[e.act]); text('cardList', [...e.program.map(k => KINDS[k].name), e.event ? EVENTS[e.event] : ''].filter(Boolean).join(' · ')); if (mode === 'play' && e.act > far) { far = e.act; save('act', far) } },
  boss: e => { text('bossName', e.name); $('hp').innerHTML = '<i></i>'.repeat(g.bossMax); $('boss').hidden = false; teach('boss', '빛날 때 꽃 한가운데로 돌진!', 3.4) },
  bossEnd: e => { $('boss').hidden = true; if (e.won) { fx.crown(); hold(160); slow = 1; slowTo = .28; shake = 16; for (const [x, y] of e.at) { light(x, y, GOLD, 1.5, 1.2); HUES.forEach((c, i) => puff(x, y, 16, 180 + i * 50, c, 11, 1.5)); puff(x, y, 18, 260, [1, .55, .75], 20, 1.8, { cell: S.petal, spin: 1, grav: 90 }) } float(W / 2, H * .36, '꽃을 삼켰다!', '#e4ffb0', 36); buzz([30, 40, 80]) } else tip('꽃을 못 삼켰다. 빛 하나를 잃었다', 2.4) },
  over: () => { fx.over(); finish(false) }, win: () => { if (g.crowns >= 3 - g.startAct) fx.crown(); else fx.over(); finish(true) }
}
const num = n => Math.round(n).toLocaleString('ko-KR')
const finish = won => {
  mode = 'end'; overAt = performance.now(); const all = won && g.crowns >= 3 - g.startAct, nb = g.score > best && g.startAct === 0; if (nb) { best = g.score; save('best', best) }
  text('endTop', all ? '불꽃놀이의 주인공' : won ? '불꽃놀이 끝' : `${g.act + 1}막 · ${NAMES[g.act]}`); text('endBig', all ? '다 삼켰다!' : won ? '꽃이 남았다' : '빛이 꺼졌다'); text('rank', rank(g.score)); text('endScore', num(g.score)); text('endBest', nb ? '새 기록!' : g.startAct ? '중간 시작은 기록에 남지 않아요' : '최고 ' + num(best)); text('s1', num(g.bestChain)); text('s2', num(g.grazes)); text('s3', num(g.eaten))
  text('why', won ? `큰 꽃 ${3 - g.startAct}송이 중 ${g.crowns}송이를 삼켰어요` : g.phase === 'boss' ? `꽃까지 ${Math.max(1, g.bossHp)}번 남았어요` : g.blooms === 0 ? '불꽃 가까이 스치면 빛이 차요' : `다음 막까지 ${Math.max(1, Math.ceil(ACTS[g.act].len - g.pt))}초 남았어요`)
  const from = all ? '앙코르: 더 센 불꽃' : far > 0 ? `${far + 1}막부터 연습` : ''; text('from', from); $('from').hidden = !from; $('from').dataset.k = all ? 'encore' : 'act'
  $('again').style.pointerEvents = $('from').style.pointerEvents = 'none'; setTimeout(() => { $('end').hidden = false; setTimeout(() => { $('again').style.pointerEvents = $('from').style.pointerEvents = '' }, 180) }, won ? 900 : 480)
  $('card').hidden = true; $('tip').classList.remove('on'); $('boss').hidden = true
}
const start = (act = 0, encore = 0) => { wake(); fx.tap(); runs++; mode = 'play'; parts = []; lights = []; stop = slow = shake = 0; shown = 0; lastMult = 1; finger = null; for (const k of ['title', 'end', 'pause', 'boss']) $(k).hidden = true; $('hud').hidden = $('mute').hidden = false; $('tip').classList.remove('on'); fresh(act, encore); if (act === 0) teach('drag', '아무 데나 대고 끌기', 3) }
const mute = v => { sound = v; setOn(v); text('mute', v ? '소리 켬' : '소리 끔') }
const first = qa.has('qa') ? +qa.get('act') || 0 : 0
$('go').onclick = () => { mute(true); start(first) }; $('quiet').onclick = () => { mute(false); start(first) }
$('again').onclick = () => start(); $('from').onclick = () => $('from').dataset.k === 'encore' ? start(0, g.encore + 1) : start(far)
$('mute').onclick = e => { wake(); mute(!sound); e.stopPropagation() }
const pause = () => { finger = null; if (mode === 'play') { mode = 'pause'; $('pause').hidden = false; sleep() } }
addEventListener('pointerdown', e => {
  if (e.target.closest('button')) return
  if (mode === 'pause') { mode = 'play'; $('pause').hidden = true; wake() }
  if (mode === 'play' && !finger) { finger = { id: e.pointerId, x: e.clientX, y: e.clientY }; wake() }
})
addEventListener('pointermove', e => { if (finger && e.pointerId === finger.id && mode === 'play') { g.move(g.p.x + (e.clientX - finger.x) / scale * 1.25, g.p.y + (e.clientY - finger.y) / scale * 1.25); lean += ((e.clientX - finger.x) * .05 - lean) * .4; finger.x = e.clientX; finger.y = e.clientY } }, { passive: true })
const lift = e => { if (finger && e.pointerId === finger.id) finger = null }
addEventListener('pointerup', e => { lift(e); if (mode !== 'title') wake() }); addEventListener('pointercancel', lift)
for (const k of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) addEventListener(k, e => e.preventDefault(), { passive: false })
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() }); addEventListener('blur', () => { finger = null })
const keys = new Set(); addEventListener('keydown', e => { keys.add(e.key); if (mode === 'end' && (e.key === ' ' || e.key === 'Enter') && !$('end').hidden && !e.repeat) { e.preventDefault(); start() } }); addEventListener('keyup', e => keys.delete(e.key))
let lateSize = 0; addEventListener('resize', () => { clearTimeout(lateSize); lateSize = setTimeout(() => { const old = H; layout(); if (g && mode === 'title' && Math.abs(old - H) > 2) fresh() }, 160) })

const glow = () => {
  const { put } = gfx
  for (const s of g.sparks) { const c = HUES[s.hue], live = s.life > .3, a = live ? .62 : s.life; put(S.glow, s.x, s.y, live ? 19 : 11, c, a, 1) }
  for (const s of g.shells) if (s.live) { put(S.glow, s.x, s.y, 20, GOLD, .75, 1); if (Math.random() < .7) part(s.x, s.y, R(-16, 16), R(10, 50), .35, GOLD, 5) }
  for (const q of parts) { const k = q.life / q.max; if (q.cell === S.glow) put(S.glow, q.x, q.y, q.size * (.6 + k), q.c, q.tw ? (Math.random() < .45 ? k : .08) : k * .75, 1) }
  for (const c of g.core) { put(S.glow, c.x, c.y, 150, HUES[c.hue], .16, 1) }
  if (mode !== 'title') { const p = g.p, k = bloomK; if (g.state !== 'over') { put(S.glow, p.x, p.y + 6, 40 + 74 * k + p.gauge * 14, LIME, .32 + .2 * k, 1); if (k > .1) for (let i = 0; i < 3; i++) { const a = R(0, 6.283); part(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 20, Math.cos(a) * 40, Math.sin(a) * 40, .4, LIME, 7) } } }
}
const people = () => {
  const { put } = gfx, hot = g.cheer / 8, b = g.beat, top = g.floor, rowY = [.56, .78, 1], lit = [.62, .62, .7]; for (const l of lights) for (let i = 0; i < 3; i++) lit[i] = Math.min(2, lit[i] + l.c[i] * l.i * .75)
  for (const c of crowd) {
    const hop = Math.abs(Math.sin((b * .5 + c.ph) * Math.PI)) * (2 + hot * 15) * (.6 + c.a * .6), up = c.a < .1 + hot * .85, cell = c.phone ? S.p2 : up ? (c.kid ? S.p3 : S.p1) : S.p0
    put(cell, c.x, top + (H - top) * rowY[c.row] - hop + 8, c.s * (c.flip && cell !== S.p2 ? -1 : 1), lit.map(v => v * [.75, .9, 1][c.row]), 1, 0, 0, c.s)
  }
}
const crisp = () => {
  const { put } = gfx, p = g.p, eatT = p.bloom > 0
  if (mode !== 'title') for (const s of g.shells) if (s.t > -.1) { const k = Math.min(1, Math.max(0, s.t / s.T)), c = HUES[s.hue]; put(S.mark, s.tx, s.ty, 62 - 34 * k, c, .25 + .5 * k, 0, time * 2); put(S.core, s.tx, s.ty, 8, c, .3 + .4 * k) }
  for (const s of g.shells) if (s.live) { put(S.seed, s.x, s.y, 22, eatT ? LIME : HUES[s.hue], 1); if (eatT) put(S.ring, s.x, s.y, 34 + 5 * Math.sin(time * 14), LIME, .9) }
  for (const j of g.jets) if (j.warn && j.t < 0) { const k = .35 + .35 * Math.sin(time * 20), c = HUES[j.hue]; if (j.k === 'roman') { const a = Math.atan2(p.y - j.y, p.x - j.x); for (let i = 1; i < 13; i++) put(S.core, j.x + Math.cos(a) * i * 26, j.y + Math.sin(a) * i * 26, 7, c, k) } if (j.k === 'fountain') for (let i = 0; i < 12; i++) put(S.core, j.x + Math.sin(i * 2.4) * i * 3.6, j.y - i * 25, 7, c, k); if (j.k === 'falls') for (let x = 10; x < W; x += 20) if (Math.abs(x - j.x) > 56) put(S.core, x, g.top - 8, 8, c, k) }
  for (const j of g.jets) if (j.k === 'fountain' || j.k === 'roman') put(S.barge, j.x, g.floor + 3, 54, WHITE, 1)
  for (const j of g.jets) if (j.k === 'spiral' && j.t > 0) { put(S.star, j.x, j.y, 44, HUES[j.hue], .9, 0, time * 7); put(S.core, j.x, j.y, 15, WHITE, 1) }
  for (const c of g.core) {
    const col = HUES[c.hue], pulse = 1 + .07 * Math.sin(g.beat * Math.PI * 2), hit = c.cool > .4, r = c.r * pulse
    put(S.shade, c.x, c.y, r * 6, DARK, .5); const last = g.act === 2, layers = last ? 3 : 2, many = c.s ? 6 : last ? 13 : 9; for (let l = 0; l < layers; l++) for (let i = 0; i < many; i++) { const a = i / many * 6.283 + time * (l % 2 ? .5 : -.35) * (c.s || 1) + l * .35, d = r * [1.5, 1.05, .72][last ? l : l * 1], tone = last ? [HUES[4], HUES[2], HUES[1]][l] : l ? col.map(v => v * .55 + .45) : col; put(S.petal, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, r * (c.s ? 1.5 : 1.05), hit ? WHITE : tone, 1, 0, a - 1.571, r * (c.s ? 1.45 : 1.6)) }
    const shut = eatT && g.bites <= 0; if (shut) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 - time * .6; put(S.petal, c.x + Math.cos(a) * r * .42, c.y + Math.sin(a) * r * .42, r * 1.15, col.map(v => v * .45 + .2), 1, 0, a - 1.571, r * 1.3) } else put(S.face, c.x, c.y, r * 1.75, hit ? WHITE : GOLD.map(v => Math.min(1, v * 1.08)), 1, 0, Math.sin(time * 2) * .12)
    if (eatT && g.bites > 0) { put(S.mark, c.x, c.y, r * 4.6 + 8 * Math.sin(time * 16), LIME, 1, 0, time * 3) }
  }
  for (const s of g.sparks) { const live = s.life > .3 && s.age >= s.arm, c = HUES[s.hue], z = s.r * (s.life > .3 ? 1 : Math.max(.25, s.life * 2.2)); if (live) { put(S.core, s.x, s.y, z * 6.1, DARK, .8); put(S.core, s.x, s.y, z * 4.9, eatT ? LIME : c, 1); put(S.core, s.x, s.y, z * (s.split && s.age > s.split.at - .35 && Math.sin(time * 40) > 0 ? 4.4 : 2.7), WHITE, 1) } else put(S.core, s.x, s.y, z * 3, c, .6) }
  for (const q of parts) if (q.cell !== S.glow) { const k = q.life / q.max; put(q.cell, q.x, q.y, q.size, q.c, Math.min(1, k * 2), 0, q.life * 5 * (q.spin || 0)) }
  if (mode !== 'title' && g.state !== 'over') {
    const blink = p.inv > .55 && Math.sin(time * 34) > .2, ending = eatT && p.bloom < .9, k = bloomK, z = 40 + 14 * k
    if (!eatT) { for (let i = 0; i < 24; i++) { const a = -1.571 + i / 24 * 6.283, lit = i / 24 < p.gauge; put(S.core, p.x + Math.cos(a) * GRAZE, p.y + Math.sin(a) * GRAZE, lit ? 6.5 : 3, lit ? LIME : WHITE, lit ? 1 : .26) } if (ringK > .02) put(S.ring, p.x, p.y, GRAZE * 2.4 + 22 * (1 - ringK), LIME, ringK) }
    else { const w = p.bloom / 3.2; put(S.ring, p.x, p.y, 84 + 4 * Math.sin(time * 18), ending && Math.sin(time * 38) > 0 ? [1, .4, .3] : LIME, .85); for (let i = 0; i < 24; i++) { const a = -1.571 + i / 24 * 6.283; if (i / 24 < w) put(S.core, p.x + Math.cos(a) * 49, p.y + Math.sin(a) * 49, 6, ending ? [1, .45, .3] : WHITE, 1) } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + time * 3; put(S.petal, p.x + Math.cos(a) * 25, p.y + Math.sin(a) * 25, 17, LIME, .85 * k, 0, a - 1.571, 28) } }
    if (!blink) { const f = .72 + .28 * Math.sin(flap); for (const s of [-1, 1]) put(S.wing, p.x + s * 9 * (z / 40), p.y - 3, z * .9 * f, [.86, 1, .9], .75, 0, s * 1.02 + lean * .1, z * .95); put(eatT ? S.bug2 : S.fly, p.x, p.y, z, WHITE, 1, 0, Math.max(-.5, Math.min(.5, lean * .35))) }
    if (!eatT) { put(S.core, p.x, p.y, 13, DARK, .9); put(S.core, p.x, p.y, 9, WHITE, 1) }
  }
  people()
}
const attract = dt => { demo += dt; g.p.inv = 9; g.move(W / 2, g.bottom); if (g.phase !== 'show') { g.phase = 'show'; g.pt = 3 } if (g.pt > 20) fresh() }
const hud = dt => {
  shown += (g.score - shown) * Math.min(1, dt * 14); if (Math.abs(g.score - shown) < 2) shown = g.score; text('score', num(shown)); const m = g.mult()
  if (m !== lastMult) { text('mult', '함성 x' + m); if (m > lastMult) { $('mult').classList.remove('up'); void $('mult').offsetWidth; $('mult').classList.add('up') } lastMult = m }
  text('act', `${g.encore ? '앙코르 · ' : ''}${g.act + 1}막 ${NAMES[g.act]}`); [...$('lights').children].forEach((e, i) => e.classList.toggle('off', i >= g.p.lights))
  if (g.phase === 'boss') { [...$('hp').children].forEach((e, i) => e.classList.toggle('off', i >= g.bossHp)); $('fuse').firstChild.style.transform = `scaleX(${Math.max(0, g.bossLeft / ACTS[g.act].boss.limit)})` }
  if (tipT > 0 && (tipT -= dt) <= 0) $('tip').classList.remove('on'); if (g.pt > 1.6 && g.phase === 'show') $('card').hidden = true
}
const STEP = 1 / 120; let acc = 0, prev = 0
const loop = now => {
  requestAnimationFrame(loop); const raw = Math.min(.1, (now - prev) / 1000 || .016); prev = now; frames++; time += raw
  if (mode === 'play') { meter.push(raw); if (meter.length >= 90) { const a = meter.sort((x, y) => x - y)[60]; meter = []; if (a > .024 && quality > 1) { quality = quality > 1.5 ? 1.4 : 1; layout() } } }
  let dt = Math.min(raw, .05); speed = 1
  if (stop > 0) { stop -= raw; dt = 0; speed = .02 } else if (slow > 0) { slow -= raw; speed = slowTo + (1 - slowTo) * Math.max(0, 1 - slow * 4); dt *= speed }
  if (mode === 'pause') dt = 0
  if (keys.size && mode === 'play') { const v = 330 * raw; g.move(g.p.x + ((keys.has('ArrowRight') || keys.has('d')) - (keys.has('ArrowLeft') || keys.has('a'))) * v, g.p.y + ((keys.has('ArrowDown') || keys.has('s')) - (keys.has('ArrowUp') || keys.has('w'))) * v) }
  if (mode === 'title') attract(dt)
  acc += dt; while (acc >= STEP) { acc -= STEP; g.step(STEP) }
  const evs = g.ev; g.ev = []; for (const e of evs) if (mode !== 'title' || e.k === 'boom' || e.k === 'plop' || e.k === 'crack') { if (mode === 'title') { if (e.k !== 'plop') { light(e.x, e.y, HUES[e.hue], e.k === 'boom' ? 1 : .2); puff(e.x, e.y, e.k === 'boom' ? 26 : 4, 240, HUES[e.hue], 7, .8) } } else on[e.k]?.(e) }
  if (mode === 'play') { tick(g.t, speed, { act: g.act, boss: g.phase === 'boss', hot: g.p.bloom > 0 }); cheer(.12 + g.cheer / 8 * .9); if (g.p.bloom > 0 && g.p.bloom < .9) fx.warn() } else cheer(mode === 'end' ? .35 : 0)
  for (const q of parts) { const f = Math.exp(-q.drag * dt); if (q.home && q.life < q.max * .7) { q.vx += (g.p.x - q.x) * dt * 60; q.vy += (g.p.y - q.y) * dt * 60 } q.vx = q.vx * f + g.wind * dt; q.vy = q.vy * f + q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt } parts = parts.filter(q => q.life > 0)
  for (const l of lights) l.i *= Math.exp(-l.d * raw); lights = lights.filter(l => l.i > .01)
  bloomK += ((g.p.bloom > 0 && mode !== 'title' ? 1 : 0) - bloomK) * Math.min(1, raw * 12); actK += (g.act / 2 - actK) * Math.min(1, raw); ringK *= Math.exp(-raw * 7); flap += raw * (34 + 20 * bloomK); lean *= Math.exp(-raw * 9); shake *= Math.exp(-raw * 9)
  if (mode !== 'title') hud(raw)
  gfx?.frame({ dt: Math.max(raw * .4, dt), time, wl: g.floor, bloom: bloomK, act: actK, lights: [...lights].sort((a, b) => a.i - b.i), shake: [R(-1, 1) * shake, R(-1, 1) * shake], wind: g.wind, glow, crisp })
}
if (!gfx) { $('title').innerHTML = '<p>이 브라우저에서는 그림을 그릴 수 없어요.<br>다른 브라우저로 열어 주세요.</p>' } else {
  layout(); fresh(); text('best', best ? '최고 ' + num(best) : ''); requestAnimationFrame(loop)
}
window.__ff = { setQuality(q) { quality = q; layout() }, get game() { return g }, get state() { return { mode, runs, frames, quality, finger: !!finger, x: g.p.x, y: g.p.y, score: g.score, best, act: g.act, phase: g.phase, sparks: g.sparks.length, parts: parts.length, lights: g.p.lights, gauge: g.p.gauge, bloom: g.p.bloom, blooms: g.blooms, scale, H, state: g.state, ended: !$('end').hidden } } }

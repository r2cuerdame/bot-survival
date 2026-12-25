const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url, wide = '390', engine = 'chromium', shots = '', only = ''] = process.argv
const plans = [
  [4.07, [{ to: 194, v: 325 }, { to: 620, v: 80 }]],
  [4.0, [{ to: 174, v: 400 }, { to: 620, v: 52 }]],
  null,
  [4.5, [{ to: 150, v: 5000 }, { to: 312, v: 53 }, { to: 400, v: 5000, wait: 2.9 }, { to: 620, v: 70 }]], // as meant: both cats become slides
  null
]
;(async () => {
  const { roll, plan, H } = await import('../js/core.js'), { levels } = await import('../js/levels.js')
  const b = await pw[engine].launch({ headless: true, args: engine === 'chromium' ? ['--mute-audio'] : [] })
  const c = await b.newContext({ viewport: { width: +wide, height: +wide === 390 ? 844 : 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  if (engine === 'webkit') await c.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined })
  const p = await c.newPage(), bad = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) }); p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
  await p.goto(url); await p.waitForFunction(() => window.__copier)
  const st = () => p.evaluate(() => window.__copier.state), shot = async n => { if (shots) await p.screenshot({ path: `${shots}/${engine[0]}${wide}-${n}.png` }) }, wait = ms => p.waitForTimeout(ms)
  const cdp = engine === 'chromium' ? await c.newCDPSession(p) : null
  const touch = async (type, x, y) => cdp ? cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }) : type === 'touchStart' ? (await p.mouse.move(x, y), p.mouse.down()) : type === 'touchMove' ? p.mouse.move(x, y) : p.mouse.up()
  const until = async (f, ms = 20000) => { const e = Date.now() + ms; while (Date.now() < e) { const s = await st(); if (f(s)) return s; await wait(60) } throw Error('timeout ' + JSON.stringify(await st())) }
  let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const best = i => {
    const l = levels[i], cuts = [...new Set(l.things.flatMap(o => [o.y0 - 6, o.y1 + 4]))].sort((a, b) => a - b); let top = [0]
    for (let n = 0; n < 500 && top[0] < 1; n++) {
      const g = { t0: 1.5 + rnd() * 6, legs: [...cuts, H].map(to => ({ to, v: 40 * 10 ** rnd(), wait: rnd() < .5 ? 0 : rnd() * 3 })) }; if (!roll(l, plan(g.t0, g.legs)).win) continue
      let ok = 0; for (let m = 0; m < 30; m++) ok += roll(l, plan(g.t0 + (rnd() - .5) * .5, g.legs.map(q => ({ ...q, v: q.v * (.8 + rnd() * .4) })))).win
      if (ok / 30 > top[0]) top = [ok / 30, g]
    }
    return [top[1].t0, top[1].legs]
  }
  const drive = async (i, [t0, legs], tag) => {
    const per = levels[i].things.every(o => o.per === levels[i].things[0].per) ? levels[i].things[0].per : 0, T = plan(t0, legs), s0 = await st(); let shift = 0; while (per && T[Math.ceil(s0.top / 2)] + shift < s0.clock + .3) shift += per
    const X = +wide * .6, Y = s0.oy + s0.y * s0.k + 10; await touch('touchStart', X, Y); let shotAt = tag ? 0 : 9, s
    for (;;) {
      s = await st(); if (s.mode !== 'scan' && s.mode !== 'fail') break
      let r = Math.ceil(s0.top / 2); while (r < T.length && T[r] + shift <= s.clock + .06) r++
      await touch('touchMove', X, Y + (r * 2 - s0.y + (r >= T.length ? 30 : 0)) * s0.k)
      const f = (s.y - s.top) / (s.bottom - s.top); if (shotAt < 2 && f > [.35, .75][shotAt]) await shot(`${tag}-scan${shotAt++}`)
      await wait(12)
    }
    await touch('touchEnd'); if (tag) { await wait(700); await shot(tag + '-roll') } return until(s => s.mode === 'win' || s.mode === 'fail')
  }
  let ok = true; const say = (...a) => console.log(engine, wide, ...a)
  try {
    await wait(2600); await shot('1-open')
    if (!only || only === '1') {
      const s = await st(), X = +wide / 2, Y = 120; await touch('touchStart', X, Y); for (let n = 1; n <= 14; n++) { await touch('touchMove', X, Y + n * 40 * s.k); await wait(20) } await touch('touchEnd')
      const f = await until(s => s.mode === 'fail'); say('fast drag fails:', f.why); await wait(1000); await shot('1-fail')
      await touch('touchStart', X, 500); for (let n = 1; n <= 30; n++) { await touch('touchMove', X, 500 - n * 15); await wait(16) } await touch('touchEnd'); const m = await st(); if (m.mode !== 'scan' || m.y > m.top + 60) throw Error('melt ' + JSON.stringify(m)); say('melt ok y', m.y | 0); await shot('1-melt')
      await p.evaluate(() => window.__copier.load(0))
    }
    for (let i = only ? +only - 1 : 0; i < 5; i++) {
      if (only) await p.evaluate(i => window.__copier.load(i), i)
      let s, n = 0; const g = plans[i] || best(i)
      do { if (n) await p.locator('#again').click(); s = await drive(i, g, n ? '' : String(i + 1)); n++ } while (s.mode !== 'win' && n < +(process.env.TRIES || 5))
      say('level', i + 1, s.mode, 'tries', n, s.why); if (s.mode !== 'win') { ok = false; await shot(`${i + 1}-lost`); break } await wait(600); await shot(`${i + 1}-win`)
      if (only) break; await p.locator('#next').click(); await wait(150)
    }
    if (!only && ok) { await until(s => s.mode === 'show'); await wait(2600); await shot('6-album') }
  } catch (e) { ok = false; say('ERR', e.message.slice(0, 400)); await shot('err') }
  say(ok && !bad.length ? 'PASS' : 'FAIL', bad); await b.close(); process.exit(ok && !bad.length ? 0 : 1)
})()

const pw = require(process.env.PLAYWRIGHT || 'playwright')
const [, , url] = process.argv
;(async () => {
  const b = await pw.chromium.launch({ headless: true, args: ['--mute-audio'] })
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), bad = [], out = []
  p.on('pageerror', e => bad.push(e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type())) bad.push(m.text()) })
  const is = (n, v) => { out.push([n, !!v]); if (!v) bad.push(n) }, st = () => p.evaluate(() => window.__holes.state), w = ms => p.waitForTimeout(ms)
  await p.goto(url); await p.waitForFunction(() => window.__holes); await w(400)
  is('title hides retry', !(await p.locator('#again').isVisible())); await p.locator('#mute').tap(); is('mute label', (await p.locator('#mute').textContent()) === '소리 끔'); await p.locator('#mute').tap()
  await p.evaluate(() => window.__holes.go(1)); await w(1000)
  const s = await st(), to = await p.evaluate(() => window.__holes.at(200, 660)); await p.mouse.move(...s.pos[0]); await p.mouse.down(); await p.mouse.move(...to, { steps: 5 }); await p.mouse.up(); await w(600)
  is('drop on nothing returns', (await st()).hosts[0] === 'donut')
  await p.mouse.move(...s.pos[0]); await p.mouse.down(); await p.mouse.move(285, 350, { steps: 5 }); await p.mouse.up(); await w(300); is('wall takes it', (await st()).hosts[0] === 'wall')
  await p.locator('#again').tap(); await w(1000); is('retry resets', (await st()).hosts[0] === 'donut')
  for (const [W, H] of [[844, 390], [1280, 800], [320, 480], [390, 844]]) { await p.setViewportSize({ width: W, height: H }); await w(200); const q = await st(); is(`fits ${W}x${H}`, q.pos[0][0] > 0 && q.pos[0][0] < W && q.pos[0][1] < H); if (W !== 390) await p.screenshot({ path: `test/out/size${W}.png` }) }
  const f = await p.evaluate(async () => { const r = []; for (const i of [2, 3, 5]) { window.__holes.go(i); await new Promise(q => setTimeout(q, 1100)); const a = []; let l = performance.now(); while (a.length < 90) { await new Promise(requestAnimationFrame); const n = performance.now(); a.push(n - l); l = n } a.sort((x, y) => x - y); r.push([i, +a[45].toFixed(1), +a[85].toFixed(1)]) } return r })
  console.log(out.map(o => o.join(':')).join(' | '), 'frames ms median/p95', JSON.stringify(f)); console.log(bad.length ? 'FAIL' : 'PASS', bad); await b.close(); process.exit(bad.length ? 1 : 0)
})()

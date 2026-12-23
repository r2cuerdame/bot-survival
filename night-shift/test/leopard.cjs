const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', rooms = 'hall,vent,door,kitchen', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'];
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] }), kill = setTimeout(async () => { console.log('FAIL timeout'); await browser.close(); process.exit(1); }, 230000), errs = [], res = [];
  for (const id of rooms.split(',')) {
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  const cdp = await c.newCDPSession(p), at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const b = await p.locator('#qa span[data-n="n5"]').boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(500);
  await p.evaluate(async () => { const g = async (n) => import(new URL(`js/${n}.js`, location.href)); window.__lurk = await g('lurk'); });
  const rect = (n, i) => p.evaluate(([n, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = n === 'mon' ? l.mon[i] : l[n]; return { x: f.left + r.x * k, y: f.top + r.y * k, width: r.w * k, height: r.h * k }; }, [n, i]);
  const mid = (r) => [r.x + r.width / 2, r.y + r.height / 2], face = (r) => [r.x + r.width / 2, r.y + 12], snap = (n, r) => out && p.screenshot({ clip: r, path: path.join(out, `${n}_${W}.png`) });
  const put = (cam, p0) => p.evaluate(([cam, p0]) => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, p: 0, route: null, rest: 0, kind: null, move: null, guise: false, flip: null })); Object.assign(s.crew.find((a) => a.who === 'leopard'), { state: 'cross', at: cam, stage: 0, stops: [{ p: p0, hold: 1e9 }], p: p0, t: 0, route: [cam], leg: 0, last: false, kind: 'real', leaving: false, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, trail: [], guise: true, lid: 0.3 }); s.lock = 0; s.time = 5; }, [cam, p0]);
  const read = () => p.evaluate(() => { const { shift: s, impact } = window.__p.state(), a = s.crew.find((x) => x.who === 'leopard'); return { view: s.view, zoom: s.zoomLeft, lock: s.lock, guise: a.guise, state: a.state, lid: window.__lurk.lidAt(a.lid), crackle: a.at > 0 ? s.cams[a.at].crackle : 0, u: impact?.u ?? null }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(10); } return null; };
  const lid = (v) => p.evaluate((v) => { window.__p.state().shift.crew.find((x) => x.who === 'leopard').lid = v; }, v);
  const big = await rect('big'), cam = CAMS.indexOf(id);
    for (const stop of await p.evaluate(async ([id]) => { const { PLAN } = await import(new URL('js/plan.js', location.href)); return [...PLAN[id].stops.map((x) => x[0]), PLAN[id].open].filter((q) => q && window.__lurk.seatAt(id, q)); }, [id])) for (const [k, i] of (await p.evaluate((cam) => window.__p.state().shift.eyes[cam], cam)).entries()) {
      const n = `${id}_${stop}_${'AB'[k]}`; await until((s) => s.lock <= 0, 4000); if ((await read()).view !== null) { await at(...mid(await rect('half'))); await until((s) => s.view === null && s.lock <= 0, 4000); await p.waitForTimeout(500); } await put(cam, stop); await p.waitForTimeout(120);
      await lid(0.5); await p.waitForTimeout(200); await snap(`${n}_s1open`, await rect('mon', i)); await lid(2.15); await p.waitForTimeout(200); await snap(`${n}_s2shut`, await rect('mon', i));
      await at(...face(await rect('mon', i))); const seen = await until((s) => s.view === i && s.zoom <= 0, 5000); await lid(0.5); await p.waitForTimeout(150); await snap(`${n}_z1open`, big); await lid(2.15); await p.waitForTimeout(150); await snap(`${n}_z2shut`, big);
      await p.evaluate(([q]) => { const a = window.__p.state().shift.crew.find((x) => x.who === 'leopard'); a.stops = [{ p: q, hold: 0 }, { p: Math.min(1, q + 0.15), hold: 1e9 }]; }, [stop]);
      const out1 = await until((s) => !s.guise, 2500); await until((s) => s.crackle <= 0, 1500); await p.waitForTimeout(500); await snap(`${n}_z3walk`, big);
      await put(cam, stop); await p.waitForTimeout(80); await at(...mid(big)); const hit = await until((s) => s.state === 'kicked', 800); await until((s) => s.u > 0.18, 900); await snap(`${n}_z4hit`, big); const tip = await p.locator('#tip').innerText().catch(() => '');
      res.push([n, !!seen, !!out1, hit?.guise ?? null, tip]);
    }
  await c.close(); }
  const ok = res.length && res.every((r) => r[1] && r[2] && r[3] && r[4] === '표범이었다') && !errs.length;
  console.log(ok ? 'PASS' : 'FAIL', W, res.length, JSON.stringify(ok ? res[0] : res), 'errors', errs.length, errs[0] || ''); clearTimeout(kill); await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
})();

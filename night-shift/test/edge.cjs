const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', parts = 'wall,zoom,power,phone,kitchen', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout'); await browser.close(); process.exit(1); }, 80000);
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  const cdp = await c.newCDPSession(p);
  const down = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const at = async (x, y) => { await down(x, y); await up(); };
  const rect = (kind, i = 0) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = kind === 'mon' ? l.mon[i] : l[kind]; return { x: f.left + r.x * k, y: f.top + r.y * k, width: r.w * k, height: r.h * k }; }, [kind, i]);
  const mid = async (kind, i) => { const r = await rect(kind, i); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const read = () => p.evaluate(() => { const { shift: s, mode, side, lift } = window.__p.state(); return { mode, side, lift, view: s.view, zoom: s.zoomLeft, lock: s.lock, job: s.job && { ...s.job } }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(20); } throw new Error('until ' + fn); };
  const start = async (chip) => { await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400); const b = await p.locator(`#qa span[data-n="${chip}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await until((s) => s.mode === 'play', 4000); await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.noise = s.chore = 1e9; }); };
  const snap = (n, clip) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`), ...(clip ? { clip } : {}) });
  const breakAll = (on) => p.evaluate((on) => { const s = window.__p.state().shift; window.__whole ||= s.broken; s.broken = on ? () => true : window.__whole; }, on);
  const has = (n) => parts.split(',').includes(n), info = {};
  if (has('wall')) {
    await start('go'); await p.waitForTimeout(900); await snap('wall');
    await breakAll(true); await p.waitForTimeout(600); for (let i = 0; i < 6; i++) { await snap(`wall-glitch${i}`); await p.waitForTimeout(520); } await breakAll(false);
  }
  if (has('zoom')) {
    await start('go');
    for (let i = 0; i < 9; i++) {
      await until((s) => s.view === null && s.lock <= 0, 5000); await at(...await mid('mon', i)); await until((s) => s.view === i && s.zoom <= 0, 6000); await p.waitForTimeout(250); const big = await rect('big'); await snap(`zoom${i}`, big);
      await p.evaluate((i) => { const { shift: s } = window.__p.state(), f = window.__p.office.frames[i].u; window.__p.office.rap = () => {}; s.job = { kind: 'screen', screen: i, cam: s.screens[i].place, knocks: 0, t: 0 }; window.__id = [f, i]; }, i); await p.waitForTimeout(450); await snap(`zoom${i}-glitch`, big);
      await p.evaluate(() => { const g = (v) => v - Math.floor(v), h = (x, y) => { let a = g(x * 123.34), b = g(y * 456.21); const d = a * (a + 45.32) + b * (b + 45.32); a += d; b += d; return g(a * b); }; window.__hop = true; const go = () => { if (!window.__hop) return; const [f] = window.__id; for (let k = 0; k < 40; k++) if (h(Math.floor(f.time.value * 1.7), k) > 0.85) { f.id.value = k; break; } requestAnimationFrame(go); }; go(); }); await p.waitForTimeout(80); await snap(`zoom${i}-jump`, big);
      await p.evaluate(() => { window.__hop = false; const [f, i] = window.__id; f.id.value = i; window.__p.state().shift.job = null; }); await p.waitForTimeout(100); const r = await rect('phone'); await at(r.x, r.y + r.height); await until((s) => s.view === null, 4000);
    }
  }
  if (has('power')) {
    await start('power'); await until((s) => s.job?.kind === 'power', 8000); await p.waitForTimeout(500); await at(...await mid('big')); await until((s) => s.job?.step === 'at' && s.side >= 1, 6000); await p.waitForTimeout(900); await snap('power');
    await down(...await mid('big')); await p.waitForTimeout(1300); await snap('power-lever'); await up();
  }
  if (has('phone')) {
    await start('phone'); await until((s) => s.job?.kind === 'phone', 8000); await p.waitForTimeout(800); await snap('ring'); const f = await rect('phone'), m = await rect('mon', 8);
    info.phone = f; info.clear = f.y >= m.y + m.height || f.x >= m.x + m.width; info.inside = f.x + f.width <= +W;
    await at(f.x + 4, f.y + f.height - 6); await until((s) => s.job?.step === 'talk', 3000); info.edgeTap = true; await p.waitForTimeout(1500); await snap('talk'); await p.waitForTimeout(900); await snap('talk2');
  }
  if (has('kitchen')) {
    await start('go'); const cam = 4;
    await p.evaluate(async () => { window.__plan = (await import(new URL('js/plan.js', location.href))).PLAN; });
    const i = await p.evaluate((cam) => window.__p.state().shift.eyes[cam][0], cam);
    const put = (who) => p.evaluate(([who, cam]) => { const s = window.__p.state().shift, q = window.__plan.kitchen.stops.at(-1)[0]; s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, p: 0, route: null, rest: 0, kind: null, move: null, guise: false, flip: null })); Object.assign(s.crew.find((a) => a.who === who), { state: 'cross', at: cam, stage: 0, stops: [{ p: q, hold: 1e9 }], p: q, t: 0, route: [cam], leg: 0, last: false, kind: 'real', leaving: false, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, trail: [], guise: false }); s.time = 5; }, [who, cam]);
    for (const who of ['rabbit', 'raccoon', 'giraffe']) { await put(who); await p.waitForTimeout(700); await snap(`kitchen-wall-${who}`, await rect('mon', i)); }
    await at(...await mid('mon', i)); await until((s) => s.view === i && s.zoom <= 0, 6000);
    for (const who of ['rabbit', 'raccoon', 'giraffe']) { await put(who); await p.waitForTimeout(1300); await snap(`kitchen-big-${who}`, await rect('big')); }
  }
  console.log(errs.length ? 'FAIL' : 'PASS', W, JSON.stringify(info), 'errors', errs.length, errs[0] || ''); clearTimeout(kill); await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });

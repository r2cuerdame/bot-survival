const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [out, only = 'room,duct,flip,back,exit'] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const TAIL = '  requestAnimationFrame(frame);\n});', EYE = '  requestAnimationFrame(frame);\n  window.__p = { state: () => ({ mode, shift, zoomK }) };\n});';
const CASES = {
  room: { night: 1, view: 0, secs: 9, route: [1, 3], from: 0.9 },
  duct: { night: 1, view: 0, secs: 9, route: [2], from: 0.9 },
  flip: { night: 2, view: 1, secs: 15, route: [1, 3], from: 6.2 },
  back: { night: 1, view: 0, secs: 9, route: [1], from: 0.9, home: true },
  peek: { night: 1, view: 0, secs: 6.5, route: [2], from: 2.4, peek: true },
  exit: { night: 1, view: 3, secs: 24, route: [3], from: 16, bored: true }
};
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  for (const name of only.split(',')) {
    const k = CASES[name], errs = [], c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((n) => localStorage.setItem('nightShiftSlow.save', JSON.stringify({ best: n - 1, day: n, told: { sit: 1, wide: 1, power: 1, phone: 1, screen: 1, chance: 1 }, kicks: 3 })), k.night);
    await p.route('**/js/main.js', async (r) => { const a = await r.fetch(), s = (await a.text()).replaceAll('\r\n', '\n'); await r.fulfill({ response: a, body: s.replace(TAIL, EYE) }); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/night-shift/`); await p.waitForFunction(() => window.__p, null, { timeout: 40000 }); await p.waitForTimeout(400);
    await p.locator('#go').tap(); for (let i = 0; i < 80 && (await p.evaluate(() => window.__p.state().mode)) !== 'play'; i++) { await p.touchscreen.tap(195, 700); await p.waitForTimeout(120); }
    await p.waitForFunction((v) => { const s = window.__p.state().shift; if (s.view === null && s.want === null && s.still()) { if (s.hides(v)) s.sit(); else s.look(v); } return s.view === v && s.zoomLeft <= 0; }, k.view, { timeout: 15000 });
    await p.evaluate((k) => { const s = window.__p.state().shift; s.plan = s.plan.slice(0, 1); s.jobs = []; s.plan[0].route = k.route; s.plan[0].at = s.time + (k.home ? 60 : 0.3); s.plan[0].kind = k.home ? 'feint' : k.peek ? 'peek' : 'real'; if (k.bored) s.R.gazed = 0; if (k.home) { const a = s.crew[0]; Object.assign(a, { state: 'home', t: 0, dur: 1.5, at: -1, from: 1 }); } }, k);
    const t0 = Date.now(); let n = 0;
    while (Date.now() - t0 < k.secs * 1000) { const s = Date.now() - t0; if (s > k.from * 1000 && n < 20) { const a = await p.evaluate(() => { const a = window.__p.state().shift.crew.find((x) => x.who !== 'sheep' && x.state !== 'idle') || window.__p.state().shift.crew[0]; return `${a.state}_p${a.p.toFixed(2)}${a.guise ? '_g' : ''}`; }); await p.screenshot({ path: path.join(out, `${name}_${String(n++).padStart(2, '0')}_${a}.jpg`), type: 'jpeg', quality: 70, clip: { x: 0, y: 170, width: 390, height: 290 } }); } await p.waitForTimeout(Math.max(20, (k.secs - k.from) * 1000 / 20 - 60)); }
    console.log(name, 'errors', errs.length, errs[0] || ''); await c.close();
  }
  await b.close(); srv.close();
})();

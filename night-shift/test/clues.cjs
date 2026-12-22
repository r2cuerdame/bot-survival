const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', url = '', only = '1234567'] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SPOT = { 1: 0, 2: 4, 3: 5, 4: 0, 5: 7, 6: 8 };
let browser;
const stop = setTimeout(async () => { console.log('FAIL timeout', W); await browser?.close(); process.exit(1); }, 240000);
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [], rows = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; localStorage.setItem('nightShift3d.save', JSON.stringify({ kicks: 23, tries: 1, clears: 1 })); });
  const cdp = await c.newCDPSession(p);
  const at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const tap = async (kind, i = 0) => at(...await p.evaluate(([kind, i]) => { const l = window.__p.layout(), b = document.getElementById('frame').getBoundingClientRect(), k = b.width / l.W; const r = kind === 'mon' ? l.mon[i] : kind === 'big' ? l.big : { x: 170, y: l.H - 50, w: 50, h: 20 }; return [b.left + (r.x + r.w / 2) * k, b.top + (r.y + r.h / 2) * k]; }, [kind, i]));
  const read = () => p.evaluate(() => { const s = window.__p.state(); return { mode: s.mode, view: s.shift.view, zoom: s.shift.zoomLeft, u: s.impact?.u ?? -1, call: s.call?.step, line: s.call?.i, end: s.ending?.step, et: s.ending?.t }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(25); } return null; };
  const shot = async (n) => { if (out) await p.screenshot({ path: path.join(out, `${n}-${W}.png`) }); };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  for (const n of [...only].map(Number)) {
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1');
    await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
    if (n === 7) {
      await p.evaluate(() => { window.__gap = []; let l = 0; window.__slow = []; const f = (t) => { if (l) { window.__gap.push(t - l); if (t - l > 34) { const e = window.__p.state().ending; window.__slow.push(`${e ? e.step + ' ' + e.t.toFixed(1) : 'title'}: ${Math.round(t - l)}`); } } l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await chip('end'); await until((s) => s.end === 'live' && s.et > 1, 9000); await tap('mon', 4);
      await until((s) => s.end === 'stare' && s.et > 0.5, 12000); await shot('n7-mask');
      const woke = await until((s) => s.end === 'stare' && s.et > 3.6, 6000); await shot('n7-watchers');
      const black = await until((s) => s.end === 'black' && s.et > 2.2, 9000); await shot('n7-black');
      const g = await p.evaluate(() => window.__gap); console.log('slow frames', await p.evaluate(() => window.__slow)); rows.push({ n, line: `frames ${g.length}, longest ${Math.max(...g).toFixed(1)} ms, over 50 ms ${g.filter((x) => x > 50).length}`, ok: !!woke && !!black }); continue;
    }
    await chip(n); await until((s) => s.call === 'ring', 4000); await p.waitForTimeout(250); await tap('low');
    await until((s) => s.call === 'talk' && s.line === 1, 9000); await p.waitForTimeout(150);
    const fit = await p.evaluate(() => { const e = document.getElementById('say'), r = document.createRange(); r.selectNodeContents(e.firstChild); return { text: e.firstChild.textContent, rows: r.getClientRects().length }; });
    if (n > 1) await shot(`n${n}-call`);
    for (let i = 0; i < 20 && (await read()).mode === 'call'; i++) { await tap('low'); await p.waitForTimeout(200); }
    await until((s) => s.mode === 'play', 4000);
    await p.evaluate((n) => { const s = window.__p.state().shift; s.next = s.chore = 1e9; s.crew.forEach((a) => { a.act = n === 4 ? 1 : 0; a.actLeft = 1e9; }); }, n);
    await p.waitForTimeout(900); await shot(`n${n}-all`);
    await tap('mon', SPOT[n]); const seen = await until((s) => s.view === SPOT[n] && s.zoom <= 0, 4000); await p.waitForTimeout(450); await shot(`n${n}-near`);
    if (n === 6) { await p.evaluate(() => { const s = window.__p.state().shift; Object.assign(s.crew[0], { state: 'cross', at: 8, p: 0.5, t: 1, dur: 60, route: [8], leg: 0, last: true, turnAt: 0, trail: [] }); }); await p.waitForTimeout(200); await tap('big'); await until((s) => s.u > 0.005, 2000); await shot('n6-kick'); }
    rows.push({ n, line: fit.text, lines: fit.rows, ok: !!seen });
  }
  console.table(rows); console.log(errs.length ? errs.slice(0, 5) : 'errors 0');
  const pass = rows.every((r) => r.ok && (r.lines ?? 1) === 1) && !errs.length;
  console.log(pass ? 'PASS' : 'FAIL', W); clearTimeout(stop); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', e.message); await browser?.close(); process.exit(1); });

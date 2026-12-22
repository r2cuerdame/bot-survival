const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W, H, out = '', url = '', mode = 'full', seed = '7'] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; window.__buzz = 0; Navigator.prototype.vibrate = () => { window.__buzz++; return true; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?seed=${seed}${mode === 'ending' ? '&qa=1' : ''}`);
  await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
  const cdp = await c.newCDPSession(p);
  const spot = (kind, i) => p.evaluate(([kind, i]) => {
    const l = window.__p.layout(), b = document.getElementById('stage').getBoundingClientRect(), k = b.width / l.W;
    const r = kind === 'mon' ? l.mon[i] : kind === 'dead' ? l.dead : kind === 'big' ? l.big : { x: 150, y: l.H - 40, w: 90, h: 20 };
    return [b.left + (r.x + r.w / 2) * k, b.top + (r.y + r.h * (kind === 'big' ? 0.62 : 0.5)) * k];
  }, [kind, i]);
  const tap = async (kind, i = 0) => { const [x, y] = await spot(kind, i); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const took = new Set();
  const shot = async (n) => { if (out && !took.has(n)) { took.add(n); await p.screenshot({ path: path.join(out, `${n}-${W}x${H}.png`) }); } };
  const read = () => p.evaluate(() => { const { mode, shift: s, ending, since, impact } = window.__p.state(); return { mode, view: s.view, zoom: s.zoomLeft, lock: s.lock, time: s.time, kicks: s.kicks, wrong: s.wrong, over: s.over, since, u: impact?.u ?? -1, step: ending?.step, et: ending?.t, rooms: s.rooms.map((r) => [r.who, r.state, r.dark, r.t]) }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(60); } return null; };
  await p.waitForTimeout(900);
  await shot('1-title');
  let pass = false, info = {};
  if (mode === 'ending') {
    await tap('dead');
    await until((s) => s.step === 'on' && s.et > 1.2, 9000); await shot('e1-on');
    await tap('dead'); await until((s) => s.step === 'near' && s.et > 1.3, 5000); await shot('e2-near');
    await tap('big'); await p.waitForTimeout(1900); await shot('e3-turning'); await until((s) => s.et > 5, 9000); await shot('e4-mask');
    await until((s) => s.step === 'black' && s.et > 2, 12000); await shot('e5-end');
    await tap('desk'); await p.waitForTimeout(300);
    info = await read(); pass = info.mode === 'title' && !errs.length;
  } else {
    await tap('desk');
    const lost = await until((s) => { return s.mode === 'out'; }, 40000);
    await p.waitForTimeout(1900); await shot('2-out-clue');
    await p.waitForTimeout(3000); await shot('3-out-gone');
    await tap('desk');
    const again = await until((s) => s.mode === 'play', 2000);
    await p.evaluate(() => { const L = (window.__log = { gaps: [], peak: 0 }); const { audio } = window.__p.sound; const an = audio.context.createAnalyser(); an.fftSize = 2048; audio.bus('sfx').connect(an); audio.bus('music').connect(an); const buf = new Float32Array(2048); let last = 0; const loop = (t) => { if (last) L.gaps.push(t - last); last = t; an.getFloatTimeDomainData(buf); for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    let s, wronged = false, tries = 1;
    const t0 = Date.now();
    while (Date.now() - t0 < 150000 && !errs.length) {
      s = await read();
      if (s.mode === 'out') { tries++; await p.waitForTimeout(900); await tap('desk'); await p.waitForTimeout(200); continue; }
      if (s.mode !== 'play') break;
      if (s.view === null) {
        const hot = s.rooms.map((r, i) => [r, i]).filter(([r]) => !r[2] && (r[1] === 'suspicious' || r[1] === 'escape')).sort((a, b) => (b[0][1] === 'escape') - (a[0][1] === 'escape'));
        if (hot.length) { if (hot[0][0][3] > 0.4) { await shot(`4-hot-${hot[0][0][0]}`); await tap('mon', hot[0][1]); } }
        else if (!wronged && s.time > 15) { wronged = true; await tap('mon', s.rooms.findIndex((r) => r[0] === 'innocent')); await p.waitForTimeout(500); await shot('5-innocent'); await tap('big'); await p.waitForTimeout(700); await shot('6-wrong'); await until((q) => q.view === null, 3000); await shot('7-dark'); }
      } else if (s.lock <= 0 && s.zoom <= 0) {
        const r = s.rooms[s.view];
        if (r[1] === 'escape') { await p.waitForTimeout(out ? 250 : 60); await shot(`8-escape-${r[0]}`); await tap('big'); const n = await until((q) => q.u > 0.03, 900); if (n) await shot('9-kick'); await p.waitForTimeout(180); await shot('9-kick2'); }
        else if (r[1] === 'suspicious') await shot(`8-near-${r[0]}`);
        else await tap('desk');
      }
      await p.waitForTimeout(90);
    }
    await p.waitForTimeout(1500); await shot('A-clear');
    const m = await p.evaluate(() => { const q = window.__log.gaps.sort((a, b) => a - b); return { peak: +window.__log.peak.toFixed(2), p95: +q[(q.length * 0.95) | 0].toFixed(1), max: +q[q.length - 1].toFixed(1), over50: q.filter((x) => x > 50).length, frames: q.length, buzz: window.__buzz, saved: localStorage.getItem('nightShift.save') }; });
    info = { lost: !!lost, again: !!again, mode: s.mode, tries, time: +s.time.toFixed(1), kicks: s.kicks, wrong: s.wrong, ...m };
    pass = lost && again && s.mode === 'clear' && !errs.length;
  }
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await browser.close(); srv.close();
  process.exit(pass ? 0 : 1);
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });

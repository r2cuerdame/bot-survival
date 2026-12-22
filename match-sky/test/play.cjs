const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W, H, out = '', url = '', mode = 'full', seed = '7'] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => {
    window.__matchSkyProbe = (x) => { window.__p = x; };
    window.__buzz = 0;
    Navigator.prototype.vibrate = () => { window.__buzz++; return true; };
  });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/match-sky/`) + `?seed=${seed}`);
  await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
  const cdp = await c.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}x${H}.png`) });
  await p.waitForTimeout(mode === 'shots' ? 4000 : 800);
  await shot('1-title');
  await touch('touchStart', W / 2, H / 2); await touch('touchEnd');
  await p.evaluate(() => {
    const L = (window.__log = { gaps: [], peak: 0 });
    const { audio } = window.__p;
    const an = audio.context.createAnalyser(); an.fftSize = 2048;
    audio.bus('sfx').connect(an); audio.bus('music').connect(an);
    const buf = new Float32Array(2048);
    let last = 0;
    const loop = (t) => { if (last) L.gaps.push(t - last); last = t; an.getFloatTimeDomainData(buf); for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v)); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await p.waitForTimeout(1500);
  await shot('2-hint');
  const t0 = Date.now(), took = new Set();
  let drags = 0, state;
  const read = () => p.evaluate(() => {
    const { match, stage, plan, mode } = window.__p;
    const box = document.getElementById('stage').getBoundingClientRect(), k = stage.S.scale;
    const q = mode === 'play' && plan(match, 0, { reach: 5, guard: 0.7 }, Math.random);
    let pts = null;
    if (q) {
      const at = match.find(0, q.id); let c = at.c, r = at.r;
      pts = [[c, r], ...q.path.map(([a, b]) => { c += a; r += b; const col = match.sides[0][c]; if (r > col.length) r = col.length; return [c, r]; })]
        .map(([cc, rr]) => stage.home(0, cc, rr)).map((o) => [box.left + o.x * k, box.top + o.y * k]);
    }
    return { mode, t: match.t, n: [match.count(0), match.count(1)], spill: match.spill, balls: match.balls.map((x) => [x.items.length, x.w[0], x.w[1]]), lit: match.groups.filter((x) => !x.side).length, big: Math.max(0, ...match.groups.map((x) => x.items.length)), raise: match.raise, total: match.total(), over: match.over, launches: match.stats.launches, pts };
  });
  while (Date.now() - t0 < (mode === 'shots' ? 32000 : 95000) && !errs.length) {
    state = await read();
    if (state.mode !== 'play') break;
    if (state.pts) {
      const [[x, y], ...rest] = state.pts;
      await touch('touchStart', x, y);
      for (const [a, b2] of rest) { await touch('touchMove', a, b2); await p.waitForTimeout(45); }
      await touch('touchEnd'); drags++;
    }
    if (out) {
      const s = await read();
      const want = s.lit && !took.has('3-lit') ? '3-lit' : s.balls.some((x) => x[1] && x[2]) && !took.has('4-clash') ? '4-clash' : s.spill[0] && !took.has('5-brim') ? '5-brim' : s.raise === 2 && !took.has('6-close') ? '6-close' : s.balls.length > 1 && !took.has('7-two') ? '7-two' : '';
      if (want) { took.add(want); await shot(want); }
    }
    await p.waitForTimeout(mode === 'slow' ? 2600 : 900);
  }
  if (mode === 'shots') { console.log('SHOTS', `${W}x${H}`, 'errors', errs.length, errs.join(' | ')); await b.close(); srv.close(); return; }
  await p.waitForTimeout(1300);
  await shot('8-result');
  const r = await p.evaluate(() => { const g = window.__log.gaps.sort((a, b) => a - b); return { peak: +window.__log.peak.toFixed(2), p95: +g[(g.length * 0.95) | 0].toFixed(1), max: +g[g.length - 1].toFixed(1), over50: g.filter((x) => x > 50).length, frames: g.length, buzz: window.__buzz, saved: localStorage.getItem('matchSky.save') }; });
  await touch('touchStart', W / 2, H / 2); await touch('touchEnd');
  await p.waitForTimeout(400);
  const again = await p.evaluate(() => window.__p.mode);
  const pass = state && state.over && state.total === 51 && !errs.length && again === 'play';
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, JSON.stringify({ t: +state.t.toFixed(1), over: state.over, launches: state.launches, total: state.total, drags, again, ...r }), 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  process.exit(pass ? 0 : 1);
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });

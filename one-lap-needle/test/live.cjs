const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [size = '390x844', url = ''] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const bad = [];
  try {
    const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
    p.on('pageerror', (e) => bad.push(e.message));
    p.on('console', (m) => m.type() === 'error' && bad.push(m.text()));
    p.on('response', (r) => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()));
    await p.addInitScript(() => { window.__oneLapNeedleProbe = (x) => { window.__p = x; }; });
    await p.goto(url || `http://127.0.0.1:${srv.address().port}/one-lap-needle/`);
    await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
    await p.evaluate(() => {
      const { stage, audio } = window.__p;
      const L = (window.__log = { hits: [], jumps: [], gaps: [], slow: [], cost: [], peak: 0, frames: 0 });
      const run = stage.render;
      const was = new Map();
      let last = null, at = 0, an = null;
      const buf = new Float32Array(2048);
      stage.render = (s) => {
        const w0 = performance.now();
        run(s);
        L.cost.push(performance.now() - w0);
        L.frames++;
        if (at) L.gaps.push(w0 - at);
        if (at && w0 - at > 34) L.slow.push(`${Math.round(w0 - at)}ms@${s.c.toFixed(1)}${s.view}`);
        if (last !== null) L.jumps.push([(s.c - last) * 277.7778 - (w0 - at), s.view]);
        last = s.c;
        at = w0;
        for (const n of stage.v.seen) {
          const k = n.k + 64 * Math.floor(Math.max(0, s.c) / 64);
          const x = n.x - stage.v.L.x;
          const o = was.get(k);
          if (o && o.x > 0 && x <= 0 && o.view === s.view) {
            const c = o.c + ((s.c - o.c) * o.x) / (o.x - x);
            L.hits.push([((((c % 64) + 64) % 64) - (n.k % 64) - 0.414) * 277.7778, s.view]);
          }
          was.set(k, { x, c: s.c, view: s.view });
        }
        if (audio.context && audio.bus('music')) {
          if (!an) { an = audio.context.createAnalyser(); an.fftSize = 2048; audio.bus('music').connect(an); }
          an.getFloatTimeDomainData(buf);
          for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v));
        }
      };
    });
    const tap = (sel) => p.tap(sel);
    await p.waitForTimeout(3500);
    const quiet = await p.evaluate(() => window.__log.peak);
    await tap('#sound');
    for (const v of ['a', 'c', 'b', 'a', 'b', 'c', 'a', 'c', 'b']) {
      await p.waitForTimeout(1700);
      await tap(`[data-view=${v}]`);
      const now = await p.evaluate(() => window.__p.view.view);
      if (now !== v) bad.push('view ' + v);
    }
    await p.waitForTimeout(3000);
    const loud = await p.evaluate(() => window.__log.peak);
    await tap('#sound');
    await p.waitForTimeout(700);
    const after = await p.evaluate(async () => { window.__log.peak = 0; await new Promise((r) => setTimeout(r, 900)); return window.__log.peak; });
    const r = await p.evaluate(() => window.__log);
    const by = {};
    for (const [e, v] of r.hits) (by[v] ||= []).push(Math.abs(e));
    const top = (a) => Math.max(...a);
    const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)];
    for (const [v, a] of Object.entries(by)) console.log(size, v, a.length, 'contacts, worst', top(a).toFixed(3), 'ms');
    console.log(size, 'clock jump worst', top(r.jumps.map((x) => Math.abs(x[0]))).toFixed(1), 'ms | frame gap p50', pct(r.gaps, 0.5).toFixed(1), 'p99', pct(r.gaps, 0.99).toFixed(1), 'max', top(r.gaps).toFixed(0), '| draw p50', pct(r.cost, 0.5).toFixed(1), 'p99', pct(r.cost, 0.99).toFixed(1), 'ms');
    console.log(size, 'gaps over 34 ms:', r.slow.join(' ') || 'none');
    console.log(size, 'music peak before', quiet.toFixed(2), 'on', loud.toFixed(2), 'off', after.toFixed(2));
    if (Object.keys(by).length < 3 || top(Object.values(by).flat()) > 1) bad.push('contact');
    if (quiet > 0.001 || loud < 0.05 || after > 0.01) bad.push('sound');
  } finally {
    await b.close();
    srv.close();
  }
  console.log(bad.length ? 'LIVE_FAIL ' + bad.join(' | ') : 'LIVE_PASS');
})();

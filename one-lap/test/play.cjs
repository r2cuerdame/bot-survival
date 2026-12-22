const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W, H, mode = 'exact', out = '', url = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const shift = mode === 'late' ? 0.1 : mode === 'early' ? -0.1 : 0;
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
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__oneLapProbe = (x) => { window.__p = x; }; });
  await p.goto(url || `http://127.0.0.1:${srv.address().port}/one-lap/`);
  await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}x${H}.png`) });
  await p.waitForTimeout(2600);
  await shot('1-title');
  await p.evaluate((shift) => {
    const { game, heard, audio } = window.__p;
    const L = (window.__log = { gaps: [], sets: [], falls: [], back: [], peak: 0, taps: 0, jitter: [] });
    const an = audio.context.createAnalyser(); an.fftSize = 2048;
    audio.bus('music').context === audio.context && audio.bus('music').connect(an);
    const buf = new Float32Array(2048);
    let last = 0, done = new Set(), set = -1, phase = '', deadT = 0;
    const loop = (now) => {
      if (last) L.gaps.push([now - last, game.state.phase, game.state.set]);
      last = now;
      an.getFloatTimeDomainData(buf);
      for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v));
      const s = game.state;
      if (s.set !== set) { set = s.set; done = new Set(); }
      if (s.phase !== phase) {
        if (s.phase === 'drop') L.sets.push(s.set);
        if (s.phase === 'dead') { L.falls.push(s.set); deadT = now; }
        if (phase === 'dead' && s.phase === 'run') { L.back.push(Math.round(now - deadT)); done = new Set(); }
        phase = s.phase;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const pump = () => {
      const s = game.state;
      if (s.phase === 'run') {
        const t = heard(), k = Math.round(game.phaseAt(t));
        for (const q of [k, k + 1]) {
          if (q < 0 || done.has(q)) continue;
          const bar = Math.floor(q / 8), slot = q % 8, duty = game.duties(bar).includes(slot);
          if (!duty && !(bar >= s.offerBar && s.offers[0] === slot)) continue;
          const due = game.slotTime(q) + (duty ? shift : 0);
          if (t >= due) {
            done.add(q); L.taps++; L.jitter.push(Math.round((t - due) * 1000));
            document.getElementById('stage').dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 300, bubbles: true, cancelable: true }));
          }
        }
      }
    };
    const ch = new MessageChannel(); let n = 0;
    ch.port1.onmessage = () => { pump(); setTimeout(() => ch.port2.postMessage(n++), 2); };
    ch.port2.postMessage(0);
  }, shift);
  const st = () => p.evaluate(() => ({ phase: window.__p.game.state.phase, set: window.__p.game.state.set, grown: window.__p.game.state.grown, mode: window.__p.mode() }));
  if (mode === 'key') await p.keyboard.press('Space'); else await p.touchscreen.tap(W / 2, H * 0.6);
  const t0 = Date.now(), took = new Set();
  const cap = mode === 'exact' || mode === 'key' ? 75000 : 14000;
  while (Date.now() - t0 < cap && !errs.length) {
    const s = await st();
    const key = `${s.set}-${s.phase}-${s.grown}`;
    const want = { '0-run-0': '2-first-flower', '0-run-3': '3-build', '1-drop-4': '4-drop', '3-run-3': '5-last-set', '0-dead-1': '7-fall', '0-dead-2': '7-fall' }[key];
    if (want && out && !took.has(want)) { took.add(want); await p.waitForTimeout(s.phase === 'run' ? 900 : 180); await shot(want); }
    if (s.mode === 'result') { await p.waitForTimeout(1600); await shot('6-result'); break; }
    await p.waitForTimeout(60);
  }
  const r = await p.evaluate(() => {
    const L = window.__log, g = L.gaps.map((x) => x[0]).sort((a, b) => a - b), w = L.gaps.filter((x) => x[0] > 50);
    return { sets: L.sets, falls: L.falls.length, back: L.back, taps: L.taps, late: Math.max(...L.jitter, 0), musicPeak: +L.peak.toFixed(2), p95: +g[(g.length * 0.95) | 0].toFixed(1), over50: w.map((x) => `${Math.round(x[0])}ms ${x[1]} ${x[2]}`), stats: window.__p.game.state.stats, mode: window.__p.mode(), latency: +window.__p.audio.latency().toFixed(3) };
  });
  let again = null;
  if (r.mode === 'result') { await p.touchscreen.tap(W / 2, H * 0.6); await p.waitForTimeout(400); again = (await st()).mode; }
  console.log(`${W}x${H} ${mode}`, JSON.stringify(r), 'replay', again, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });

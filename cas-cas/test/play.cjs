const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', mode = 'exact', out = '', url = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '..'), touch = process.env.TOUCH === '1', kit = process.env.WEBKIT === '1';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const shift = { exact: 0, late: 0.09, early: -0.09, idle: 0, wild: 0 }[mode];
const shots = (process.env.SHOTS || '').split(',').filter(Boolean).map(Number);
let browser;
setTimeout(async () => { console.log('PLAY_FAIL time limit'); await browser?.close().catch(() => {}); process.exit(4); }, 85000).unref();
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = kit ? await PW.webkit.launch() : await PW.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  if (kit) await p.addInitScript(() => {
    const part = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, gain: { value: 1, setTargetAtTime() {} }, pan: { value: 0 } });
    window.AudioContext ??= class { constructor() { this.t = performance.now(); this.sampleRate = 44100; this.state = 'running'; } get currentTime() { return (performance.now() - this.t) / 1000; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } createGain() { return part(); } createStereoPanner() { return part(); } createBufferSource() { return part(); } createBuffer() { return { copyToChannel() {} }; } createWaveShaper() { return part(); } };
  });
  await p.goto(url || `http://127.0.0.1:${srv.address().port}/`);
  await p.waitForFunction(() => window.__cas && document.fonts.status === 'loaded');
  await p.waitForTimeout(400);
  const geo = await p.evaluate(() => __cas.view.geo), shot = async (n) => out && p.screenshot({ path: `${out}/${W}x${H}-${mode}-${n}.png` });
  await shot('title');
  const before = await p.evaluate(() => __cas.deck.ctx?.state ?? 'none');
  if (kit) { await p.touchscreen.tap(geo.cx, geo.buttonY); await p.waitForTimeout(5400); console.log(JSON.stringify({ W, H, kit, note: 'audio stubbed', scene: await p.evaluate(() => __cas.scene), errs })); await shot('kit'); await browser.close(); process.exit(errs.length ? 1 : 0); }
  const cdp = await c.newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: geo.cx, y: geo.buttonY, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.send('Runtime.evaluate', { expression: '0', userGesture: false });
  await p.waitForFunction(() => __cas.scene === 'play', null, { timeout: 8000 });
  await p.evaluate(({ shift, mode, touch }) => {
    const cv = document.getElementById('stage'), g = __cas.view.geo, acts = [];
    window.__fr = []; window.__real = [];
    let l = 0;
    const f = (t) => { if (l) __fr.push(t - l); l = t; if (__cas.scene === 'play') requestAnimationFrame(f); };
    requestAnimationFrame(f);
    cv.addEventListener('pointerdown', (e) => __real.push(e.isTrusted));
    if (mode === 'idle' || touch) return;
    if (mode === 'wild') for (let t = 0.3; t < 42; t += 0.11) { const h = Math.random() < 0.5 ? 'L' : 'R'; acts.push([t, 'pointerdown', h, Math.floor(t * 100)], [t + 0.03 + Math.random() * 0.5, 'pointerup', h, Math.floor(t * 100)]); }
    else __cas.judge.list.forEach((n, i) => acts.push([n.t + shift, 'pointerdown', n.hand, 100 + i], [(n.len ? n.end : n.t + 0.09) + shift, 'pointerup', n.hand, 100 + i]));
    acts.sort((a, b) => a[0] - b[0]);
    const ch = new MessageChannel();
    let i = 0;
    ch.port1.onmessage = () => {
      const t = __cas.songTime();
      while (i < acts.length && acts[i][0] <= t) { const [, k, h, id] = acts[i++]; cv.dispatchEvent(new PointerEvent(k, { bubbles: true, cancelable: true, pointerId: id, clientX: g.cx + (h === 'L' ? -1 : 1) * g.mid, clientY: g.padY })); }
      if (i < acts.length && __cas.scene === 'play') ch.port2.postMessage(0);
    };
    ch.port2.postMessage(0);
  }, { shift, mode, touch });
  if (touch) {
    const notes = await p.evaluate(() => __cas.judge.list.map((n) => [n.t, n.len ? n.end : n.t + 0.09, n.hand]));
    const t0 = await p.evaluate(() => __cas.songTime()), w0 = performance.now(), on = new Map();
    const acts = notes.flatMap(([a, b, h]) => [[a, 'touchStart', h], [b, 'touchEnd', h]]).sort((a, b) => a[0] - b[0]);
    const pt = (h) => ({ x: geo.cx + (h === 'L' ? -1 : 1) * geo.mid, y: geo.padY, id: h === 'L' ? 1 : 2 });
    for (const [t, k, h] of acts) {
      const wait = (t - t0) * 1000 - (performance.now() - w0) - 6;
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      if (k === 'touchStart') on.set(h, pt(h)); else on.delete(h);
      cdp.send('Input.dispatchTouchEvent', { type: k, touchPoints: k === 'touchStart' ? [...on.values()] : [pt(h)] });
    }
  }
  for (const b of shots) { await p.waitForFunction((b) => __cas.songTime() / 0.6 >= b || __cas.scene !== 'play', b); await shot(`b${b}`); }
  await p.waitForFunction(() => __cas.scene === 'end', null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await shot('end');
  geo.buttonY = await p.evaluate(() => __cas.view.geo.buttonY);
  const r = await p.evaluate(() => { const f = [...__fr].slice(3).sort((a, b) => a - b), d = __cas.judge.log.map((e) => e.d).filter((x) => x !== null).map((x) => Math.round(x * 1000)).sort((a, b) => a - b); return { result: __cas.result, stray: __cas.judge.stray, trusted: __real.filter(Boolean).length, off: [d[0], d[d.length >> 1], d.at(-1)], p50: +f[f.length >> 1].toFixed(1), p99: +f[(f.length * 0.99) | 0].toFixed(1), max: +f.at(-1).toFixed(1), latency: __cas.deck.latency() }; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: geo.cx, y: geo.buttonY, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(700);
  const again = await p.evaluate(() => [__cas.scene, __cas.judge.log.length]);
  const q = r.result, ok = !errs.length && before === 'none' && again[0] === 'play' && again[1] === 0 && q.fans === { exact: 10, late: 10, early: 10, idle: 0, wild: 0 }[mode] && { exact: q.good + q.okay === q.total && (touch || q.good === q.total), late: q.okay === q.total, early: q.okay === q.total, idle: q.miss === q.total, wild: q.open === 0 && q.stray > 40 && q.title === '손이 너무 바쁘다' }[mode];
  console.log(JSON.stringify({ W, H, mode, touch, ...r, again, errs: errs.slice(0, 5) }));
  console.log(ok ? 'PLAY_PASS' : 'PLAY_FAIL');
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 4000))]);
  process.exit(ok ? 0 : 1);
})().catch(async (e) => { console.log('PLAY_FAIL', e.message.slice(0, 600)); await browser?.close().catch(() => {}); process.exit(1); });

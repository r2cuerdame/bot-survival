const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', url = '', out = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '..'), kit = process.env.WEBKIT === '1', film = process.env.FILM === '1', part = process.env.PART || 'all';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
const marks = [];
setTimeout(async () => { console.log('PLAY_FAIL time limit', JSON.stringify(marks)); await browser?.close().catch(() => {}); process.exit(4); }, +(process.env.LIMIT || 100) * 1000).unref();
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
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/`) + '?seed=' + (process.env.SEED || 21));
  await p.waitForFunction(() => window.__sk && document.fonts.status === 'loaded');
  await nap(1500);
  const shot = (n) => out && p.screenshot({ path: `${out}/${kit ? 'kit-' : ''}${W}-${n}.png` });
  await shot('title');
  if (kit) {
    await p.touchscreen.tap(W / 2, H * 0.8);
    await nap(1500);
    for (const u of [64, 160]) await p.touchscreen.tap(...await p.evaluate((u) => [__sk.view.toX(u), __sk.view.g.y], u));
    await nap(500);
    await shot('play');
    const s = await p.evaluate(() => [__sk.scene, __sk.game.sent]);
    console.log(JSON.stringify({ W, H, kit, s, errs }), errs.length || s[0] !== 'play' ? 'PLAY_FAIL' : 'PLAY_PASS');
    await browser.close();
    process.exit(errs.length || s[0] !== 'play' ? 1 : 0);
  }
  await p.evaluate((film) => {
    if (film) {
      const parts = window.__film = [], rec = window.__rec = new MediaRecorder(document.getElementById('stage').captureStream(60), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 9e6 });
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.start();
    }
    window.__t0 = performance.now(); window.__fr = []; window.__slow = []; window.__trust = [];
    let l = 0;
    const f = (t) => { if (l) { __fr.push(t - l); if (t - l > 25) __slow.push([Math.round(t - __t0), Math.round(t - l)]); } l = t; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    addEventListener('pointerdown', (e) => __trust.push(e.isTrusted), true);
  }, film);
  const cdp = await c.newCDPSession(p);
  const tap = async (xs, y = H * 0.7) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: xs.map((x, id) => ({ x, y, id })) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const look = () => p.evaluate(() => { const { game: g, scene } = __sk; return { scene, state: g.state, launched: g.launched, hearts: g.hearts, sent: g.sent, time: +g.time.toFixed(1), at: +((performance.now() - __t0) / 1000).toFixed(1) }; });
  const aim = () => p.evaluate(() => {
    const { game: g, scene, view } = __sk, R = __rule;
    if (scene !== 'play' || g.meets.length) return null;
    const c = g.crows.filter((b) => b.sat && b.age > R.land + 0.3).sort((a, b) => b.eat - a.eat)[0];
    if (!c) return null;
    let best = null;
    for (let d = 28; d < 150; d += 5) {
      const mid = c.x + c.dir * R.walk * d / R.speed, a = mid - d, b = mid + d;
      if (a < 6 || b > R.wire - 6) continue;
      let cost = d * 0.02;
      for (const o of g.birds) if (Math.min(Math.abs(o.x - a), Math.abs(o.x - b)) < 26) cost += 50;
      for (const q of g.pulses) for (const x of [a, b]) if ((x - q.x) * q.dir > 0) for (const o of g.birds) if (o.kind === 'tit' && Math.abs(o.x - (x + q.x) / 2) < 22) cost += 50;
      if (!best || cost < best.cost) best = { cost, xs: [view.toX(a), view.toX(b)] };
    }
    return best && (best.cost < 40 || c.eat > 0.6) ? best.xs : null;
  });
  await nap(film ? 2200 : 100);
  await tap([W / 2]);
  let g;
  const solve = async (stop) => {
    while ((g = await look()).scene === 'play' && !stop(g)) {
      const xs = await aim();
      if (xs) { await tap(xs); await nap(260); }
      await nap(30);
    }
  };
  await nap(film ? 700 : 50);
  let n = 0;
  if (part !== 'clear') await solve((q) => q.launched >= 4);
  if (part !== 'clear') while ((g = await look()).scene === 'play') { await tap([W * (0.12 + 0.76 * ((n++ * 0.381) % 1))]); await nap(110); }
  marks.push(['fail', g?.at]);
  const fail = part === 'clear' ? { state: 'over' } : g;
  if (process.env.LOG) console.log('fail', JSON.stringify(g));
  const t0 = Date.now() + (part === 'clear' ? 0 : film ? 1400 : 1300);
  if (part === 'mash') {
    const from = Date.now();
    while ((await look()).scene === 'over') { await tap([W / 2]); await nap(210); }
    const held = Date.now() - from;
    console.log(JSON.stringify({ W, H, part, held, errs }), held > 1100 && held < 1800 && !errs.length ? 'PLAY_PASS' : 'PLAY_FAIL');
    await Promise.race([browser.close(), nap(4000)]);
    process.exit(held > 1100 && held < 1800 && !errs.length ? 0 : 1);
  }
  if (part !== 'clear') { await nap(film ? 1400 : 1300); await shot('over'); await tap([W / 2]); }
  while ((g = await look()).scene !== 'play') await nap(5);
  const restart = Date.now() - t0, reset = part === 'clear' || (g.launched === 0 && g.hearts === 3 && g.time < 0.5);
  marks.push(['again', g.at]);
  const tries = [];
  for (let k = 0; k < (part === 'fail' ? 0 : 3); k++) {
    let done = false;
    await solve((q) => { if (out && !done && q.sent >= 14) { done = true; return true; } return false; });
    if ((await look()).scene === 'play') { const xs = await aim(); if (xs) await tap(xs); await nap(180); await shot('play'); await solve(() => false); }
    if (process.env.LOG) console.log('try', JSON.stringify(g));
    tries.push([g.state, g.launched, g.hearts, g.time]);
    marks.push([g.state, g.at]);
    await nap(film ? 1500 : 1300);
    if (g.state === 'clear') break;
    await tap([W / 2]);
    await nap(80);
  }
  if (part !== 'fail') await shot('clear');
  if (film) {
    const b64 = await p.evaluate(async () => {
      await new Promise((r) => { __rec.onstop = r; __rec.stop(); });
      const u = new Uint8Array(await new Blob(__film).arrayBuffer());
      let s = '';
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    });
    fs.writeFileSync(`${out}/film.webm`, Buffer.from(b64, 'base64'));
  }
  if (part !== 'fail') await tap([W / 2]);
  await nap(200);
  const more = await look();
  const r = await p.evaluate(() => { const f = __fr.slice(3).sort((a, b) => a - b); return { p50: +f[f.length >> 1].toFixed(1), p99: +f[(f.length * 0.99) | 0].toFixed(1), max: +f.at(-1).toFixed(1), slow: __slow.slice(0, 8), touches: __trust.length, trusted: __trust.every(Boolean), audio: __sk.sound.ctx?.state }; });
  const ok = !errs.length && fail.state === 'over' && restart < 1000 && reset && (part === 'fail' || tries.at(-1)[0] === 'clear') && more.scene === 'play' && r.trusted;
  console.log(JSON.stringify({ W, H, part, fail, restart, reset, tries, again: more.scene, ...r, marks, errs: errs.slice(0, 5) }));
  console.log(ok ? 'PLAY_PASS' : 'PLAY_FAIL');
  await Promise.race([browser.close(), nap(4000)]);
  process.exit(ok ? 0 : 1);
})().catch(async (e) => { console.log('PLAY_FAIL', e.message.slice(0, 600)); await browser?.close().catch(() => {}); process.exit(1); });

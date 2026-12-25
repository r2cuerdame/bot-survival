const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', url = '', out = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '..'), kit = process.env.WEBKIT === '1', film = process.env.FILM === '1', part = process.env.PART || 'all';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
const marks = [];
setTimeout(async () => { console.log('PLAY_FAIL time limit', JSON.stringify(marks)); await browser?.close().catch(() => {}); process.exit(4); }, +(process.env.LIMIT || 240) * 1000).unref();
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
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/`) + '?seed=' + (process.env.SEED || 7));
  await p.waitForFunction(() => window.__sk && document.fonts.status === 'loaded');
  await nap(1500);
  const shot = (n) => out && p.screenshot({ path: `${out}/${kit ? 'kit-' : ''}${W}-${n}.png` });
  await shot('title');
  if (kit) {
    await p.touchscreen.tap(W / 2, H * 0.8);
    await nap(1500);
    await shot('play');
    const v = await p.evaluate(() => [__sk.scene, __sk.game.state]);
    const good = !errs.length && v[0] === 'play' && v[1] === 'play';
    console.log(JSON.stringify({ W, H, kit, v, errs }), good ? 'PLAY_PASS' : 'PLAY_FAIL');
    await browser.close();
    process.exit(good ? 0 : 1);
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
  const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: W * 0.7, y, id: 0 }] });
  const tap = async () => { await send('touchStart', H * 0.6); await send('touchEnd'); };
  const swipe = async (long = 110, steps = 5, wait = 12) => {
    const top = H * 0.55;
    await send('touchStart', top);
    for (let i = 1; i <= steps; i++) { await send('touchMove', top + long * i / steps); await nap(wait); }
    await send('touchEnd');
  };
  const look = () => p.evaluate(() => { const { game: g, scene } = __sk; return { scene, state: g.state, why: g.why, night: g.night, left: +g.left.toFixed(1), tugs: g.tugs, clean: g.clean, slid: g.cats.map((c) => Math.round(c.slid)), time: +g.time.toFixed(1), at: +((performance.now() - __t0) / 1000).toFixed(1) }; });
  const ripe = () => p.evaluate(() => { const { game: g } = __sk, c = g.cats.filter((q) => !q.free), all = __rule.nights[g.night]?.time; return g.state === 'play' && Math.min(...c.map((q) => g.light(q, 0.09))) > 0.86 - (1 - g.left / all) * 0.22; });
  await nap(film ? 3200 : 100);
  await tap();
  let g;
  if (part === 'hold' || part === 'coat') {
    const ripen = () => p.evaluate(() => { const { game: q } = __sk; q.left = 20; for (const k of q.cats) { k.phase = 0.5; k.beat = 1e9; } return q.cats[0].slid; });
    const pull = async (still, ...how) => {
      const from = await ripen(), top = H * 0.55;
      await send('touchStart', top);
      await nap(still);
      for (let i = 1; i <= how[1]; i++) { await send('touchMove', top + how[0] * i / how[1]); await nap(how[2]); }
      await send('touchEnd');
      await nap(60);
      return p.evaluate((a) => Math.round(__sk.game.cats[0].slid - a), from);
    };
    const fresh = async () => { await p.evaluate(() => { const q = __sk.game; q.pulled = 0; q.cats[0].gone = 0; q.cats[0].slid = 0; q.cats[0].free = false; }); await nap(300); };
    let res, good;
    if (part === 'hold') {
      res = { now: [], held: [], soft: [] };
      for (let i = 0; i < 3; i++) {
        res.now.push(await pull(0, 71, 5, 12)); await fresh();
        res.held.push(await pull(600, 71, 5, 12)); await fresh();
        res.soft.push(await pull(600, 48, 20, 25)); await fresh();
      }
      good = Math.max(...res.now, ...res.held) < 20 && Math.min(...res.soft) > 35;
    } else {
      const coat = () => p.evaluate(() => { const v = document.getElementById('stage'), q = __sk.view.g, at = __sk.view.place(__sk.game.cats[0], 0), d = v.getContext('2d').getImageData((q.ox + at.x * q.s) * q.dpr - 60, (q.oy + (at.y - 30) * q.s) * q.dpr - 40, 120, 80).data, n = {}; for (let i = 0; i < d.length; i += 4) { const k = [d[i], d[i + 1], d[i + 2]].map((x) => x >> 4).join(); n[k] = (n[k] || 0) + 1; } return Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]; });
      const before = await coat();
      for (let i = 0; i < 6 && (await look()).state === 'play'; i++) { await pull(0, 110, 5, 12); if (!i) await shot('note'); await nap(250); }
      const mid = await look();
      await nap(500);
      res = { before, rest: await coat(), state: mid.state, night: mid.night };
      await shot('rest');
      good = mid.state === 'rest' && res.before === res.rest;
    }
    console.log(JSON.stringify({ W, H, part, ...res, errs }), good && !errs.length ? 'PLAY_PASS' : 'PLAY_FAIL');
    await Promise.race([browser.close(), nap(4000)]);
    process.exit(good && !errs.length ? 0 : 1);
  }
  const solve = async (stop) => {
    while ((g = await look()).scene === 'play' && !stop(g)) {
      if (await ripe()) { await swipe(); await nap(320); }
      await nap(15);
    }
  };
  await nap(film ? 500 : 50);
  if (part !== 'clear') await solve((q) => q.tugs >= 2);
  if (part !== 'clear') while ((g = await look()).scene === 'play') { await swipe(90, 8, 30); await nap(film ? 260 : 60); }
  marks.push(['fail', g?.at]);
  const fail = part === 'clear' ? { state: 'over' } : g;
  if (part === 'mash') {
    const from = Date.now();
    while ((await look()).scene === 'over') { await tap(); await nap(120); }
    const held = Date.now() - from, good = held > 1150 && held < 1900 && !errs.length;
    console.log(JSON.stringify({ W, H, part, held, errs }), good ? 'PLAY_PASS' : 'PLAY_FAIL');
    await Promise.race([browser.close(), nap(4000)]);
    process.exit(good ? 0 : 1);
  }
  if (part !== 'clear') { await nap(film ? 1700 : 1300); await shot('over'); }
  const t0 = Date.now();
  if (part !== 'clear') await tap();
  while ((g = await look()).scene !== 'play') await nap(5);
  const restart = Date.now() - t0, reset = part === 'clear' || (g.night === 0 && g.tugs === 0 && g.time < 0.5);
  marks.push(['again', g.at]);
  const tries = [];
  for (let k = 0; k < (part === 'fail' ? 0 : 4); k++) {
    let done = false;
    await solve((q) => { if (out && !done && q.night >= 4 && q.tugs >= 14) { done = true; return true; } return false; });
    if ((await look()).scene === 'play') { await shot('play'); await solve(() => false); }
    tries.push([g.state, g.why, g.night, g.tugs, g.clean, g.time]);
    marks.push([g.state, g.at]);
    await nap(film ? 2200 : 1500);
    if (g.state === 'clear') break;
    await tap();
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
  if (part !== 'fail') await tap();
  await nap(200);
  const more = await look();
  const r = await p.evaluate(() => { const f = __fr.slice(3).sort((a, b) => a - b); return { p50: +f[f.length >> 1].toFixed(1), p99: +f[(f.length * 0.99) | 0].toFixed(1), max: +f.at(-1).toFixed(1), slow: __slow.slice(0, 8), touches: __trust.length, trusted: __trust.every(Boolean), audio: __sk.sound.ctx?.state }; });
  const ok = !errs.length && fail.state === 'over' && restart < 1000 && reset && (part === 'fail' || tries.at(-1)[0] === 'clear') && more.scene === 'play' && r.trusted;
  console.log(JSON.stringify({ W, H, part, fail, restart, reset, tries, again: more.scene, ...r, marks, errs: errs.slice(0, 5) }));
  console.log(ok ? 'PLAY_PASS' : 'PLAY_FAIL');
  await Promise.race([browser.close(), nap(4000)]);
  process.exit(ok ? 0 : 1);
})().catch(async (e) => { console.log('PLAY_FAIL', e.message.slice(0, 600)); await browser?.close().catch(() => {}); process.exit(1); });

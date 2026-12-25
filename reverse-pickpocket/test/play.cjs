const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', url = '', out = ''] = process.argv.slice(2);
const root = path.resolve(__dirname, '..'), kit = process.env.WEBKIT === '1', film = process.env.FILM === '1';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
setTimeout(async () => { console.log('PLAY_FAIL time limit'); await browser?.close().catch(() => {}); process.exit(4); }, 280000).unref();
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
  await p.waitForTimeout(500);
  const shot = (n) => out && p.screenshot({ path: `${out}/${kit ? 'kit-' : ''}${W}-${n}.png` });
  await shot('title');
  if (kit) {
    await p.touchscreen.tap(W / 2, H * 0.8);
    await p.waitForTimeout(700);
    await shot('play');
    const scene = await p.evaluate(() => __sk.scene);
    console.log(JSON.stringify({ W, H, kit, scene, errs }), errs.length || scene !== 'play' ? 'PLAY_FAIL' : 'PLAY_PASS');
    await browser.close();
    process.exit(errs.length ? 1 : 0);
  }
  if (film) await p.evaluate(() => {
    const parts = window.__film = [], rec = window.__rec = new MediaRecorder(document.getElementById('stage').captureStream(60), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 9e6 });
    rec.ondataavailable = (e) => parts.push(e.data);
    window.__t0 = performance.now();
    rec.start();
  });
  await p.evaluate(() => {
    window.__fr = []; window.__trust = [];
    let l = 0;
    const f = (t) => { if (l) __fr.push(t - l); l = t; requestAnimationFrame(f); };
    requestAnimationFrame(f);
    addEventListener('pointerdown', (e) => __trust.push(e.isTrusted), true);
  });
  const cdp = await c.newCDPSession(p);
  const spot = [{ x: W * 0.45, y: H * 0.8, id: 1 }];
  let down = false;
  const touch = async (on) => { if (on === down) return; down = on; await cdp.send('Input.dispatchTouchEvent', { type: on ? 'touchStart' : 'touchEnd', touchPoints: on ? spot : [] }); };
  const look = () => p.evaluate(() => { const { game, scene } = __sk; return { scene, mode: game.mode, hand: game.hand, fill: game.fill, empty: game.empty, index: game.index, state: game.state, time: game.time, close: game.close, at: window.__t0 ? (performance.now() - __t0) / 1000 : 0 }; });
  const marks = [];
  await nap(film ? 900 : 100);
  await touch(true);
  let g, stay = false;
  while ((g = await look()).scene === 'play' || g.scene === 'title') {
    if (g.index >= 2 && g.hand > 0.5 && !g.empty) stay = true;
    const danger = ['lift', 'nose', 'look', 'feint'].includes(g.mode);
    await touch(stay || (!g.empty && !danger));
    await nap(12);
  }
  marks.push(['first', g.state, g.at]);
  const fail = g;
  await touch(false);
  await nap(420);
  await shot('caught');
  const t0 = Date.now();
  await touch(true);
  while ((g = await look()).scene !== 'play') await nap(5);
  const restart = Date.now() - t0, reset = g.index === 0 && g.time < 0.5;
  marks.push(['again', '', g.at]);
  const tries = [];
  let shotFill = false;
  for (let n = 0; n < 5; n++) {
    while ((g = await look()).scene === 'play') {
      const danger = ['lift', 'nose', 'look', 'feint'].includes(g.mode);
      await touch(!g.empty && !danger);
      if (out && !shotFill && g.index === 4 && g.fill > 0.3) { shotFill = true; await shot('play'); }
      await nap(12);
    }
    tries.push([g.state, g.index, +g.time.toFixed(1), g.close]);
    marks.push(['end', g.state, g.at]);
    await touch(false);
    await nap(film ? 1600 : 500);
    if (g.state === 'clear') break;
    await touch(true);
    await nap(60);
  }
  await shot('clear');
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
  await touch(true);
  await nap(200);
  const more = await look();
  await touch(false);
  const r = await p.evaluate(() => { const f = __fr.slice(3).sort((a, b) => a - b); return { p50: +f[f.length >> 1].toFixed(1), p99: +f[(f.length * 0.99) | 0].toFixed(1), max: +f.at(-1).toFixed(1), touches: __trust.length, trusted: __trust.every(Boolean), audio: __sk.sound.ctx?.state }; });
  const ok = !errs.length && fail.state === 'caught' && restart < 1000 && reset && tries.at(-1)[0] === 'clear' && more.scene === 'play' && r.trusted;
  console.log(JSON.stringify({ W, H, fail: [fail.state, fail.index, +fail.time.toFixed(1)], restart, reset, tries, again: more.scene, ...r, marks, errs: errs.slice(0, 5) }));
  console.log(ok ? 'PLAY_PASS' : 'PLAY_FAIL');
  await Promise.race([browser.close(), nap(4000)]);
  process.exit(ok ? 0 : 1);
})().catch(async (e) => { console.log('PLAY_FAIL', e.message.slice(0, 600)); await browser?.close().catch(() => {}); process.exit(1); });

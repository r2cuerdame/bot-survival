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
    await nap(900);
    for (let i = 0; i < 3; i++) { await p.touchscreen.tap(await p.evaluate(() => __sk.view.toX(__sk.game.spot(0.05, 2).x)), H * 0.8); await nap(900); }
    await shot('play');
    const s = await p.evaluate(() => [__sk.scene, __sk.shots, __sk.game.money, __sk.game.hearts]), bad = errs.length || s[0] !== 'play' || s[1] < 3;
    console.log(JSON.stringify({ W, H, kit, s, errs }), bad ? 'PLAY_FAIL' : 'PLAY_PASS');
    await browser.close();
    process.exit(bad ? 1 : 0);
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
  const down = (x, y = H * 0.82) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  const move = (x, y = H * 0.82) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
  const up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const tap = async (x) => { await down(x); await up(); };
  const look = () => p.evaluate(() => { const { game: g, scene, shots } = __sk; return { scene, state: g.state, money: g.money, hearts: g.hearts, shots, sold: g.sold, best: g.best, time: +g.time.toFixed(1), at: +((performance.now() - __t0) / 1000).toFixed(1) }; });
  const HOLD = film ? 650 : 160;
  const shoot = async (want) => {
    const q = await p.evaluate(([ahead, slack]) => { const { game: g, view, scene } = __sk, b = g.spot(ahead, slack); return { n: scene === 'play' && !g.shot && g.wait <= 0 ? b.n : 0, x: view.toX(b.x) }; }, [HOLD / 1000 + 0.02, 3]);
    if (q.n < want) return false;
    const t = Date.now();
    await down(q.x + (film ? 26 : 9));
    await nap(HOLD * 0.4);
    await move(q.x);
    await nap(Math.max(0, HOLD - (Date.now() - t)));
    await up();
    await nap(film ? 750 : 480);
    return true;
  };
  await nap(film ? 2200 : 100);
  await tap(W / 2);
  let g;
  const solve = async (stop) => {
    let from = Date.now();
    while ((g = await look()).scene === 'play' && !stop(g)) {
      const late = Date.now() - from;
      if (await shoot(late > 2600 ? 2 : late > 1400 ? 3 : 4)) from = Date.now();
      await nap(30);
    }
  };
  await nap(film ? 700 : 50);
  let n = 0;
  if (part !== 'clear') await solve((q) => q.sold >= (film ? 2 : 1));
  if (part !== 'clear') while ((g = await look()).scene === 'play') { await tap(W * (0.12 + 0.76 * ((n++ * 0.381) % 1))); await nap(film ? 700 : 220); }
  marks.push(['fail', g?.at]);
  const fail = part === 'clear' ? { state: 'over' } : g;
  if (process.env.LOG) console.log('fail', JSON.stringify(g));
  const t0 = Date.now() + (part === 'clear' ? 0 : film ? 1400 : 1300);
  if (part === 'mash') {
    const from = Date.now();
    while ((await look()).scene === 'over') { await tap(W / 2); await nap(210); }
    const held = Date.now() - from;
    console.log(JSON.stringify({ W, H, part, held, errs }), held > 1100 && held < 1800 && !errs.length ? 'PLAY_PASS' : 'PLAY_FAIL');
    await Promise.race([browser.close(), nap(4000)]);
    process.exit(held > 1100 && held < 1800 && !errs.length ? 0 : 1);
  }
  if (part !== 'clear') { await nap(film ? 1400 : 1300); await shot('over'); await tap(W / 2); }
  while ((g = await look()).scene !== 'play') await nap(5);
  const restart = Date.now() - t0, reset = part === 'clear' || (g.money === 0 && g.hearts === 3 && g.time > 59);
  marks.push(['again', g.at]);
  const tries = [];
  for (let k = 0; k < (part === 'fail' ? 0 : 3); k++) {
    let done = false;
    await solve((q) => { if (out && !done && q.money >= 5500) { done = true; return true; } return false; });
    if ((await look()).scene === 'play') { await down(W * 0.6); await nap(60); await shot('play'); await up(); await nap(500); await solve(() => false); }
    if (process.env.LOG) console.log('try', JSON.stringify(g));
    tries.push([g.state, g.money, g.hearts, g.time, g.sold, g.best]);
    marks.push([g.state, g.at]);
    await nap(film ? 1500 : 1300);
    if (g.state === 'clear') break;
    await tap(W / 2);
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
  if (part !== 'fail') await tap(W / 2);
  await nap(200);
  const more = await look();
  const r = await p.evaluate(() => { const f = __fr.slice(3).sort((a, b) => a - b); return { p50: +f[f.length >> 1].toFixed(1), p99: +f[(f.length * 0.99) | 0].toFixed(1), max: +f.at(-1).toFixed(1), slow: __slow.slice(0, 8), touches: __trust.length, trusted: __trust.every(Boolean), audio: __sk.sound.ctx?.state }; });
  const ok = !errs.length && fail.state === 'over' && restart < 1000 && reset && (part === 'fail' || tries.at(-1)[0] === 'clear') && more.scene === 'play' && r.trusted;
  console.log(JSON.stringify({ W, H, part, fail, restart, reset, tries, again: more.scene, ...r, marks, errs: errs.slice(0, 5) }));
  console.log(ok ? 'PLAY_PASS' : 'PLAY_FAIL');
  await Promise.race([browser.close(), nap(4000)]);
  process.exit(ok ? 0 : 1);
})().catch(async (e) => { console.log('PLAY_FAIL', e.message.slice(0, 600)); await browser?.close().catch(() => {}); process.exit(1); });

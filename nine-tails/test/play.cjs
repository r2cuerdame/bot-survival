const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const PW = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', url = '', out = ''] = process.argv.slice(2), kit = process.env.WEBKIT === '1', film = process.env.FILM === '1', part = process.env.PART || 'clear';
const root = path.resolve(__dirname, '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' }, nap = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
setTimeout(async () => { console.log('PLAY_FAIL time limit'); await browser?.close().catch(() => {}); process.exit(4); }, +(process.env.LIMIT || 110) * 1000).unref();
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = kit ? await PW.webkit.launch() : await PW.chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 300))); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/`) + '?seed=' + (process.env.SEED || 21)); await p.waitForFunction(() => window.__nt && document.fonts.status === 'loaded'); await nap(film ? 2200 : 900);
  const shot = (n) => out && p.screenshot({ path: `${out}/${kit ? 'kit-' : ''}${W}-${n}.png` });
  const done = async (ok, r) => { console.log(JSON.stringify({ W, H, part, kit, ...r, errs: errs.slice(0, 5) }), ok && !errs.length ? 'PLAY_PASS' : 'PLAY_FAIL'); await Promise.race([browser.close(), nap(4000)]); process.exit(ok && !errs.length ? 0 : 1); };
  if (kit) { await shot('title'); await p.touchscreen.tap(W / 2, H * 0.8); await nap(2600); await shot('play'); const s = await p.evaluate(() => [__nt.scene, __nt.game.enemies.length, __nt.game.time]); return done(s[0] === 'play' && s[1] > 2, { s }); }
  await p.evaluate(() => {
    window.__fr = []; window.__slow = []; window.__trust = []; let l = 0; const t0 = performance.now();
    const f = (t) => { if (l) { __fr.push(t - l); if (t - l > 34) __slow.push([Math.round(t - t0), Math.round(t - l), __nt.game.boss ? 'boss ' + __nt.game.boss.mode + ' ' + __nt.game.boss.t.toFixed(1) + ' end ' + __nt.game.boss.end.toFixed(1) : __nt.game.last, document.getElementById('banner').textContent, __nt.view.gl.info.programs.length]); } l = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
    addEventListener('pointerdown', (e) => __trust.push(e.isTrusted), true);
    window.__want = (px, py) => {
      const { game: g, scene } = __nt, w = Math.min(innerWidth, innerHeight * 0.62), D = 7; let best = null, near = 9;
      for (const e of g.lockable()) { if (e.locks >= e.hp || e.z < 3 || e.z > 45) continue; const k = e.z + D, d = Math.hypot(e.x / k - g.u, e.y / k - g.v); if (d < near && Math.abs(e.x / k) < 0.34) { near = d; best = e; } }
      let tu = best ? best.x / (best.z + D) : g.u, tv = best ? best.y / (best.z + D) : g.v;
      const s = g.shots.find((q) => q.z > 0 && q.long - q.t < 0.6 && Math.hypot(q.tx - g.x, q.ty - g.y) < 0.8), b = g.boss && ['warn', 'rush'].includes(g.boss.mode) && g.boss.w < 1.1 && (g.boss.mode === 'rush' || g.boss.w > 0.8), m = g.enemies.find((e) => e.rush && e.t > e.rush + 0.6);
      if (s || b || m) { const x = s ? s.tx : b ? g.boss.tx : m.gx; tu = (g.x + (x > 0 ? -1.6 : 1.6)) / 6.44; }
      const o = g.gates.find((q) => q.z > 0 && q.z < 14 && q.x > 0); if (o && !s) { tu = o.x / 6.44; tv = -0.05; }
      const lim = (v) => Math.max(-46, Math.min(46, v));
      return { scene, boss: !!g.boss, gate: g.gates.length > 0, held: g.held, go: g.locks.length >= g.cap || (g.locks.length > 3 && !best), x: px + lim((tu - g.u) / 0.92 * w * 0.5), y: py - lim((tv - g.v) / 0.92 * w * 0.5), state: g.state, night: g.night };
    };
  });
  const cdp = await c.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const shots = [], marks = {};
  if (film) { cdp.on('Page.screencastFrame', (e) => { fs.writeFileSync(`${out}/f${shots.length}.jpg`, Buffer.from(e.data, 'base64')); shots.push({ t: e.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88 }); await nap(1800); }
  const look = () => p.evaluate(() => { const g = __nt.game; return { scene: __nt.scene, night: g.night, score: g.score, tails: g.tails, gifts: g.gifts.join(), hits: g.hits, nines: g.nines, volleys: g.volleys, time: +g.time.toFixed(1), end: document.getElementById('end').className, text: document.getElementById('endName').textContent }; });
  await touch('touchStart', W / 2, H * 0.7); await touch('touchEnd');
  const report = async (ok, r) => { const f = await p.evaluate(() => { const a = __fr.slice(3).sort((x, y) => x - y); return { frames: a.length, p50: +a[a.length >> 1].toFixed(1), p99: +a[(a.length * 0.99) | 0].toFixed(1), max: +a.at(-1).toFixed(1), slow: __slow.slice(0, 8), trusted: __trust.every(Boolean), touches: __trust.length, calls: __nt.view.gl.info.render.calls, audio: __nt.sound.ctx?.state, level: window.__au && { peak: +__au.peak.toFixed(2), rms: +(__au.sum / __au.n).toFixed(3), clip: __au.clip } }; }); return done(ok && f.trusted, { ...r, ...f }); };
  if (part === 'fail') {
    while ((await look()).scene === 'play') await nap(200);
    const dead = await look(); await nap(300); await touch('touchStart', W / 2, H / 2); await touch('touchEnd'); const early = (await look()).scene;
    await nap(1300); await shot('over'); await touch('touchStart', W / 2, H / 2); await touch('touchEnd'); await nap(60); const again = await look();
    return report(dead.scene === 'over' && early === 'over' && again.scene === 'play' && again.score === 0 && again.tails === 9, { dead, early, again });
  }
  await p.evaluate(() => { const s = __nt.sound; if (!s.ctx) return; const a = s.ctx.createAnalyser(), d = new Float32Array(2048); a.fftSize = 2048; s.out.connect(a); window.__au = { peak: 0, sum: 0, n: 0, clip: 0 }; setInterval(() => { a.getFloatTimeDomainData(d); let q = 0; for (const v of d) { q += v * v; __au.peak = Math.max(__au.peak, Math.abs(v)); if (Math.abs(v) > 1) __au.clip++; } __au.sum += Math.sqrt(q / 2048); __au.n++; }, 46); });
  let x = W / 2, y = H * 0.7, is = false, w, tries = 0;
  const stop = Date.now() + +(process.env.SECS || 95) * 1000;
  while (Date.now() < stop) {
    w = await p.evaluate(([a, b]) => __want(a, b), [x, y]);
    if (w.scene === 'clear') break;
    if (film && w.boss && !marks.boss) marks.boss = shots.at(-1).t - shots[0].t;
    if (film && w.gate && !marks.gate) marks.gate = shots.at(-1).t - shots[0].t;
    if (w.scene === 'over') { if (++tries > 1) break; is = false; await nap(1500); await touch('touchStart', W / 2, H / 2); await touch('touchEnd'); continue; }
    if (!is) { x = W / 2; y = H * 0.7; await touch('touchStart', x, y); is = true; } else if (w.go) { await touch('touchEnd'); is = false; await nap(90); } else { x = w.x; y = w.y; await touch('touchMove', x, y); }
    await nap(12);
  }
  const won = await look(); await nap(1300); await shot('clear');
  if (film) { await cdp.send('Page.stopScreencast'); fs.writeFileSync(`${out}/film.txt`, shots.map((f, i) => `file 'f${i}.jpg'\nduration ${Math.max(0.001, (shots[i + 1]?.t ?? f.t + 0.03) - f.t).toFixed(4)}`).join('\n')); marks.end = shots.at(-1).t - shots[0].t; fs.writeFileSync(`${out}/marks.json`, JSON.stringify(marks)); }
  if (is) await touch('touchEnd'); await touch('touchStart', W / 2, H / 2); await nap(80); const next = await look(); await touch('touchEnd');
  return report(won.scene === 'clear' && won.gifts && next.scene === 'play' && next.night === 2 && next.score >= won.score, { won, next, tries });
})().catch(async (e) => { console.log('PLAY_FAIL', e.message.slice(0, 500)); await browser?.close().catch(() => {}); process.exit(1); });

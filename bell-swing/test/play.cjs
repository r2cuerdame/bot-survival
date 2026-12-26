const fs = require('node:fs'), PW = require(process.env.PLAYWRIGHT || 'playwright'), { serve, open } = require('./serve.cjs');
const [w = '390', h = '844', live = '', out = ''] = process.argv.slice(2), film = process.env.FILM === '1', act = process.env.ACT || '0', limit = +(process.env.LIMIT || 150), hp = +(process.env.HP || 0), nap = (m) => new Promise((r) => setTimeout(r, m));
setTimeout(() => { console.log('PLAY_FAIL time'); process.exit(4); }, (limit + 40) * 1000).unref();
(async () => {
  const [s, local] = live ? [null, live] : await serve(), { b, c, p, errs } = await open(PW, { w: +w, h: +h, kit: process.env.WEBKIT === '1' });
  await p.goto(local + '?qa=1&act=' + act); await p.waitForFunction(() => window.__bell); await nap(1500);
  const bots = fs.readFileSync(require('node:path').join(__dirname, 'bots.mjs'), 'utf8').match(/const near[\s\S]*?\n};/)[0];
  await p.evaluate((src) => {
    const W = 4.5, TOP = -7.6, BOT = 7.3; window.__mk = new Function('W', 'TOP', 'BOT', src + '; return circle;')(W, TOP, BOT);
    window.__bot = window.__mk({ chase: true, dodge: true, lag: 0.16, speed: 5.5, w: 8.5, throwAt: 0.55, gap: 0.34, keep: 2.2 }); window.__s = {}; window.__fr = []; let l = 0, n0 = performance.now(); window.__slow = [];
    const f = (t) => { if (l) { __fr.push(t - l); if (t - l > 34) __slow.push([((t - n0) / 1000).toFixed(1), Math.round(t - l), __bell.g.count, __bell.mode, __bell.g.state]); } l = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
    let was = 0, st = '';
    window.__plan = (now) => { const B = __bell, g = B.g; const dt = Math.min(0.05, (now - was) / 1000) || 0.016; was = now; if (B.mode !== 'play') return { mode: B.mode, state: g.state };
      if (g.state === 'pick') { window.__s = {}; const e = document.querySelector('#list button'), r = e.getBoundingClientRect(); return { pick: [r.x + r.width / 2, r.y + r.height / 2] }; }
      let dx = 0, dy = 0, want = g.held; const fake = new Proxy(g, { get: (t, k) => k === 'move' ? (a, b) => { dx += a; dy += b; } : k === 'press' ? () => { want = true; } : k === 'release' ? () => { want = false; } : typeof t[k] === 'function' ? t[k].bind(t) : t[k] });
      if (g.state === 'last' && g.held && g.power > 14) { const a = Math.atan2(g.boss.y - g.bell.y, g.boss.x - g.bell.x) - Math.atan2(g.bell.vy, g.bell.vx); if (Math.cos(a) > 0.85) return { held: g.held, want: false, dx: 0, dy: 0 }; }
      __bot(fake, __s, dt, Math.random); const k = B.view.perPx * 1.3; return { held: g.held, want, dx: dx / k, dy: dy / k * Math.sin(B.view.tilt), mode: B.mode }; };
  }, bots);
  const cdp = process.env.WEBKIT === '1' ? null : await c.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  if (!cdp) { await p.touchscreen.tap(+w / 2, +h * 0.75); await nap(2500); if (out) await p.screenshot({ path: `${out}/kit-${w}.png` }); const r = await p.evaluate(() => [__bell.mode, __bell.g.time]); console.log('webkit', r, JSON.stringify(errs.slice(0, 4)), r[0] === 'play' && r[1] > 0.5 && !errs.length ? 'PLAY_PASS' : 'PLAY_FAIL'); await b.close(); s?.close(); return; }
  const shots = []; if (film) { cdp.on('Page.screencastFrame', (e) => { const i = shots.length; fs.writeFileSync(`${out}/f${String(i).padStart(5, '0')}.jpg`, Buffer.from(e.data, 'base64')); shots.push(e.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 }); await nap(900); }
  let x = +w / 2, y = +h * 0.72, down = false; await touch('touchStart', x, y); await nap(40); await touch('touchEnd'); await nap(60);
  if (hp) await p.evaluate((n) => { __bell.g.hero.hp = n; }, hp);
  const t0 = Date.now(); let last = {};
  while ((Date.now() - t0) / 1000 < limit) {
    const q = await p.evaluate(() => __plan(performance.now())); last = q;
    if (q.mode === 'end' || q.mode === 'dying' || q.mode === 'winning') break;
    if (q.pick) { if (down) { await touch('touchEnd'); down = false; } await nap(700); await touch('touchStart', ...q.pick); await nap(50); await touch('touchEnd'); await nap(120); continue; }
    if (process.env.IDLE && (Date.now() - t0) > 2500) { if (down) { await touch('touchEnd'); down = false; } await nap(100); continue; }
    if (q.want && !down) { x = +w / 2; y = +h * 0.72; await touch('touchStart', x, y); down = true; }
    else if (!q.want && down) { await touch('touchEnd'); down = false; }
    else if (down) { x = Math.max(4, Math.min(+w - 4, x + (q.dx || 0))); y = Math.max(4, Math.min(+h - 4, y + (q.dy || 0))); await touch('touchMove', x, y); }
    await nap(6);
  }
  if (down) await touch('touchEnd');
  const why = last.mode; if (why === 'dying' || why === 'winning') await nap(why === 'winning' ? 9000 : 3600);
  if (film) await cdp.send('Page.stopScreencast');
  if (out && !film) await p.screenshot({ path: `${out}/end-${w}.png` });
  const r = await p.evaluate(() => { const g = __bell.g, a = __fr.slice(5).sort((x, y) => x - y); return { mode: __bell.mode, state: g.state, count: g.count, act: g.act, score: g.score, chain: g.bestChain, taught: g.taught, time: +g.time.toFixed(1), frames: a.length, p50: +a[a.length >> 1].toFixed(1), p99: +a[a.length * 0.99 | 0].toFixed(1), max: +a.at(-1).toFixed(1), slow: __slow.slice(0, 14) }; });
  let again = null; if (r.mode === 'end' && !film) { const q = await p.evaluate(() => { const e = document.querySelector('#retry').getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2]; }); await touch('touchStart', ...q); await nap(50); await touch('touchEnd'); await nap(500); again = await p.evaluate(() => __bell.mode); }
  if (film) fs.writeFileSync(`${out}/times.json`, JSON.stringify(shots));
  console.log(JSON.stringify({ w, act, why, ...r, again, errs: errs.slice(0, 4) }), !errs.length && (why === 'dying' || why === 'winning') && (film || again === 'play') ? 'PLAY_PASS' : 'PLAY_FAIL'); await b.close(); s?.close();
})().catch((e) => { console.log('PLAY_FAIL', e.message); process.exit(1); });

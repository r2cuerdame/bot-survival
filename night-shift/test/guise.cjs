const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', out = '', mode = 'small', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'];
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout'); await browser.close(); process.exit(1); }, 100000);
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  const cdp = await c.newCDPSession(p), at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const b = await p.locator(`#qa span[data-n="${mode === 'live' ? 'raccoon' : 'go'}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(500);
  await p.evaluate(async () => { const m = await import(new URL('js/plan.js', location.href)), d = await import(new URL('js/disguise.js', location.href)); window.__plan = m.PLAN; window.__spot = d.spotAt; });
  const list = await p.evaluate((CAMS) => CAMS.flatMap((id, cam) => cam ? [...window.__plan[id].stops.map(([p]) => p), window.__plan[id].open].filter((p) => p && window.__spot(id, p)).map((p) => [id, cam, p]) : []), CAMS);
  const put = (cam, p0, guise) => p.evaluate(([cam, p0, guise]) => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; s.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, p: 0, route: null, rest: 0, kind: null, move: null, guise: false, flip: null })); Object.assign(s.crew.find((a) => a.who === 'raccoon'), guise === null ? {} : { state: 'cross', at: cam, stage: 0, stops: [{ p: p0, hold: 1e9 }], p: p0, t: 0, route: [cam], leg: 0, last: false, kind: 'real', leaving: false, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, trail: [], guise }); s.lock = 0; s.time = 5; }, [cam, p0, guise]);
  const mon = (i) => p.evaluate((i) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = l.mon[i]; return { x: f.left + r.x * k, y: f.top + r.y * k, width: r.w * k, height: r.h * k }; }, i);
  if (mode === 'live') {
    const look = () => p.evaluate(() => { const { shift: s, impact } = window.__p.state(), a = s.crew.find((x) => x.who === 'raccoon'); return { at: a.at, p: +a.p.toFixed(2), state: a.state, guise: a.guise, crackle: a.at > 0 ? s.cams[a.at].crackle : 0, view: s.view, zoom: s.zoomLeft, lock: s.lock, want: s.want, u: impact?.u ?? null, kicks: s.kicks, i: a.at > 0 ? s.eyes[a.at][0] : null }; });
    await p.evaluate(() => { window.__gaps = []; let l = 0; const f = (t) => { if (l) window.__gaps.push(t - l); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const seen = [], t0 = Date.now(); let prev = null, bare = 0, kicked = null, stage = 0;
    while (Date.now() - t0 < 60000 && !kicked) {
      const s = await look(); if (prev && s.guise !== prev.guise && s.at === prev.at && s.at > 0 && s.crackle <= 0 && prev.crackle <= 0 && s.state === 'cross') bare++;
      if (!prev || s.guise !== prev.guise || s.at !== prev.at || s.p !== prev.p) if (s.at > 0) seen.push(`${CAMS[s.at]} ${s.p}${s.guise ? '*' : ''}`);
      prev = s;
      if (!stage && s.guise && s.at === 1 && s.p > 0.8 && s.view === null && s.lock <= 0) { const r = await mon(s.i); await at(r.x + r.width / 2, r.y + r.height / 2); stage = 1; }
      if (stage === 1 && s.view !== null && s.zoom <= 0) { await p.waitForTimeout(1300); const f = await p.evaluate(() => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W; return [f.left + (l.big.x + l.big.w / 2) * k, f.top + (l.big.y + l.big.h / 2) * k]; }); if (out) await p.screenshot({ path: path.join(out, `live-1-${W}.png`) }); await at(...f); stage = 2; }
      if (stage === 2 && s.u > 0.2) { kicked = { kicks: s.kicks, tip: await p.locator('#tip').innerText() }; if (out) await p.screenshot({ path: path.join(out, `live-2-${W}.png`) }); }
      await p.waitForTimeout(16);
    }
    const g = await p.evaluate(() => window.__gaps.sort((a, b) => a - b)), ok = kicked?.kicks === 1 && !bare && !errs.length;
    console.log(ok ? 'PASS' : 'FAIL', 'live', W, JSON.stringify(kicked), 'bare', bare, [...new Set(seen)].filter((x, i, l) => i < 14 || i > l.length - 4).join(' > '), 'max frame', g.at(-1).toFixed(1), 'errors', errs.length, errs[0] || ''); clearTimeout(kill); await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
  }
  if (mode !== 'small') {
    const read = () => p.evaluate(() => { const { shift: s, impact } = window.__p.state(), a = s.crew.find((x) => x.who === 'raccoon'); return { view: s.view, zoom: s.zoomLeft, lock: s.lock, guise: a.guise, flip: !!a.flip, state: a.state, crackle: a.at > 0 ? s.cams[a.at].crackle : 0, u: impact?.u ?? null, over: s.over }; });
    const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(12); } return null; };
    const mid = async (i) => { const r = await mon(i); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const big = await p.evaluate(() => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W; return { x: f.left + l.big.x * k, y: f.top + l.big.y * k, width: l.big.w * k, height: l.big.h * k }; });
    const snap = (n) => out && p.screenshot({ clip: big, path: path.join(out, `${n}_${W}.png`) });
    const res = [], want = mode.split(',');
    for (const [id, cam, q] of list.filter(([id]) => want.includes(id))) for (const eye of await p.evaluate((cam) => window.__p.state().shift.eyes[cam].map((_, k) => k), cam)) {
      const n = `${id}_${q}_${'AB'[eye]}`, i = await p.evaluate(([cam, eye]) => window.__p.state().shift.eyes[cam][eye], [cam, eye]);
      await until((s) => s.view === null && s.lock <= 0, 4000); await put(cam, q, true); await at(...await mid(i)); await until((s) => s.view === i && s.zoom <= 0, 5000); const t = Date.now();
      await p.waitForTimeout(450); await snap(`${n}_1still`); await p.waitForTimeout(Math.max(0, 930 - (Date.now() - t))); await snap(`${n}_2twitch`);
      await p.evaluate(([q]) => { const a = window.__p.state().shift.crew.find((x) => x.who === 'raccoon'); a.stops = [{ p: q, hold: 0 }, { p: Math.min(1, q + 0.2), hold: 1e9 }]; }, [q]);
      const peel = await until((s) => s.flip, 1500); const seen = await until((s) => !s.guise, 1500); await snap(`${n}_3static`); await until((s) => s.crackle <= 0, 1500); await p.waitForTimeout(600); await snap(`${n}_4out`);
      await put(cam, q, true); await p.waitForTimeout(150); await at(big.x + big.width / 2, big.y + big.height / 2); const hit = await until((s) => s.state === 'kicked', 800); await p.waitForTimeout(60); await snap(`${n}_5swing`); await until((s) => s.u > 0.18, 900); await p.waitForTimeout(30); await snap(`${n}_6hit`);
      const tip = await p.locator('#tip').innerText().catch(() => ''); res.push([n, !!peel, !!seen, hit?.guise ?? null, tip]);
    }
    const ok = res.length && res.every((r) => r[1] && r[2] && r[3]) && !errs.length;
    console.log(ok ? 'PASS' : 'FAIL', JSON.stringify(res), 'errors', errs.length, errs[0] || ''); clearTimeout(kill); await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
  }
  const rows = [];
  for (const [id, cam, q] of list) for (const side of [-1, 1]) {
    await p.evaluate(([id, q, side]) => { window.__spot(id, q)[2] = side; }, [id, q, side]);
    const eyes = await p.evaluate((cam) => window.__p.state().shift.eyes[cam], cam);
    rows.push([id, cam, q, side, eyes]);
  }
  for (const [id, cam, q, side, eyes] of rows) {
    await p.evaluate(([id, q, side]) => { window.__spot(id, q)[2] = side; }, [id, q, side]);
    await put(cam, q, true); await p.waitForTimeout(280);
    for (const [k, i] of eyes.entries()) if (out) await p.screenshot({ clip: await mon(i), path: path.join(out, `${id}_${q}_${side}_${'AB'[k]}_${W}.png`) });
  }
  for (const cam of [1, 2, 3, 4, 5]) { await put(cam, 0, null); await p.waitForTimeout(280); const eyes = await p.evaluate((cam) => window.__p.state().shift.eyes[cam], cam); for (const [k, i] of eyes.entries()) if (out) await p.screenshot({ clip: await mon(i), path: path.join(out, `${CAMS[cam]}_empty_${'AB'[k]}_${W}.png`) }); }
  console.log(rows.length, 'errors', errs.length, errs[0] || ''); clearTimeout(kill); await browser.close(); srv.close();
})();

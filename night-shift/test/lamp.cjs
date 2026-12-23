const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'hold,slip,near,low,trip,chance,off', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 85000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const down = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), move = (x, y) => cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }), up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const at = async (x, y) => { await down(x, y); await up(); };
  const rect = (kind, i = 0) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = kind === 'mon' ? l.mon[i] : l[kind]; return { x: f.left + r.x * k, y: f.top + r.y * k, w: r.w * k, h: r.h * k }; }, [kind, i]);
  const mid = async (kind, i) => { const r = await rect(kind, i); return [r.x + r.w / 2, r.y + (kind === 'mon' ? 12 : r.h / 2)]; };
  const tap = async (kind, i) => at(...await mid(kind, i));
  const read = () => p.evaluate(() => { const { shift: s, mode } = window.__p.state(); return { mode, view: s.view, zoom: s.zoomLeft, lock: s.lock, time: s.time, wrong: s.wrong, kicks: s.kicks, lamp: s.lamp, power: s.power, trips: s.trips, job: s.job && { ...s.job }, chance: s.chance?.step, screens: s.screens.length, crew: s.crew.map((a) => a.who) }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(12); } throw new Error('until ' + fn); };
  const text = async (id) => (await p.locator(id).isVisible()) ? (await p.locator(id).innerText()).replace(/\n+/g, ' / ') : '';
  const open = async (still = true) => {
    await c?.close(); c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }); p = await c.newPage(); cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const go = async (still = true) => { await chip('n5'); await until((s) => s.mode === 'play'); if (still) await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.noise = s.chore = 1e9; }); };
  const zoom = async (i = 1) => { await tap('mon', i); await until((s) => s.view === i && s.zoom <= 0); await p.waitForTimeout(120); };
  const set = (k, v) => p.evaluate(([k, v]) => { window.__p.state().shift[k] = v; }, [k, v]);
  const put = (cam, who, stage, guise) => p.evaluate(async ([cam, who, stage, guise]) => { const { PLAN } = await import(new URL('js/plan.js', location.href)); const s = window.__p.state().shift, id = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry'][cam], stops = PLAN[id].stops.map(([p]) => ({ p, hold: 1e9 })); Object.assign(s.crew.find((a) => a.who === who), { state: 'cross', at: cam, stage, stops, p: stops[stage].p, t: 0, route: [cam], leg: 0, last: false, kind: 'real', leaving: false, move: null, guise, flip: null, turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, wait: 0, trail: [] }); }, [cam, who, stage, guise]);
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const meter = () => p.evaluate(() => { window.__gaps = []; let last = 0; const go = (t) => { if (last) window.__gaps.push(t - last); last = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const frames = () => p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__gaps.filter((x) => x > 50).length }));
  const run = {
    async hold() {
      await open(); await go(); const s = await read(); ok.team = s.screens === 6 && s.crew.join() === 'rabbit,raccoon,giraffe,leopard,sheep'; await meter(); await zoom(); await snap('lamp-0');
      const b = await rect('lamp'), w = await rect('half'); info.button = [Math.round(b.w), Math.round(b.h)]; info.gap = Math.round(b.x - w.x - w.w); ok.size = b.h >= 44 && info.gap >= 8 && b.y + b.h <= +H;
      const [x, y] = await mid('lamp'); await down(x, y); await p.waitForTimeout(900); const on = await read(); await snap('lamp-on'); await up(); await p.waitForTimeout(80); const off = await read(); ok.hold = on.lamp && !off.lamp && on.power < 92; info.used = +(100 - off.power).toFixed(1);
      ok.rest = (await until((q) => q.power > off.power + 2, 4000)).power > off.power; ok.noKick = off.wrong === 0 && off.kicks === 0 && off.view === 1; info.hold = await frames(); ok.holdFrames = !info.hold.over50;
    },
    async slip() {
      await open(); await go(); await zoom(); const b = await rect('lamp'), g = await rect('big'), [x, y] = await mid('lamp');
      await down(x, y); await p.waitForTimeout(150); const a = await read(); for (let i = 1; i <= 8; i++) await move(x + (g.x + g.w / 2 - x) * i / 8, y + (g.y + g.h / 2 - y) * i / 8); await p.waitForTimeout(80); const s = await read(); await up(); await p.waitForTimeout(80); const e = await read(); ok.slide = a.lamp && !s.lamp && !e.lamp && e.wrong === 0 && e.view === 1;
      let bad = 0, miss = 0; for (const [px, py] of [[2, 2], [b.w - 2, 2], [2, b.h - 2], [b.w - 2, b.h - 2], [b.w / 2, 2], [b.w / 2, b.h - 2], [2, b.h / 2], [b.w - 2, b.h / 2]]) for (let k = 0; k < 3; k++) { await down(b.x + px, b.y + py); await p.waitForTimeout(40); if (!(await read()).lamp) miss++; await up(); await p.waitForTimeout(25); const q = await read(); if (q.wrong || q.kicks || q.view !== 1 || q.lamp) bad++; } info.edge = { bad, miss }; ok.edge = !bad && !miss;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await p.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }, { x: g.x + g.w / 2, y: g.y + g.h / 2, id: 2 }] }); await p.waitForTimeout(80); const two = await read(); await up(); ok.two = two.wrong === 0 && two.lamp;
      await p.waitForTimeout(80); await down(x, y); await p.waitForTimeout(60); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(60); ok.hidden = !(await read()).lamp; await up();
      await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); if (await p.evaluate(() => window.__p.state().paused)) { await tap('big'); await p.waitForTimeout(80); ok.resumed = !(await p.evaluate(() => window.__p.state().paused)) && (await read()).wrong === 0; }
      await tap('big'); const k = await until((q) => q.wrong === 1, 1500); ok.kick = k.wrong === 1; await p.waitForTimeout(500); await down(x, y); await p.waitForTimeout(60); ok.dark = !(await read()).lamp; await up(); await until((q) => q.lock <= 0); await tap('half'); await until((q) => q.view === null); ok.back = true; await p.waitForTimeout(900); await down(x, y); await p.waitForTimeout(60); const far = await read(); await up(); ok.far = !far.lamp && far.view === null;
    },
    async near() {
      await open(); await go(); for (const [cam, who, stage] of [[1, 'leopard', 1], [3, 'leopard', 2], [4, 'leopard', 1], [4, 'raccoon', 1], [2, 'raccoon', 1]]) { await put(cam, who, stage, true); await zoom(cam); await p.waitForTimeout(250); await p.evaluate(() => { window.__p.state().shift.crew.forEach((a) => { a.lid = 2.4; }); }); await p.waitForTimeout(60); await snap(`see-${cam}-${who}-off`); const [x, y] = await mid('lamp'); await down(x, y); await p.waitForTimeout(280); await snap(`see-${cam}-${who}-on`); await up(); await tap('half'); await until((s) => s.view === null && s.lock <= 0); await p.evaluate(() => { window.__p.state().shift.crew.forEach((a) => Object.assign(a, { state: 'idle', at: 0, guise: false, kind: null, route: null })); }); }
      ok.near = true;
    },
    async low() { await open(); await go(); await meter(); await zoom(); await set('power', 34); await p.waitForTimeout(700); await snap('low'); await set('power', 14); await p.waitForTimeout(700); await snap('crit'); info.low = await frames(); ok.low = !info.low.over50; },
    async trip() {
      await open(); await go(); await meter(); await zoom(); await set('power', 12); const [x, y] = await mid('lamp'); await down(x, y); const s = await until((q) => q.job?.kind === 'power', 4000); await p.waitForTimeout(500); ok.trip = s.trips === 1 && s.view === null; info.tip = await text('#tip'); ok.tip = info.tip.includes('과부하로'); await snap('trip'); await up();
      const t0 = Date.now(); await tap('big'); await until((q) => q.job?.step === 'at'); await down(x, y - 60); await until((q) => q.job?.step === 'back', 4000); await up(); const e = await until((q) => !q.job, 8000); info.repair = +((Date.now() - t0) / 1000).toFixed(1); info.after = Math.round(e.power); const back = await p.evaluate(() => window.__p.state().shift.R.lamp.after); ok.repair = Math.abs(e.power - back) <= 2; info.flow = +(e.time - s.time).toFixed(1); ok.flow = info.flow > 5; info.trip = await frames(); ok.tripFrames = !info.trip.over50;
    },
    async chance() { await open(); await go(); await p.evaluate(() => { const s = window.__p.state().shift; s.tripped = true; s.flee('rabbit'); }); const c1 = await until((q) => q.chance === 'pass', 4000); ok.later = !c1.job; await p.evaluate(() => new Promise((r) => { const f = () => { const q = window.__p.state().shift.chance; if (!q || q.t >= 0.5) r(); else requestAnimationFrame(f); }; f(); })); await tap('big'); const hit = await until((q) => q.chance === 'scene', 1500); const q = await until((x) => x.job?.kind === 'power', 6000); ok.after = !!hit && q.trips === 1; },
    async off() { await open(); await chip('lamp'); info.chip = await text('#qa span[data-n="lamp"]'); await go(); await zoom(); ok.gone = !(await p.locator('#lamp').isVisible()); const [x, y] = await mid('lamp'); await down(x, y); await p.waitForTimeout(80); const s = await read(); await up(); ok.off = !s.lamp && s.power === 100 && info.chip.includes('없음'); await snap('off'); }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });

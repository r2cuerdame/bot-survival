const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'looks', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, KEY = 'nightShiftSlow.save';
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 85000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const spot = (kind, i = 0) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = kind === 'mon' ? l.mon[i] : l[kind]; return [f.left + (r.x + r.w / 2) * k, f.top + (r.y + (kind === 'mon' ? 14 : r.h / 2)) * k]; }, [kind, i]);
  const tap = async (kind, i) => at(...await spot(kind, i));
  const read = () => p.evaluate(() => { const { shift: s, mode, zoomK, impact, night, call } = window.__p.state(); return { mode, night, zoomK, impact: !!impact, view: s.view, zoom: s.zoomLeft, lock: s.lock, leaving: s.leaving, time: s.time, wrong: s.wrong, kicks: s.kicks, screens: s.screens.length, crew: s.crew.map((a) => a.who), job: s.job && { ...s.job }, chance: s.chance?.step, call: call?.step, eaten: window.__p.office.eaten() }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(16); } throw new Error('until ' + fn); };
  const open = async (save, query = '?seed=7&qa=1') => {
    await c?.close(); c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }); p = await c.newPage(); cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript(([k, v]) => { window.__nightShiftProbe = (x) => { window.__p = x; }; if (v && !localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, save ? JSON.stringify(save) : '']);
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + query); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
  };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await until((s) => s.mode === 'play'); };
  const still = () => p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; });
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const meter = () => p.evaluate(() => { window.__gaps = []; let last = 0; const go = (t) => { if (last) window.__gaps.push(t - last); last = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const frames = () => p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__gaps.filter((x) => x > 50).length }));
  const clockSeen = () => p.evaluate(() => { const { office } = window.__p, cam = office.camera, v = office.wallClock.position.clone(), s = office.wallClock.scale; cam.updateMatrixWorld(); let on = 0; for (const x of [-0.5, 0.5]) for (const y of [-0.17, 0.17]) { const q = v.clone(); q.x += x * s.x; q.y += y * s.y; q.project(cam); if (Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && q.z < 1) on++; } return on; });
  const run = {
    async looks() {
      await open(null, '?seed=7'); await snap('title'); await p.locator('#go').tap(); await until((s) => s.mode === 'call'); await p.waitForTimeout(400); await tap('big'); const lines = []; await until((s) => s.call === 'talk');
      for (let i = 0; i < 8 && (await read()).mode === 'call'; i++) { const t = (await p.locator('#say').isVisible()) ? (await p.locator('#say').innerText()).split('\n')[0] : ''; if (t && !lines.includes(t)) lines.push(t); await p.waitForTimeout(230); await tap('big'); await p.waitForTimeout(60); } info.lines = lines; ok.call = lines.length === 3;
      const s = await until((q) => q.mode === 'play'); ok.first = s.night === 1 && s.screens === 4 && s.crew.join() === 'rabbit'; await p.waitForTimeout(600); await snap('night1');
      for (const n of [2, 3]) { await open(); await chip(`n${n}`); await p.waitForTimeout(900); await snap(`night${n}`); }
    },
    async wide() {
      await open(); await chip('n1'); await still(); await meter(); await tap('mon', 1); await until((s) => s.view === 1 && s.zoom <= 0); await p.waitForTimeout(300); ok.here = await p.locator('#here').isVisible(); await snap('wide');
      const b = await p.locator('#wide').boundingBox(); info.button = [Math.round(b.width), Math.round(b.height)]; ok.size = b.height >= 48 && b.y + b.height <= +H;
      await at(6, 6); await p.waitForTimeout(300); ok.outside = (await read()).view === 1;
      await tap('big'); await until((s) => s.wrong === 1); await p.waitForTimeout(6200); const kept = await read(); ok.wrongStays = kept.view === 1 && !kept.impact;
      await p.evaluate(() => { const s = window.__p.state().shift, a = s.crew[0]; Object.assign(a, { state: 'cross', at: 1, p: 0.46, route: [1, 3], leg: 0, last: false, kind: 'real', stage: 0, stops: [{ p: 0.46, hold: 1e9 }], turn: -1, stare: 0, seen: 0, halt: 0, held: 0, mercy: 3, wait: 0, trail: [] }); });
      await p.waitForTimeout(300); await tap('big'); await until((s) => s.kicks === 1); await p.waitForTimeout(3500); ok.kickStays = (await read()).view === 1;
      await p.waitForTimeout(200); await tap('big'); await until((s) => s.wrong === 2); await p.waitForTimeout(250); await tap('wide'); const q = await read(); ok.queued = q.view === 1 && q.leaving; const r = await until((s) => s.view === null, 3000); ok.returned = r.view === null; await tap('wide'); await until((s) => s.lock <= 0 && s.zoomK === 0); await p.waitForTimeout(200); await snap('back');
      await tap('mon', 2); await until((s) => s.view === 2 && s.zoom <= 0); await p.waitForTimeout(200); ok.once = !(await p.locator('#here').isVisible()); await tap('wide'); await until((s) => s.view === null); info.wide = await frames(); ok.wideFrames = !info.wide.over50;
    },
    async props() {
      await open(); await chip('n1'); await still(); await p.evaluate(() => { const s = window.__p.state().shift; s.side = s.chair = 1; }); await meter(); await p.waitForTimeout(700); await snap('props-0'); const t = await read();
      for (let i = 1; i <= 4; i++) { await tap('donut'); await p.waitForTimeout(450); if (i < 4) await snap(`props-donut${i}`); } const e = await read(); ok.donut = e.eaten === 3;
      await tap('mug'); await p.waitForTimeout(350); await snap('props-mug'); await p.waitForTimeout(700); await snap('props-steam');
      await p.evaluate(() => { const s = window.__p.state().shift; s.side = s.chair = -1; }); await p.waitForTimeout(200); await tap('phone'); await p.waitForTimeout(110); await snap('props-phone');
      for (let i = 0; i < 30; i++) await tap(['mug', 'donut', 'phone'][i % 3]); const f = await read(); ok.free = f.view === null && f.wrong === 0 && f.kicks === 0 && f.time > t.time + 2; info.props = await frames(); ok.propFrames = !info.props.over50;
      info.targets = await p.evaluate(() => { const l = window.__p.layout(), k = document.getElementById('frame').getBoundingClientRect().width / l.W; return [l.mug, l.donut, l.phone].map((r) => [Math.round(r.w * k), Math.round(r.h * k)]); }); ok.targets = info.targets.flat().every((x) => x >= 44);
    },
    async clock() {
      info.clock = {};
      for (const n of [1, 2, 3]) { await open(); await chip(`n${n}`); await still(); await p.waitForTimeout(300); const row = [await clockSeen()], count = (await read()).screens; for (let i = 0; i < count; i++) { await tap('mon', i); await until((s) => s.view === i && s.zoom <= 0 && s.zoomK === 1); row.push(await clockSeen()); await tap('wide'); await until((s) => s.view === null && s.lock <= 0 && s.zoomK === 0); } row.push(await clockSeen()); info.clock[n] = row.join(''); ok[`clock${n}`] = row[0] === 4 && row.at(-1) === 4 && row.slice(1, -1).every((x) => x === 0); }
    },
    async power() {
      await open(); await chip('power'); const s0 = await until((s) => s.job?.kind === 'power', 8000); await p.waitForTimeout(500); await snap('clock-dark'); ok.darkClock = await clockSeen() === 4; await tap('big'); await p.waitForTimeout(700); await snap('clock-turning'); await until((s) => s.job?.step === 'at'); await p.waitForTimeout(300); await snap('clock-box'); ok.boxClock = await clockSeen() === 0;
      const s1 = await read(); info.flow = +(s1.time - s0.time).toFixed(2); ok.flow = info.flow > 2; await p.evaluate(() => { const s = window.__p.state().shift; s.time = s.R.length - 0.3; }); await until((s) => s.job?.step === 'light', 5000); await p.waitForTimeout(900); await snap('clock-back'); const e = await until((s) => s.mode === 'dawn' || s.mode === 'call', 6000); ok.six = e.time === 90;
    },
    async phone() { await open(); await chip('phone'); await until((s) => s.job?.kind === 'phone', 8000); await p.waitForTimeout(400); await tap('phone'); await until((s) => s.job?.step === 'talk'); await p.waitForTimeout(900); await snap('clock-phone'); },
    async hours() {
      await open(); await chip('n1'); await still(); const got = await p.evaluate(async () => { const { state, office } = window.__p, s = state().shift, tell = office.tell, seen = []; office.tell = (x, ...more) => { if (seen.at(-1)?.[0] !== x) seen.push([x, +s.time.toFixed(2)]); tell(x, ...more); }; for (let i = 0; i < 600 && !s.over; i++) { s.time = Math.min(89.99, s.time + 0.25); await new Promise((r) => requestAnimationFrame(r)); } const end = performance.now() + 4500; while (performance.now() < end) await new Promise((r) => requestAnimationFrame(r)); return seen.filter((x) => x[0] !== '05 59').filter((x, i, a) => x[0] !== a[i - 1]?.[0]); }); info.hours = got.map((x) => x.join('@')).join(' '); ok.hours = got.map((x) => x[0]).join() === '00:00,01:00,02:00,03:00,04:00,05:00,05:59,06:00' && got.slice(1, 6).every((x, i) => Math.abs(x[1] - 15 * (i + 1)) < 0.5);
    },
    async save() {
      await open({ caught: 4, kicks: 33, tries: 12, clears: 5, night: 3, stage: 5 }, '?seed=7'); const s = await read(); await p.locator('#go').tap(); await until((q) => q.mode === 'call'); const v = await saved(); info.save = v; ok.save = s.night === 1 && v.caught === 4 && v.kicks === 33 && v.tries === 13 && v.clears === 5 && v.day === 1;
    },
    async lose() {
      await open(); await chip('n1'); info.cards = [];
      for (let i = 0; i < 4; i++) {
        await until((s) => s.mode === 'play'); await still(); await p.evaluate(() => { const { shift } = window.__p.state(); shift.flee('rabbit'); }); await until((s) => s.chance === 'pass'); await p.waitForTimeout(150); if (!i) { info.tip = await p.locator('#tip').isVisible() && await p.locator('#tip').innerText(); await snap('chance'); }
        await until((s) => s.mode === 'out', 4000); await p.waitForTimeout(1100); info.cards.push((await p.locator('#card').innerText()).replace(/\n+/g, ' / ')); await snap(`out${i + 1}`); await tap('big');
      }
      ok.lose = info.cards[0].split(' / ').length === 2 && info.cards.slice(1).every((x) => x.split(' / ').length === 3) && info.cards[1] !== info.cards[2] && info.tip === '지나갈 때 톡';
    }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });

const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'rest,hold', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..'), MOUSE = +W > 700;
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, KEY = process.env.KEY || 'nightShiftSlow.save', DAYS = (process.env.DAYS || 'n1,n2,n3').split(',');
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 85000);
  const info = {}, ok = {}, errs = [];
  let c, p, cdp;
  const at = async ([x, y]) => { if (MOUSE) { await p.mouse.click(x, y); return; } await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const open = async (chip, lang = 'ko') => {
    await c?.close(); c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: MOUSE ? 1 : 2, hasTouch: !MOUSE, isMobile: !MOUSE, locale: lang === 'en' ? 'en-US' : 'ko-KR' }); p = await c.newPage(); cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
    await p.addInitScript((lang) => { if (!localStorage.getItem('nightShift.options')) localStorage.setItem('nightShift.options', JSON.stringify({ lang, sound: 'on' })); }, lang); await p.addInitScript(([k, v]) => { window.__nightShiftProbe = (x) => { window.__p = x; }; if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify({ told: { sit: 1, wide: 1, phone: 1, power: 1, screen: 1, chance: 1 } })]);
    await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400);
    const b = await p.locator(`#qa span[data-n="${chip}"]`).boundingBox(); await at([b.x + b.width / 2, b.y + b.height / 2]); await p.waitForFunction(() => window.__p.state().mode === 'play');
    await p.evaluate(() => { const s = window.__p.state().shift; s.plan = []; s.jobs = []; s.noise = s.chore = 1e9; });
  };
  const seat = async (side) => { await p.evaluate((side) => { const s = window.__p.state().shift; s.side = s.chair = side; }, side); await p.waitForTimeout(250); };
  const spot = (kind, side = 0) => p.evaluate(([kind, side]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = /^\d$/.test(kind) ? l.mon[+kind] : l[kind]; return [f.left + (r.x + r.w / 2 - side * (r.w / 2 - 22)) * k, f.top + (r.y + r.h / 2) * k]; }, [kind, side]);
  const up = () => p.evaluate(() => window.__p.office.map.up);
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}.png`) });
  const lift = async (side) => { await at(await spot('map', side)); await p.waitForTimeout(480); return up(); };
  const run = {
    async rest() {
      for (const day of DAYS) {
        await open(day);
        for (const side of [-1, 1]) {
          const tag = `${day}${side < 0 ? 'L' : 'R'}`; await seat(side); await snap(`rest-${tag}`);
          const g = await p.evaluate(async () => {
            const { hitAt } = await import(new URL('js/reach.js', location.href).href), l = window.__p.layout(), b = window.__p.office.sitter(), k = document.getElementById('frame').getBoundingClientRect().width / l.W, none = { ...l, map: { x: -99, y: -99, w: 0, h: 0 } };
            let best = 0, other = 0, seatBest = 0; const step = 2 / k, cols = Math.floor(l.W / step), rows = Math.floor(l.H / step), big = (name, ring) => { const d = new Int32Array(cols * rows); let m = 0; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const q = { x: x * step, y: y * step }, v = hitAt(q, l, b, ring), w = hitAt(q, none, b, ring); if (v !== w && !(v === 'map' && (w === 'seat' || !w))) other++; if (v !== name) continue; const i = y * cols + x; d[i] = x && y ? 1 + Math.min(d[i - 1], d[i - cols], d[i - cols - 1]) : 1; m = Math.max(m, d[i]); } return m * 2; };
            best = big('map', false); seatBest = Math.min(big('seat', false), big('seat', true)); return { best, seatBest, other };
          });
          info[tag] = [g.best, g.seatBest]; ok[`size${tag}`] = g.best >= 44 && g.seatBest >= 44; ok[`same${tag}`] = !g.other;
          const was = await p.evaluate(() => { const s = window.__p.state().shift; return [s.moves, s.side, s.time]; });
          ok[`lift${tag}`] = await lift(side); await snap(`held-${tag}`);
          const now = await p.evaluate(() => { const s = window.__p.state().shift; return [s.moves, s.side, s.time, s.view]; }); ok[`stay${tag}`] = now[0] === was[0] && now[1] === was[1] && now[2] > was[2] + 0.3 && now[3] === null;
          await at(await spot('held')); await p.waitForTimeout(400); ok[`back${tag}`] = !(await up()) && (await p.evaluate(() => window.__p.office.map.lifted)) === 0;
        }
      }
    },
    async hold() {
      await open(DAYS[DAYS.length - 1]); await seat(-1);
      await p.evaluate(() => { window.__g = []; let l = 0; const go = (t) => { if (l) window.__g.push(t - l); l = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
      const m = await spot('map', -1); for (let i = 0; i < 13; i++) { await at(m); await p.waitForTimeout(i % 3 * 40); } await p.waitForTimeout(400); const mash = await p.evaluate(() => { const o = window.__p.office.map; return [o.up, o.lifted]; }); ok.mash = mash[1] === +mash[0]; if (mash[0]) { await at(await spot('held')); await p.waitForTimeout(400); }
      const st = () => p.evaluate(() => { const { shift: s, mode } = window.__p.state(); return { mode, job: s.job && s.job.kind + s.job.step, view: s.view, want: s.want, chance: !!s.chance }; });
      ok.ringUp = await lift(-1); await p.evaluate(() => window.__p.state().shift.start('phone')); await p.waitForTimeout(1200); ok.ringStays = (await up()) && (await st()).job === 'phonering'; await snap('held-ring');
      const over = await p.evaluate(() => { const l = window.__p.layout(), y = l.phone.y + l.phone.h / 2; return y >= l.held.y; }); info.phoneUnderPaper = over; if (over) { await at(await spot('phone')); await p.waitForTimeout(400); ok.paperFirst = !(await up()) && (await st()).job === 'phonering'; } await at(await spot('phone')); await p.waitForTimeout(500); ok.answer = !(await up()) && /phone(pick|talk)/.test((await st()).job); await snap('talk'); await p.waitForFunction(() => { const s = window.__p.state().shift; return !s.job && s.still(); }, null, { timeout: 15000 }); await p.waitForTimeout(700);
      ok.lookUp = await lift(-1); await at(await spot('0')); await p.waitForTimeout(500); ok.lookDrops = !(await up()) && ((await st()).view === 0 || (await st()).want === 0); await p.waitForFunction(() => { const s = window.__p.state().shift; return s.view === 0 && s.zoomLeft <= 0; }); await snap('zoom'); await p.evaluate(() => { const s = window.__p.state().shift; s.lock = 0; s.back(); }); await p.waitForFunction(() => window.__p.state().shift.still()); await p.waitForTimeout(700);
      ok.powerUp = await lift(-1); await p.evaluate(() => window.__p.state().shift.start('power')); await p.waitForTimeout(500); ok.powerDrops = !(await up()); await snap('power'); await p.evaluate(() => { const s = window.__p.state().shift; s.job = null; s.lit = 99; }); await p.waitForTimeout(2600);
      ok.chanceUp = await lift(-1); await p.evaluate(() => window.__p.state().shift.flee('rabbit')); await p.waitForTimeout(450); ok.chanceDrops = !(await up()); await snap('chance');
      info.frames = await p.evaluate(() => ({ max: +Math.max(...window.__g).toFixed(1), over50: window.__g.filter((x) => x > 50).length })); ok.frames = !info.frames.over50;
      if (!DAYS.includes('n5')) { await open('n1'); } else await open(DAYS[0]);
      await seat(-1); ok.sixUp = await lift(-1); await p.evaluate(() => { const s = window.__p.state().shift; s.time = s.R.length - 0.2; }); await p.waitForFunction(() => window.__p.state().mode === 'dawn', null, { timeout: 8000 }); await p.waitForTimeout(500); ok.sixDrops = !(await up()); await p.waitForTimeout(3000); await snap('dawn');
    },
    async en() { for (const lang of ['ko', 'en']) { await open(DAYS[0], lang); await seat(-1); ok[lang] = await lift(-1); ok[`print-${lang}`] = await p.evaluate((lang) => { const s = window.__p.office.map.root.children[0]; return s.visible && !!s.material.map?.image.src?.endsWith(`map-${lang}.webp`); }, lang); await snap(lang); } },
    async ring() {
      for (const day of DAYS) { await open(day); await seat(1); await p.evaluate(() => { window.__p.state().shift.start('phone'); }); await p.waitForTimeout(900);
        for (const [n, on] of [['bright', true], ['dark', false]]) { await p.evaluate((on) => new Promise((r) => { const o = window.__p.office, f = o.ringing; let hold = 0; o.ringing = (t, ...a) => { hold++; f(on ? 0.2 : 0.6, ...a); if (hold === 40) r(); }; o.__ring = f; }), on); await snap(`ring-${n}-${day}`); await p.evaluate(() => { window.__p.office.ringing = window.__p.office.__ring; }); } }
      ok.ring = true;
    }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, Object.entries(ok).filter((x) => !x[1]).map((x) => x[0]).join() || `${Object.keys(ok).length} ok`, JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });

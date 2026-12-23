const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'reach', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, KEY = 'nightShiftLight.save';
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
  const text = async (id) => ((await p.locator(id).isVisible()) ? p.locator(id).innerText() : '');
  const side = (v) => p.evaluate((v) => { const s = window.__p.state().shift; s.side = s.chair = v; }, v);
  const run = {
    async reach() {
      info.reach = {}; const small = [];
      for (const [chipName, n] of [['n5', 6]]) {
        await open(); await chip(chipName); await still();
        for (const v of [-1, 1]) {
          await side(v); await p.waitForTimeout(250);
          const got = await p.evaluate(async () => {
            const { hitAt } = await import(new URL('js/reach.js', location.href)), l = window.__p.layout(), b = window.__p.office.sitter(), k = document.getElementById('frame').getBoundingClientRect().width / l.W, box = {}; let seat = 0;
            for (let y = 1; y < l.H * k; y += 2) for (let x = 1; x < l.W * k; x += 2) { const h = hitAt({ x: x / k, y: y / k }, l, b, false); if (!h || h === 'body') continue; const q = box[h] ||= { rows: {}, cols: {} }; q.rows[y] = (q.rows[y] || 0) + 2; q.cols[x] = (q.cols[x] || 0) + 2; if (h === 'seat') seat++; }
            return Object.fromEntries(Object.entries(box).map(([h, q]) => [h, [Math.max(...Object.values(q.rows)), Math.max(...Object.values(q.cols))]]));
          });
          const tag = n + (v < 0 ? 'L' : 'R'); info.reach[tag] = Object.entries(got).filter(([h]) => !h.startsWith('mon')).map(([h, a]) => h + ' ' + a.join('x')).join(', ');
          for (const h of v > 0 ? ['mug', 'donut', 'keys', 'bell', 'seat'] : ['keys', 'bell', 'phone', 'seat']) if (!got[h] || Math.min(...got[h]) < 44) small.push(`${tag}:${h}=${got[h]}`);
        }
      }
      info.small = small; ok.reach = !small.length;
    },
    async tapped() {
      await open(); await chip('n5'); await still(); await p.evaluate(() => { window.__did = []; const o = window.__p.office, f = o.touch; o.touch = (...a) => { window.__did.push(a[0] + (a[0] === 'keys' ? +!!a[2] : '')); return f(...a); }; for (const k of ['look', 'sit']) { const s = window.__p.state().shift, g = s[k]; s[k] = (...a) => { window.__did.push(k); return g(...a); }; } });
      const got = []; for (const [v, k] of [[1, 'mug'], [1, 'donut'], [1, 'keys'], [1, 'bell'], [-1, 'keysLeft'], [-1, 'bell'], [-1, 'phone']]) { await side(v); await p.waitForTimeout(200); const q = await p.evaluate((k) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), s = f.width / l.W, r = l[k], y = k === 'bell' ? l.clock.y + l.clock.h / 2 : r.y + r.h * 0.6; return [f.left + (r.x + r.w / 2) * s, f.top + y * s]; }, k); await at(...q); await p.waitForTimeout(60); await snap(`tap-${v}-${k}`); got.push(await p.evaluate(() => window.__did.splice(0).join('+'))); }
      info.tapped = got; ok.tapped = got.join() === 'mug,donut,keys0,clock,keys1,clock,phone';
    },
    async card() {
      await open(); await chip('n5');
      for (let i = 0; i < 2; i++) { await until((s) => s.mode === 'play'); await still(); await p.evaluate(() => { window.__p.state().shift.flee('rabbit'); }); await until((s) => s.mode === 'out', 5000); await p.waitForTimeout(1100); if (!i) await tap('big'); }
      const got = await p.evaluate(async () => {
        const { hintsFor } = await import(new URL('js/hint.js', location.href)), P = ['공동 방', '복도', '환풍구', '뒷문', '주방', '세탁실'], K = { rabbit: '토끼', raccoon: '너구리', giraffe: '기린', leopard: '표범', chameleon: '카멜레온' }, all = new Set();
        for (const who in K) for (let cam = 0; cam < 6; cam++) for (let f = 0; f < 6; f++) for (const o of [{}, { looked: [0, 0, 0, 0, 0, 0] }, { here: 2 }, { mask: 1 }, { big: 2 }, { dimmed: cam }, { chore: { phone: 2 } }, { chore: { screen: 2 } }, { chore: { power: 2 } }]) for (const h of hintsFor({ who, cam, trail: [1, 4, cam], facing: f, big: 0, mask: 0, here: 0, dimmed: -1, chore: {}, looked: [1, 1, 1, 1, 1, 1], tried: false, chance: true, ...o }, (c) => P[c], (w) => K[w])) all.add(h.text);
        const card = document.getElementById('card'), again = document.getElementById('again'), hint = card.querySelector('.hint'), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), gaps = [], lines = {}; let low = 0;
        for (const t of all) { hint.textContent = t; await frame(); if (card.querySelector('.hint')?.textContent !== t) return { fail: t }; const a = card.getBoundingClientRect(), b = again.getBoundingClientRect(), n = Math.round((hint.getBoundingClientRect().height - parseFloat(getComputedStyle(hint).paddingTop)) / parseFloat(getComputedStyle(hint).fontSize) / 1.2); gaps.push(b.top - a.bottom); lines[n] = (lines[n] || 0) + 1; low = Math.max(low, b.bottom); }
        const long = [...all].sort((a, b) => b.length - a.length)[0]; hint.textContent = long; await frame(); return { n: all.size, min: +Math.min(...gaps).toFixed(1), max: +Math.max(...gaps).toFixed(1), lines, low: Math.round(low), long };
      });
      await snap('card'); info.card = got; ok.card = got.min > 4 && got.low <= +H - 4;
    },
    async zoomed() {
      await open({ told: { sit: 1, wide: 1, power: 1 } }); await chip('n5'); await still(); const zoom = async () => { await p.evaluate(() => { const s = window.__p.state().shift; s.side = s.chair = 1; s.lock = 0; s.look(0); }); await until((s) => s.view === 0 && s.zoomK === 1); };
      await zoom(); await p.evaluate(() => { window.__p.state().shift.start('phone'); }); await until((s) => s.job?.step === 'ring'); await p.waitForTimeout(500); ok.ringTip = (await text('#tip')) === '전화가 와요'; await snap('zoom-ring');
      const gap = await p.evaluate(() => { const t = document.getElementById('tip').getBoundingClientRect(), w = document.getElementById('wide').getBoundingClientRect(); return Math.round(w.top - t.bottom); }); info.tipToButton = gap; ok.tipClear = gap > 0;
      const miss = await p.evaluate(() => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W; return [f.left + 30 * k, f.top + (l.wide.y - 24) * k]; }); await at(...miss); await p.waitForTimeout(120); ok.nudge = await p.evaluate(() => document.getElementById('wide').classList.contains('nudge') && window.__p.state().shift.view === 0); await snap('nudge');
      const rects = await p.evaluate(() => Object.fromEntries(['wide', 'lamp', 'tip'].map((k) => { const r = document.getElementById(k).getBoundingClientRect(); return [k, [r.left, r.top, r.right, r.bottom].map(Math.round)]; }))); info.rects = rects; ok.halves = rects.lamp[0] - rects.wide[2] >= 16 && rects.tip[3] < rects.lamp[1] && rects.lamp[2] <= +W && rects.lamp[3] <= +H && Math.min(rects.wide[3] - rects.wide[1], rects.lamp[3] - rects.lamp[1]) >= 44;
      await tap('half'); await until((s) => s.view === null && s.zoomK === 0); await p.evaluate(() => { window.__p.state().shift.job = null; });
      await zoom(); const seen = await p.evaluate(async () => { const { office, state } = window.__p, s = state().shift, out = []; s.start('power'); for (let i = 0; i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); const n = window.__p.state(); if (n.shift.job?.step === 'off' || n.shift.job?.step === 'dark') out.push([+office.guard.root.visible, +n.zoomK.toFixed(2)]); } return out; }); info.dark = [seen.length, seen.slice(0, 4)]; ok.chairStays = seen.length > 10 && seen.slice(1).every(([v, k]) => v === 1 && k === 0);
      await snap('zoom-dark');
    },
    async mood() {
      for (const n of [5]) { await open({ told: { sit: 1 } }); await chip('n' + n); await still(); for (const v of [-1, 1]) { await side(v); await p.waitForTimeout(300); await snap(`mood${n}${v < 0 ? 'L' : 'R'}`); } } ok.mood = true;
    }
  };
  for (const k of parts.split(',')) await run[k]();
  const pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, parts, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 500)); await browser?.close(); process.exit(1); });

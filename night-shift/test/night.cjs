const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', v = 'a', kind = 'win', out = '', url = ''] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, KEY = 'nightShiftChoice.save';
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const stop = setTimeout(async () => { console.log('FAIL timeout', v, W, kind); await browser.close(); process.exit(1); }, 200000);
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), cdp = await c.newCDPSession(p), errs = [], ok = {}, info = { lamp: 0, hear: 0, tries: 1 };
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?qa=1'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(500);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), down = (x, y) => send('touchStart', [{ x, y }]), up = () => send('touchEnd', []), at = async (x, y) => { await down(x, y); await up(); };
  const mid = (k, i = 0) => p.evaluate(([k, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), z = f.width / l.W, r = k === 'mon' ? l.mon[i] : l[k]; return [f.left + (r.x + r.w / 2) * z, f.top + (r.y + (k === 'mon' ? 14 : r.h / 2)) * z]; }, [k, i]);
  const tap = async (k, i) => at(...await mid(k, i)), page = async (s) => { const b = await p.locator(s).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const apart = async (a, b) => { const x = await p.locator(a).boundingBox(), y = await p.locator(b).boundingBox(); return x.y + x.height <= y.y && y.y + y.height <= +H; };
  const read = () => p.evaluate(() => { const { shift: s, mode, since } = window.__p.state(); return { mode, since, view: s.view, want: s.want, zoom: s.zoomLeft, lock: s.lock, time: s.time, kicks: s.kicks, wrong: s.wrong, power: s.power, trips: s.trips, lamp: s.lamp, hear: s.hear, used: { ...s.used }, chance: s.chance?.step, places: s.screens.map((x) => x.place), dark: s.cams.map((x, i) => x.dark > 0), gloom: s.cams.map((_, i) => s.gloomy(i)), loud: s.cams.map((_, i) => s.audible(i)), crew: s.crew.map((a) => ({ who: a.who, state: a.state, at: a.at, last: a.last, p: a.p, iced: a.iced, ice: a.ice?.step || '' })) }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(25); } return null; };
  const snap = (n) => out && p.screenshot({ path: path.join(out, `${n}-${v}-${W}.png`) });
  const phone = async () => { if (!await until((s) => s.mode === 'call', 14000)) return false; await p.waitForTimeout(250); for (let i = 0; i < 60 && (await read()).mode === 'call'; i++) { await at(+W / 2, +H * 0.9); await p.waitForTimeout(210); } return true; };
  await page(`#days [data-mode="${v}"]`); await p.waitForTimeout(200); await page('#go'); ok.call = await phone(); ok.play = !!await until((s) => s.mode === 'play', 5000);
  await p.evaluate(() => { window.__gaps = []; window.__slow = []; let last = 0; const go = (t) => { if (last) { window.__gaps.push(t - last); if (t - last > 50) { const s = window.__p.state(); window.__slow.push(`${s.mode}@${s.shift.time.toFixed(1)}=${Math.round(t - last)}`); } } last = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  if (kind === 'lose') {
    const lost = await until((s) => s.mode === 'out', 80000); ok.lost = !!lost; info.lostAt = lost && +lost.time.toFixed(1); await p.waitForTimeout(1400); await snap('out'); ok.tally = await p.locator('#card table').isVisible(); ok.free = await apart('#card', '#again'); await page('#again'); const s = await until((q) => q.mode === 'play', 3000); ok.again = !!s && s.time < 2 && s.crew.every((a) => !a.ice) && s.power === 100;
  } else {
    const skip = new Map(), t0 = Date.now(); let seen = '', since = 0, ears = Date.now() + 9000, s;
    while (Date.now() - t0 < 170000 && !errs.length) {
      s = await read();
      if (s.mode === 'out') { info.tries++; info.lostAt = +s.time.toFixed(1); await p.waitForTimeout(1200); await page('#again'); await until((q) => q.mode === 'play', 3000); continue; }
      if (s.mode !== 'play') break;
      if (s.chance) { if (s.chance === 'pass') { await p.waitForTimeout(400); await at(+W / 2, +H / 2); } await p.waitForTimeout(60); continue; }
      const now = Date.now();
      if (s.view === null && s.want === null && s.lock <= 0) {
        const hot = s.crew.filter((a) => a.at > 0 && (a.state === 'cross' || (v !== 'a' && a.state === 'mop' && !a.iced && s.power > 40)) && !s.dark[a.at] && (skip.get(a.who) || 0) < now).sort((a, b) => b.last - a.last || b.p - a.p)[0], k = hot ? hot.who + hot.at : '';
        if (k !== seen) { seen = k; since = now; }
        if (hot && now - since > (s.gloom[hot.at] ? 700 : 350)) await tap('mon', s.places.indexOf(hot.at));
        else if (!hot && v === 'c' && now > ears && s.power > 40) { ears = now + 12000; await down(...await mid('lamp')); if (await until((q) => q.hear, 900)) info.hear++; await p.waitForTimeout(1500); await up(); }
      } else if (s.view !== null && s.zoom <= 0 && s.lock <= 0) {
        const here = s.places[s.view], run = s.crew.find((a) => a.at === here && a.state === 'cross'), wool = s.crew.find((a) => a.at === here && a.state === 'mop');
        if (run && v !== 'a' && s.gloom[here] && !run.iced && s.power > 40) { await down(...await mid('lamp')); if (await until((q) => q.crew.some((a) => a.ice === 'hold') || q.mode !== 'play', 900)) info.lamp++; await p.waitForTimeout(650); if (info.lamp === 1) await snap('ice'); await up(); await p.waitForTimeout(170); await tap('big'); await p.waitForTimeout(120); }
        else if (run) { await p.waitForTimeout(220); await tap('big'); await p.waitForTimeout(120); }
        else if (wool && v !== 'a' && s.gloom[here] && !wool.iced && s.power > 40) { await down(...await mid('lamp')); await until((q) => q.crew.some((a) => a.ice === 'hold') || q.mode !== 'play', 900); await p.waitForTimeout(500); await up(); await p.waitForTimeout(80); await tap('half'); await p.waitForTimeout(120); }
        else { s.crew.filter((a) => a.at === here).forEach((a) => skip.set(a.who, now + 1500)); await tap('half'); await p.waitForTimeout(120); }
      }
      await p.waitForTimeout(50);
    }
    const e = await read(); Object.assign(info, { time: +e.time.toFixed(1), kicks: e.kicks, wrong: e.wrong, trips: e.trips, used: e.used }); ok.calm = e.crew.every((a) => !a.ice || e.time >= 89);
    ok.rang = await phone(); ok.clear = !!await until((q) => q.mode === 'clear', 5000); await p.waitForTimeout(1000); await snap('clear'); ok.tally = await p.locator('#card table').isVisible(); ok.free = await apart('#card', '#again');
    const save = await p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY); ok.saved = save.cleared?.[v] === 1 && save.version === v; ok.sheep = !e.used.sheep && (v === 'a' || e.used.spared > 0); ok.used = v === 'a' ? !e.used.hear : e.used.lamp > 0 && (v !== 'c' || e.used.hear > 0);
    if (ok.clear) { await page('#leave'); await p.waitForTimeout(700); await snap('done'); ok.stamp = (await p.locator(`#days [data-mode="${v}"] i`).innerText()) === '06:00'; }
  }
  const f = await p.evaluate(() => ({ max: +Math.max(...window.__gaps).toFixed(1), over50: window.__slow.length, slow: window.__slow.slice(0, 6).join(' ') })), pass = !errs.length && Object.values(ok).every(Boolean);
  console.log(pass ? 'PASS' : 'FAIL', kind, v, `${W}x${H}`, pass ? '' : 'BAD ' + Object.keys(ok).filter((k) => !ok[k]).join(), JSON.stringify(info), JSON.stringify(f), 'errors', errs.length, errs.slice(0, 3).join(' | ')); clearTimeout(stop); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', kind, v, W, String(e).slice(0, 400)); await browser?.close(); process.exit(1); });

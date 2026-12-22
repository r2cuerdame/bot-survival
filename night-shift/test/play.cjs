const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', mode = 'clear', out = '', url = '', seed = '7', nights = '123456'] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
const stop = setTimeout(async () => { console.log('FAIL timeout', mode, W); await browser?.close(); process.exit(1); }, mode === 'career' ? 900000 : 300000);
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; window.__buzz = 0; Navigator.prototype.vibrate = () => { window.__buzz++; return true; }; });
  await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + `?seed=${seed}${mode === 'career' ? '' : '&qa=1'}`);
  await p.waitForFunction(() => window.__p, null, { timeout: 30000 });
  const cdp = await c.newCDPSession(p);
  const at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const spot = (kind, i) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), b = document.getElementById('frame').getBoundingClientRect(), k = b.width / l.W; const r = kind === 'mon' ? l.mon[i] : kind === 'big' ? l.big : { x: 170, y: l.H - 50, w: 50, h: 20 }; return [b.left + (r.x + r.w / 2) * k, b.top + (r.y + r.h / 2) * k]; }, [kind, i]);
  const tap = async (kind, i = 0) => at(...await spot(kind, i));
  const took = new Set();
  const shot = async (n) => { if (out && !took.has(n)) { took.add(n); await p.screenshot({ path: path.join(out, `${n}-${W}.png`) }); } };
  const read = () => p.evaluate(() => { const { mode, night, shift: s, ending, call, since, zoomK, chair, impact } = window.__p.state(); return { mode, night, count: s.count, view: s.view, want: s.want, zoom: s.zoomLeft, lock: s.lock, time: s.time, kicks: s.kicks, wrong: s.wrong, side: s.side, chair, zoomK, since, u: impact?.u ?? -1, call: call?.step, end: ending?.step, et: ending?.t, cams: s.cams.map((x) => x.dark), crew: s.crew.map((a) => [a.who, a.state, a.at, a.p]) }; });
  const until = async (fn, ms) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(30); } return null; };
  const chip = async (n) => { const b = await p.locator(`#qa span[data-n="${n}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
  const answer = async () => { await until((s) => s.mode === 'call', 4000); await p.waitForTimeout(250); let talked = 0; for (let i = 0; i < 40; i++) { const s = await read(); if (s.mode !== 'call') break; if (s.call === 'talk') talked++; await tap('low'); await p.waitForTimeout(220); } return talked; };
  const meter = () => p.evaluate(() => { const L = (window.__log = { gaps: [], slow: [], peak: 0 }); const { audio } = window.__p.sound; const an = audio.context.createAnalyser(); an.fftSize = 2048; audio.bus('sfx').connect(an); audio.bus('music').connect(an); const buf = new Float32Array(2048); let last = 0; const loop = (t) => { if (last) L.gaps.push(t - last); if (last && t - last > 30) { const s = window.__p.state(); L.slow.push(`${s.night}:${s.mode}${s.call ? '/' + s.call.step : ''}@${s.since.toFixed(2)}=${Math.round(t - last)}`); } last = t; an.getFloatTimeDomainData(buf); for (const v of buf) L.peak = Math.max(L.peak, Math.abs(v)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  const frames = () => p.evaluate(() => { const q = window.__log.gaps.slice().sort((a, b) => a - b); return { peak: +window.__log.peak.toFixed(2), p95: +q[(q.length * 0.95) | 0].toFixed(1), max: +q[q.length - 1].toFixed(1), over50: q.filter((x) => x > 50).length, slow: window.__log.slow.join(' '), frames: q.length, buzz: window.__buzz }; });
  await p.waitForTimeout(500);
  let pass = false, info = {};
  if (mode === 'chair') {
    const rows = [];
    for (const n of [...nights].map(Number)) {
      await chip(n);
      await answer();
      await until((s) => s.mode === 'play', 5000);
      const r = await p.evaluate(async (n) => {
        const st = window.__p.state(), s = st.shift, L = window.__p.layout(), { office, renderer } = window.__p; s.next = 9999; s.chore = 9999;
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const grab = (vis) => { const g = office.guard.root; g.visible = vis; renderer.render(office.scene, office.camera); const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); g.visible = true; return { b, w, h }; };
        let worst = 0;
        for (const side of [-1, 1]) {
          s.side = side; await wait(1000);
          const a = grab(true), z = grab(false), k = a.w / L.W;
          L.mon.forEach((m) => { let hit = 0, all = 0; for (let y = 1; y < m.h; y += 1.5) for (let x = 1; x < m.w; x += 1.5) { const i = ((a.h - 1 - Math.round((m.y + y) * k)) * a.w + Math.round((m.x + x) * k)) * 4; all++; if (Math.abs(a.b[i] - z.b[i]) + Math.abs(a.b[i + 1] - z.b[i + 1]) + Math.abs(a.b[i + 2] - z.b[i + 2]) > 6) hit++; } worst = Math.max(worst, hit / all); });
        }
        const b = L.mon[0], scale = document.getElementById('frame').getBoundingClientRect().width / L.W;
        return { n: s.count, hidden: +(worst * 100).toFixed(1), px: `${Math.round(b.w * scale)}x${Math.round(b.h * scale)}`, right: Math.max(...L.mon.map((m) => m.x + m.w)) <= L.W, cover: { l: [...Array(s.count).keys()].filter((i) => s.hides(i, -1)), r: [...Array(s.count).keys()].filter((i) => s.hides(i, 1)) } };
      }, n);
      const s0 = await read();
      const covered = (s0.side < 0 ? r.cover.l : r.cover.r)[0];
      const t0 = Date.now();
      await tap('mon', covered);
      const heard = await until((s) => s.want === covered, 400);
      const zoomed = await until((s) => s.view === covered && s.zoom <= 0, 4000);
      r.slideMs = Date.now() - t0; r.moved = !!heard && !!zoomed && Math.sign(zoomed.chair) === -Math.sign(s0.side);
      if (n === 1 || n === 6) await shot(`chair-zoom-${n}`);
      await tap('low'); await until((s) => s.view === null && s.lock <= 0, 3000);
      const s1 = await read(), other = (s1.side < 0 ? r.cover.l : r.cover.r)[0];
      await tap('mon', 0); await p.waitForTimeout(80); await tap('mon', other);
      const last = await until((s) => s.view !== null, 4000); r.replaced = last?.view === other;
      await until((s) => s.zoom <= 0, 2000); await tap('low'); await until((s) => s.view === null && s.lock <= 0, 3000);
      await p.evaluate(() => { const s = window.__p.state().shift; Object.assign(s.crew[0], { state: 'cross', at: 3, p: 0.4, dur: 60, route: [3], last: true, turnAt: 0, trail: [] }); });
      await tap('mon', 3); await until((s) => s.view === 3 && s.zoom <= 0, 4000); await tap('big');
      const k = await until((s) => s.kicks === 1 && s.u > 0.02, 2000); r.kick = !!k;
      if (n === 6) await shot('chair-kick-9');
      rows.push(r);
      await p.reload(); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(300);
    }
    console.table(rows.map(({ cover, ...r }) => r));
    pass = rows.every((r) => r.hidden <= 33.4 && r.moved && r.replaced && r.kick && r.right) && !errs.length;
  } else if (mode === 'see') {
    const rows = [];
    for (const n of [...nights].map(Number)) {
      await chip(n); await answer(); await until((s) => s.mode === 'play', 5000);
      const count = await p.evaluate(() => { const { shift: s } = window.__p.state(); s.next = s.chore = 1e9; return s.count; });
      for (let cam = 1; cam < count; cam++) for (const who of [0, 1, 2]) {
        const r = await p.evaluate(async ({ cam, who }) => {
          const s = window.__p.state().shift, L = window.__p.layout(), gl = window.__p.renderer.getContext(), k = gl.drawingBufferWidth / L.W, m = L.mon[cam];
          const x = Math.round((m.x + 6) * k), w = Math.round((m.w - 12) * k), h = Math.round((m.h - 12) * k), y = gl.drawingBufferHeight - Math.round((m.y + 6) * k) - h, buf = new Uint8Array(w * h * 4);
          const next = () => new Promise((r) => requestAnimationFrame(r));
          const grab = async () => { for (let i = 0; i < 7; i++) await next(); const sum = new Float32Array(w * h); const shots = []; for (let i = 0; i < 9; i++) { await next(); s.time = 0; gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); const one = new Float32Array(w * h); let all = 0; for (let j = 0; j < one.length; j++) { one[j] = buf[j * 4] * 0.3 + buf[j * 4 + 1] * 0.59 + buf[j * 4 + 2] * 0.11; all += one[j]; } shots.push([all, one]); } const top = Math.max(...shots.map((q) => q[0])), lit = shots.filter((q) => q[0] > top * 0.96); for (const [, one] of lit) for (let j = 0; j < sum.length; j++) sum[j] += one[j] / lit.length; return sum; };
          const a = s.crew[who], idle = { state: 'idle', at: 0, p: 0, t: 0, route: null, rest: 1e9, actLeft: 1e9 }, out = {};
          Object.assign(a, idle); s.side = s.hides(cam, 1) ? -1 : 1; if (!who) await new Promise((r) => setTimeout(r, 750)); const none = await grab();
          for (const at of [0.02, 0.1, 0.25, 0.5]) { Object.assign(a, { state: 'cross', at: cam, p: at, t: 1, dur: 1e9, route: [cam], leg: 0, last: false, turnAt: 0 }); const on = await grab(); let area = 0, gap = 0; for (let j = 0; j < on.length; j++) { const d = Math.abs(on[j] - none[j]); if (d > 14) { area++; gap += d; } } out[at] = [Math.round(area / k / k), area ? Math.round(gap / area) : 0]; }
          Object.assign(a, idle, { state: 'cross', at: cam, p: 0.08, t: 1, dur: 1e9, route: [cam] });
          return { who: a.who, out };
        }, { cam, who });
        rows.push({ n: count, cam, who: r.who, ...Object.fromEntries(Object.entries(r.out).map(([k, v]) => [k, v.join('px d')])), low: r.out[0.1][0] });
        if (out) { await p.waitForTimeout(60); const [cx, cy] = await spot('mon', cam), b = await p.evaluate((i) => { const l = window.__p.layout(), k = document.getElementById('frame').getBoundingClientRect().width / l.W; return [l.mon[i].w * k, l.mon[i].h * k]; }, cam); await p.screenshot({ path: path.join(out, `see-${n}-${cam}-${r.who}-${W}.png`), clip: { x: cx - b[0] / 2, y: cy - b[1] / 2, width: b[0], height: b[1] } }); }
        await p.evaluate((who) => Object.assign(window.__p.state().shift.crew[who], { state: 'idle', at: 0, p: 0, route: null, rest: 1e9 }), who);
      }
      await p.reload(); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(300);
    }
    console.table(rows); info = { least: Math.min(...rows.map((r) => r.low)) }; pass = info.least >= +(process.env.LEAST || 70) && !errs.length;
  } else if (mode === 'career') {
    const cut = +(process.env.CUT || 0), from = +(process.env.FROM || 1), to = +(process.env.TO || 7), rows = [], text = (q) => p.locator(q).innerText().then((x) => x.replace(/\n+/g, ' / '));
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('nightShift3d.save') || '{}').night);
    const load = async () => { await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400); };
    if (from > 1) { await p.evaluate((night) => localStorage.setItem('nightShift3d.save', JSON.stringify({ night })), from); await p.reload(); await load(); }
    const first = await read(), title = await text('#title');
    pass = first.mode === 'title' && first.night === from && first.count === Math.min(9, from + 3);
    await tap('low'); await p.waitForTimeout(200); await meter();
    for (let n = from; n <= to; n++) {
      const row = { n, monitors: 0, tries: 1 };
      const call = await until((s) => s.mode === 'call' && s.night === n, 3000); row.monitors = call?.count; if (!call) { console.log('NO CALL', n, JSON.stringify(await read())); throw new Error('no call'); }
      if (n > 1 && n < 7) { await p.waitForTimeout(500); row.snowBefore = await p.evaluate((i) => window.__p.office.frames[i].u.snow.value, call.count - 1); await shot(`career-${n}-ring`); }
      await tap('low'); await until((s) => s.call === 'talk', 3000); await p.waitForTimeout(600);
      row.says = await text('#say'); if (n > 1 && n < 7) row.snowAfter = await p.evaluate((i) => window.__p.office.frames[i].u.snow.value, call.count - 1);
      await shot(`career-${n}-talk`); await answer(); await until((s) => s.mode === 'play', 5000);
      if (n === 2) {
        await p.evaluate(() => { const s = window.__p.state().shift; Object.assign(s.crew[0], { state: 'cross', at: 3, p: 0.9, dur: 1, seen: 9, held: 0, route: [3], leg: 0, last: true, turnAt: 0, trail: [{ cam: 3, time: 0 }] }); });
        await until((s) => s.mode === 'out', 5000); await p.waitForTimeout(1100); await tap('big');
        const again = await until((s) => s.mode === 'play' && s.time < 1, 2000); row.lossKeepsNight = again?.night === 2 && await saved() === 2; pass &&= row.lossKeepsNight;
      }
      if (cut) await p.evaluate((x) => { window.__p.state().shift.R.length = Math.min(window.__p.state().shift.R.length, x); }, cut);
      if (n === 7) break;
      const t0 = Date.now();
      while (Date.now() - t0 < 240000 && !errs.length) {
        const s = await read();
        if (s.mode === 'out') { row.tries++; await p.waitForTimeout(1000); await tap('big'); await p.waitForTimeout(200); if (cut) await p.evaluate((x) => { window.__p.state().shift.R.length = x; }, cut); continue; }
        if (s.mode !== 'play') break;
        if (s.view === null && s.want === null && s.lock <= 0) { const hot = s.crew.filter(([, st, i]) => st === 'cross' && !s.cams[i]).sort((a, b) => b[3] - a[3])[0]; if (hot) await tap('mon', hot[2]); }
        else if (s.view !== null && s.zoom <= 0 && s.lock <= 0) await tap(s.crew.some((a) => a[2] === s.view && a[1] === 'cross') ? 'big' : 'low');
        await p.waitForTimeout(60);
      }
      await until((s) => s.mode === 'call', 5000); await tap('low'); await until((s) => s.call === 'talk', 3000); await answer();
      await until((s) => s.mode === 'clear' && s.since > 0.8, 5000); row.card = await text('#card'); row.button = await text('#again'); row.saved = await saved(); await shot(`career-${n}-clear`);
      pass &&= row.monitors === n + 3 && row.saved === n + 1 && (n === 1 || (row.snowBefore === 1 && row.snowAfter < 0.1)); rows.push(row); console.log(JSON.stringify(row));
      if (n === to) break;
      if (n === 3) { await p.reload(); await load(); const s = await read(); row.resumed = `${s.night}/${s.count} ${await text('#title')}`; await shot('career-resume'); pass &&= s.night === 4 && s.count === 7; await tap('low'); await p.waitForTimeout(200); await meter(); }
      else { const q = await spot('low'); const b = await p.locator('#again').boundingBox(); await at(b ? b.x + b.width / 2 : q[0], b ? b.y + b.height / 2 : q[1]); }
    }
    if (to < 7) { info = { title, ...await frames() }; pass = pass && rows.length === to - from + 1 && !errs.length; }
    else {
    const live = await until((s) => s.end === 'live' && s.et > 1.2, 26000), kept = await saved(); await tap('mon', 4);
    const black = await until((s) => s.end === 'black' && s.et > 2.2, 20000), reset = await saved(); await tap('low');
    const back = await until((s) => s.mode === 'title', 2000);
    info = { title, live: !!live, kept, black: !!black, reset, back: back && `${back.night}/${back.count}`, ...await frames() };
    pass = pass && rows.length === 7 - from && live && kept === 7 && reset === 1 && back?.night === 1 && back.count === 4 && !errs.length;
    }
  } else if (mode === 'ending') {
    await chip(7); const talked = await answer();
    await until((s) => s.mode === 'play', 5000); await p.waitForTimeout(3000); await shot('e0-play');
    const live = await until((s) => s.end === 'live' && s.et > 1.2, 26000); await shot('e1-live');
    const c0 = (await read()).chair;
    await tap('mon', 4); await until((s) => s.end === 'raise' && s.et > 1.3, 3000); await shot('e2-raise');
    const stayed = Math.abs((await read()).chair - c0) < 0.01;
    await until((s) => s.end === 'turn' && s.et > 2.7, 6000); await shot('e3-turn');
    await until((s) => s.end === 'stare' && s.et > 1, 8000); await shot('e4-mask');
    await until((s) => s.end === 'black' && s.et > 2.2, 9000); await shot('e5-end');
    await tap('low'); const home = await until((s) => s.mode === 'title', 2000);
    info = { talked, live: !!live, stayed, home: !!home }; pass = live && stayed && home && !errs.length;
  } else {
    await chip(1); const talked = await answer();
    await until((s) => s.mode === 'play', 5000); await meter();
    let lost = null, again = null;
    if (mode === 'lose') { lost = await until((s) => s.mode === 'out', 45000); await p.waitForTimeout(2600); await shot('out'); await tap('low'); await p.waitForTimeout(200); if ((await read()).mode === 'out') await tap('big'); again = await until((s) => s.mode === 'play', 2000); info = { talked, lost: !!lost, again: !!again, ...await frames() }; pass = lost && again && !errs.length; }
    else {
      if (mode === 'full') {
        lost = await until((s) => s.mode === 'out', 60000); await p.waitForTimeout(1600);
        const text = await p.locator('#card').innerText(); await shot('full-out');
        await tap('low'); again = await until((s) => s.mode === 'play' && s.time < 1, 1000);
        info.first = { lost: !!lost, text: text.replace(/\n+/g, ' / '), oneTap: !!again };
      }
      let s, wronged = false, tries = 1; const t0 = Date.now(); const skip = new Map();
      while (Date.now() - t0 < 180000 && !errs.length) {
        s = await read();
        if (s.mode === 'out') { tries++; await p.waitForTimeout(1000); await tap('big'); await p.waitForTimeout(200); continue; }
        if (s.mode !== 'play') break;
        if (s.view === null && s.want === null && s.lock <= 0) {
          const hot = s.crew.filter(([w, st, i]) => ['cross', 'back', 'mop'].includes(st) && !s.cams[i] && (skip.get(i) || 0) < Date.now()).sort((a, b) => (b[1] === 'cross') - (a[1] === 'cross'))[0];
          if (hot) { await shot(`hot-${hot[0]}`); await tap('mon', hot[2]); }
        } else if (s.view !== null && s.zoom <= 0 && s.lock <= 0) {
          const run = s.crew.find((a) => a[2] === s.view && a[1] === 'cross'), sheep = s.crew.find((a) => a[2] === s.view && a[1] === 'mop');
          if (run) { await shot(`near-${run[0]}`); await tap('big'); if (await until((q) => q.u > 0.02, 700)) await shot('kick'); }
          else if (sheep && !wronged) { wronged = true; await tap('big'); await until((q) => q.u > 0.2, 900); await shot('wrong'); await until((q) => q.view === null, 3000); await shot('dark'); }
          else { skip.set(s.view, Date.now() + 2500); await tap('low'); }
        }
        await p.waitForTimeout(70);
      }
      const m = await frames(); const rang = await until((q) => q.mode === 'call', 5000); await p.waitForTimeout(300); await shot('call-end'); const talked2 = await answer(); await p.waitForTimeout(900); await shot('clear');
      const e = await read(); info = { ...info, talked, tries, time: +s.time.toFixed(1), kicks: s.kicks, wrong: s.wrong, rang: !!rang, talked2, end: e.mode, ...m }; pass = rang && e.mode === 'clear' && !errs.length && (mode !== 'full' || (lost && again));
    }
  }
  console.log(pass ? 'PASS' : 'FAIL', mode, `${W}x${H}`, JSON.stringify(info), 'errors', errs.length, errs.slice(0, 3).join(' | '));
  clearTimeout(stop); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { await browser?.close(); console.log('FAIL', mode, W, String(e).slice(0, 500)); process.exit(1); });

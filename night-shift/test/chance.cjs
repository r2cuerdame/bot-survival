const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W = '390', H = '844', parts = 'hit,early,late,twice,zoom,job', out = '', url = '', who = 'raccoon'] = process.argv.slice(2), root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
let browser;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const kill = setTimeout(async () => { console.log('FAIL timeout', W, parts); await browser.close(); process.exit(1); }, 75000);
  const c = await browser.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__nightShiftProbe = (x) => { window.__p = x; }; window.__buzz = []; Navigator.prototype.vibrate = (v) => { window.__buzz.push(v); return true; }; });
  const cdp = await c.newCDPSession(p), at = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const spot = (kind, i = 0) => p.evaluate(([kind, i]) => { const l = window.__p.layout(), f = document.getElementById('frame').getBoundingClientRect(), k = f.width / l.W, r = kind === 'mon' ? l.mon[i] : l[kind]; return [f.left + (r.x + r.w / 2) * k, f.top + (r.y + r.h / 2) * k]; }, [kind, i]);
  const read = () => p.evaluate(() => { const { shift: s, mode, zoomK, impact } = window.__p.state(), c = s.chance; return { mode, zoomK, impact: !!impact, view: s.view, zoom: s.zoomLeft, lock: s.lock, time: s.time, saved: s.saved, job: s.job && { ...s.job }, crew: s.crew.map((a) => [a.who, a.state, a.at, +a.p.toFixed(3), a.t]), chance: c && { step: c.step, t: c.t, tried: c.tried, hit: c.hit, from: c.from, at: c.at } }; });
  const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { const s = await read(); if (fn(s)) return s; await p.waitForTimeout(8); } throw new Error('until ' + fn); };
  const meter = () => p.evaluate(() => { const L = (window.__gaps = []); let last = 0; const go = (t) => { if (last) L.push([t - last, window.__p.state().shift.chance?.step || window.__p.state().mode]); last = t; requestAnimationFrame(go); }; requestAnimationFrame(go); });
  const frames = () => p.evaluate(() => { const g = window.__gaps.slice().sort((a, b) => b[0] - a[0]); return { max: +g[0][0].toFixed(1), in: g[0][1], over50: g.filter((x) => x[0] > 50).length, n: g.length }; });
  const start = async (chip = 'go') => { await p.goto((url || `http://127.0.0.1:${srv.address().port}/night-shift/`) + '?seed=7&qa=1&stage=all'); await p.waitForFunction(() => window.__p, null, { timeout: 30000 }); await p.waitForTimeout(400); const b = await p.locator(`#qa span[data-n="${chip}"]`).boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); await until((s) => s.mode === 'play'); if (chip !== 'chance') await p.evaluate((chip) => { const s = window.__p.state().shift; s.plan = []; s.noise = s.chore = 1e9; if (chip === 'go') s.jobs = []; }, chip); await meter(); };
  const flee = (w = who) => p.evaluate((w) => { const { shift } = window.__p.state(); return shift.flee(w); }, w);
  const when = (u) => p.evaluate((u) => new Promise((ok) => { const go = () => { const { shift } = window.__p.state(), c = shift.chance; if (c?.step === 'pass' && c.t / shift.R.chance.pass >= u) ok(c.t); else requestAnimationFrame(go); }; go(); }), u);
  const mid = () => p.evaluate(() => { const f = document.getElementById('frame').getBoundingClientRect(); return [f.left + f.width * 0.3, f.top + f.height * 0.62]; });
  const info = {}, ok = {};
  const run = { async hit() {
    await start('chance'); const s0 = await until((s) => s.chance); await at(...await mid()); await p.waitForTimeout(120); await at(...await mid()); ok.warnIgnored = !(await read()).chance.tried; await when(0.44); await p.evaluate(() => { window.__buzz = []; }); await at(...await mid()); const s = await until((q) => q.chance?.step === 'scene', 900); info.at = +s.chance.at.toFixed(2);
    const back = await until((q) => !q.chance && q.saved === 1, 5000); ok.hit = back.mode === 'play' && Math.abs(back.time - s0.time) < 0.03 && back.view === null; info.buzz = await p.evaluate(() => window.__buzz.length); ok.home = back.crew.find((a) => a[0] === 'raccoon')[2] === 0;
    await p.waitForTimeout(500); await at(...await spot('mon', 1)); ok.after = !!(await until((q) => q.view === 1 && q.zoom <= 0, 4000)); info.hit = await frames(); await twice();
  }, async early() { await start(); await flee(); await when(0.05); await at(...await mid()); const s = await until((q) => q.chance?.tried, 600); await when(0.5); await at(...await mid()); ok.early = !s.chance.hit && (await until((q) => q.mode === 'out', 2500)).saved === 0; await p.waitForTimeout(700); info.card = (await p.locator('#card').innerText()).replace(/\n+/g, ' / '); info.early = await frames(); if (out) await p.screenshot({ path: path.join(out, `card-${W}.png`) }); },
  async late() { await start(); await flee(); await when(0.74); await at(...await mid()); const s = await until((q) => q.chance?.tried, 600); ok.late = !s.chance.hit && (await until((q) => q.mode === 'out', 2500)).saved === 0; info.late = await frames(); },
  async job() { await start('screen'); const q = await until((s) => s.job?.kind === 'screen', 5000); await p.waitForTimeout(300); await at(...await spot('mon', q.job.screen)); await until((s) => s.view === q.job.screen && s.zoom <= 0, 5000); for (let i = 0; i < 3; i++) { await at(...await spot('big')); await until((s) => s.lock <= 0, 1500); } ok.fixed = !(await read()).job; await flee(); for (let i = 0; i < 5; i++) { await at(...await spot('big')); await p.waitForTimeout(150); } ok.mash = !(await read()).chance.tried; await when(0.44); await at(...await mid()); ok.jobThen = !!(await until((s) => s.saved === 1, 5000)); info.job = await frames(); },
  async zoom() { await start(); await at(...await spot('mon', 1)); await until((s) => s.view === 1 && s.zoom <= 0, 5000); await flee(); const s = await read(); ok.zoomLeft = s.view === null; const w = await when(0.02); const z = await read(); ok.zoomBack = z.zoomK === 0; await when(0.44); await at(...await mid()); ok.zoomThen = !!(await until((q) => q.saved === 1, 5000)); info.zoom = await frames(); } };
  const twice = async () => { await p.waitForTimeout(300); await p.evaluate(() => { const s = window.__p.state().shift; s.back(); const a = s.crew.find((x) => x.who === 'rabbit'); s.plan = []; s.jobs = []; Object.assign(a, { state: 'cross', at: 3, p: 0.97, route: [1, 3], leg: 1, last: true, kind: 'real', leaving: true, stage: 0, stops: [{ p: 0.9, hold: 0 }], seen: 9, mercy: 0, halt: 0, held: 0, guise: false, flip: null, move: null, trail: [{ cam: 1, time: 0 }, { cam: 3, time: 0 }] }); }); let again = false; const s = await until((q) => { again ||= !!q.chance; return q.mode === 'out'; }, 6000); ok.twice = !again && s.saved === 1; };
  run.skip = async () => { await start(); for (const n of [1, 2]) { await flee(); await when(0.44); await at(...await mid()); await until((q) => q.chance?.step === 'scene', 900); await p.waitForTimeout(500); const t = Date.now(); await at(...await mid()); await until((q) => !q.chance, 5000); ok[`skip${n}`] = n === 1 ? Date.now() - t > 1500 : Date.now() - t < 400; await p.waitForTimeout(300); } info.skip = await frames(); };
  run.cover = async () => {
    await start(); info.cover = {}; await flee('rabbit'); await until((s) => s.chance?.step === 'pass', 4000);
    const all = await p.evaluate(async () => {
      const T = await import('three'), { state, chase, renderer, office, layout } = window.__p, { shift: s } = state(), { scene, camera, guard } = office, L = layout(), W = Math.round(L.W), H = Math.round(L.H), out = {};
      s.update = () => {}; await new Promise((r) => setTimeout(r, 900));
      const film = new T.WebGLRenderTarget(W, H, { samples: 0 }), white = new T.MeshBasicMaterial({ color: '#ffffff', fog: false }), black = new T.MeshBasicMaterial({ color: '#000000', fog: false }), n = W * H;
      const shoot = () => { const b = new Uint8Array(n * 4); renderer.setRenderTarget(film); renderer.render(scene, camera); renderer.readRenderTargetPixels(film, 0, 0, W, H, b); renderer.setRenderTarget(null); return b; };
      const lum = (b, i) => b[i * 4] * 0.3 + b[i * 4 + 1] * 0.59 + b[i * 4 + 2] * 0.11, under = (o, a) => { for (; o; o = o.parent) if (o === a) return true; return false; };
      const mask = (body) => { const was = [], bg = scene.background; scene.background = null; scene.traverse((o) => { if (!o.isMesh) return; was.push([o, o.material, o.visible]); const chair = under(o, guard.root) && !under(o, guard.man) && !guard.legs.some((l) => under(o, l)), beast = under(o, body); o.visible = o.visible && (chair || beast); o.material = body.lit === beast ? white : black; }); const b = shoot(); was.forEach(([o, m, v]) => { o.material = m; o.visible = v; }); scene.background = bg; return b; };
      for (const who of ['rabbit', 'raccoon', 'giraffe', 'leopard', 'chameleon']) for (const from of [-1, 1]) {
        const rows = []; let gap = 0, seen = 0;
        for (let k = 0; k <= 110; k++) {
          const t = k / 100; chase.draw(L, { who, from, step: 'pass', t, tried: false }, s.R.chance, 5); const body = scene.children.find((o) => o.isGroup && o.visible && Math.abs(o.position.z - 4.45) < 0.01 && Math.abs(o.scale.x - 0.56) < 0.001);
          if (!body) continue; body.lit = false; const A = mask(body); body.visible = false; const B = mask(body); body.visible = true; let chair = 0, hid = 0; for (let i = 0; i < n; i++) if (B[i * 4] > 128) { chair++; if (A[i * 4] < 128) hid++; } rows.push([t, hid / chair * 100]);
          if (k === 55) { body.lit = true; const M = mask(body), on = shoot(); body.visible = false; const off = shoot(); body.visible = true; let px = 0, d = 0, clear = 0; for (let i = 0; i < n; i++) if (M[i * 4] > 128) { const q = Math.abs(lum(on, i) - lum(off, i)); px++; d += q; if (q > 12) clear++; } gap = d / px; seen = clear / px * 100; }
        }
        out[who + from] = { rows, gap, seen };
      }
      return out;
    });
    for (const [k, { rows, gap, seen }] of Object.entries(all)) { const top = Math.max(...rows.map((r) => r[1])), over = (x) => { const q = rows.filter((r) => r[1] >= x); return q.length ? [q[0][0], q.at(-1)[0]] : null; }; info.cover[k] = { any: over(1), five: over(5), half: over(top / 2), top: +top.toFixed(1), at: rows.find((r) => r[1] === top)[0], gap: +gap.toFixed(1), seen: Math.round(seen) }; const { five, half } = info.cover[k]; ok[k] = five[0] >= 0.25 && five[0] <= 0.35 && five[1] >= 0.62 && five[1] <= 0.8 && half[0] >= 0.325 && half[1] <= 0.75 && top > 20 && gap > 15 && seen > 35; }
  };
  for (const k of parts.split(',')) if (run[k]) await run[k]();
  if (out && parts.includes('look')) {
    await start(); await p.evaluate(() => { const s = window.__p.state().shift; window.__real = s.update; });
    for (const w of who === 'all' ? ['raccoon', 'rabbit', 'giraffe', 'leopard', 'chameleon'] : [who]) {
      await p.evaluate((w) => { const s = window.__p.state().shift; s.update = window.__real; s.saved = 0; s.flee(w); s.take(); s.chance.from = w === 'rabbit' ? 1 : -1; }, w);
      for (const [step, t] of [['warn', 0.9], ['pass', 0.25], ['pass', 0.36], ['pass', 0.55], ['pass', 0.74], ['scene', 0.2], ['scene', 0.45], ['scene', 0.7], ['scene', 0.92], ['scene', 1.15], ['scene', 1.62], ['scene', 1.85], ['scene', 2.1], ['scene', 2.75], ['scene', 2.95]]) {
        await p.evaluate(([step, t]) => { const s = window.__p.state().shift; if (step === 'scene' && s.chance.step !== 'scene') { s.chance.step = 'pass'; s.chance.t = 0.52; s.chance.tried = false; s.chance.tap = -9; s.grab(); s.take(); } Object.assign(s.chance, { step, t: Math.max(0, t - 0.09) }); s.update = (dt) => { s.chance.t = Math.min(t, s.chance.t + dt); s.chair *= 0.7; }; }, [step, t]);
        await p.waitForTimeout(step === 'warn' ? 700 : 260); await p.screenshot({ path: path.join(out, `${w}-${step}-${String(t).padEnd(4, '0')}-${W}.png`) });
      }
      await p.evaluate(() => { const s = window.__p.state().shift; s.update = window.__real; s.chance.t = 9; }); await p.waitForTimeout(400);
    }
  }
  const pass = !errs.length && Object.values(ok).every(Boolean) && Object.values(info).every((x) => !x.over50);
  console.log(pass ? 'PASS' : 'FAIL', `${W}x${H}`, JSON.stringify(ok), JSON.stringify(info), 'errors', errs.length, errs.slice(0, 2).join(' | ')); clearTimeout(kill); await browser.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { console.log('FAIL', W, parts, String(e).slice(0, 400)); await browser?.close(); process.exit(1); });

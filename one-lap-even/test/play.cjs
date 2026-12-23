const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [W, H, mode = 'exact', out = '', url = ''] = process.argv.slice(2);
const each = +(process.env.EACH || 5), measure = process.env.MEASURE, cap = +(process.env.CAP || (['exact', 'key'].includes(mode) ? 200 : mode === 'slip' ? 45 : 16)) * 1000;
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const shift = mode === 'late' ? 0.1 : mode === 'early' ? -0.1 : 0;
let browser;
(async () => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
  const c = await b.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR', ...(process.env.VIDEO ? { recordVideo: { dir: process.env.VIDEO, size: { width: +W, height: +H } } } : {}) });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.addInitScript(() => { window.__oneLapEvenProbe = (x) => { window.__p = x; }; });
  await p.goto(url || `http://127.0.0.1:${srv.address().port}/one-lap-even/`);
  await p.waitForFunction(() => window.__p, null, { timeout: 20000 });
  const shot = async (n) => out && p.screenshot({ path: path.join(out, `${n}-${W}x${H}.png`) });
  await p.waitForTimeout(5200);
  await shot('1-title');
  await p.evaluate(({ shift, each, mode }) => {
    const { game, heard, audio, stage, view, music } = window.__p;
    const L = (window.__log = { gaps: [], drops: [], back: [], peak: 0, taps: 0, jitter: [], flow: [], rows: [], cut: -999, hint: [0, 0, 0], music: music.record() });
    const an = audio.context.createAnalyser(); an.fftSize = 2048;
    audio.bus('music').connect(an);
    const buf = new Float32Array(2048), v = stage.v;
    v.marks = [];
    let last = 0, seen = new Set(), t0 = -1, phase = '', deadT = 0, plan = new Set(), a = 4321;
    const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
    const loop = (now) => {
      if (last) L.gaps.push([now - last, game.state.phase, game.state.bars]);
      last = now;
      an.getFloatTimeDomainData(buf);
      for (const x of buf) L.peak = Math.max(L.peak, Math.abs(x));
      const s = game.state;
      if (s.phase !== phase) {
        if (s.phase === 'drop') L.drops.push([s.rounds.at(-1).n, s.bars, s.total]);
        if (s.phase === 'dead') deadT = now;
        if (phase === 'dead' && s.phase === 'run') L.back.push(Math.round(now - deadT));
        phase = s.phase;
      }
      if (window.__p.mode() === 'play' && view.game === game && s.phase === 'run') {
        const k = game.phaseAt(view.t), n = game.slots();
        L.flow.push([view.t, s.spikes.size, s.cleared, s.bars, s.total, s.stats.falls]);
        const ringR = Math.min(v.R * 0.36, 40 * v.u) * 1.15 + 31 * v.u;
        L.cut = Math.max(L.cut, (v.heart ?? v.cy) + ringR - v.H);
        for (const m of v.marks) if (m.text.length > 6) {
          L.hint[1]++;
          const x = Math.max(m.x - m.w / 2, Math.min(m.x + m.w / 2, v.cx)), y = Math.max(m.y - m.h / 2, Math.min(m.y + m.h / 2, v.cy));
          if (Math.hypot(x - v.cx, y - v.cy) < v.R + 4 * v.u) L.hint[0]++;
          if (m.x - m.w / 2 < 4 || m.x + m.w / 2 > v.W - 4) L.hint[2]++;
        }
        const foot = v.R + stage.ground(v.pos) + (v.hop || 0);
        for (const q of s.spikes.values()) {
          const at = stage.spot(q.slot + 0.414, 14 * v.u), ahead = (((q.slot - s.s0 - k) % n) + n) % n;
          const inside = at[0] > 6 && at[0] < v.W - 6 && at[1] > 0 && at[1] < v.H;
          const over = Math.abs(((v.pos - q.slot - 0.414 + n * 1.5) % n) - n / 2);
          const word = v.marks.some((m) => Math.abs(m.x - at[0]) < m.w / 2 + (ahead < 1.6 ? 24 : 8) * v.u && Math.abs(m.y - at[1]) < m.h / 2 + (ahead < 1.6 ? 24 : 8) * v.u);
          L.rows.push([view.t, q.slot, q.born, +ahead.toFixed(3), inside ? 1 : 0, +over.toFixed(3), +((foot - v.R - stage.ground(q.slot + 0.414)) / v.u - 28.2).toFixed(2), game.layer(q.slot), s.bars, word ? 1 : 0]);
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    const press = () => document.getElementById('stage').dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 300, bubbles: true, cancelable: true }));
    const pump = () => {
      const s = game.state;
      if (s.phase !== 'run') return;
      if (s.t0 !== t0) {
        t0 = s.t0; seen = new Set(); plan = new Set();
        const n = game.slots();
        while (plan.size < Math.min(each, n - s.bars)) { const x = Math.floor(r() * n); if ([...plan].filter((y) => y >> 3 === x >> 3).length < 7) plan.add(x); }
      }
      const t = heard(), k = Math.round(game.phaseAt(t));
      for (const q of [k, k + 1]) {
        if (q < 0 || seen.has(q)) continue;
        const duty = game.duty(q), want = mode === 'mash' || (q < game.slots() && plan.has(game.slotOf(q)) && !s.plan);
        if (!duty && !want) continue;
        if (mode === 'slip' && duty && s.bars > 1 && s.cleared >= 2 && s.stats.falls < 1) { seen.add(q); continue; }
        const due = game.slotTime(q) + (duty ? shift : 0);
        if (t >= due) { seen.add(q); L.taps++; L.jitter.push(Math.round((t - due) * 1000)); press(); }
      }
    };
    const ch = new MessageChannel(); let n = 0;
    ch.port1.onmessage = () => { pump(); setTimeout(() => ch.port2.postMessage(n++), 2); };
    ch.port2.postMessage(0);
  }, { shift, each, mode });
  const st = () => p.evaluate(() => { const s = window.__p.game.state; return { phase: s.phase, bars: s.bars, n: s.rounds?.length, live: s.spikes?.size, done: s.cleared, falls: s.stats?.falls, k: s.t0 ? window.__p.game.phaseAt(window.__p.heard()) : 0, from: s.plan?.from, mode: window.__p.mode() }; });
  if (mode === 'key') await p.keyboard.press('Space'); else await p.touchscreen.tap(W / 2, H * 0.6);
  const t0 = Date.now(), took = new Set();
  while (Date.now() - t0 < cap && !errs.length) {
    const s = await st();
    let want = null;
    if (s.phase === 'run' && s.live >= Math.min(each, 3) && s.done === 0) want = `2-planted-${s.bars}bar`;
    if (s.phase === 'run' && s.live >= 1 && s.done >= 2) want = `3-clearing-${s.bars}bar`;
    if (s.phase === 'drop') want = s.from !== s.bars ? (s.k > 7 ? `4-grown-${s.bars}bar` : s.k > 3 ? `4-growing-${s.bars}bar` : null) : s.k > 2 ? `4-drop-${s.bars}bar` : null;
    if (s.phase === 'dead') want = took.has('7-fall') ? '7-fall-later' : '7-fall';
    if (s.phase === 'run' && s.falls && took.has('7-fall')) want = '8-again';
    if (want && out && !took.has(want)) { took.add(want); await shot(want); }
    if (s.mode === 'result') { await p.waitForTimeout(2000); await shot('6-result'); break; }
    await p.waitForTimeout(40);
  }
  const r = await p.evaluate(() => {
    const L = window.__log, g = L.gaps.map((x) => x[0]).sort((a, b) => a - b), w = L.gaps.filter((x) => x[0] > 50), s = window.__p.game.state;
    const lead = new Map(), pass = [], hid = [0, 0];
    for (const x of L.rows) {
      const lap = Math.ceil((x[2] + 0.001) / (x[8] * 8));
      if (x[3] > 0 && x[3] < x[8] * 8 - 1 && x[2] >= 0) {
        const id = `${x[1]}/${x[2]}/${x[8]}`, e = lead.get(id) || { on: null, bars: x[8] };
        if (!x[4]) e.on = null; else if (e.on === null) e.on = x[0];
        e.ahead = x[3]; e.last = x[0]; lead.set(id, e);
      }
      if (x[4]) { hid[1]++; hid[0] += x[9]; }
      if (x[5] < 0.03) pass.push([x[7], x[6]]);
    }
    const see = {};
    for (const e of lead.values()) if (e.ahead < 0.15 && e.on) (see[e.bars] ??= []).push(e.last + e.ahead * (30 / 108) - e.on);
    L.see = see;
    const M = L.music, bad = [];
    for (let i = 1; i < M.length; i++) for (const n of ['bars', 'key', 'bass', 'voice', 'chord', 'heat']) if (M[i].t - M[i - 1].t < 0.3 && M[i][n] !== M[i - 1][n] && M[i].s16 !== 0) bad.push([n, M[i].s16, M[i].part]);
    const step = M.slice(1).map((m, i) => m.t - M[i].t).filter((d) => d < 0.3 && Math.abs(d - 15 / 108) > 1e-6).length;
    return { drops: L.drops.map((d) => d.join('/')).join(' '), falls: s.stats.falls, back: L.back.slice(0, 5), taps: L.taps, late: Math.max(...L.jitter, 0), musicPeak: +L.peak.toFixed(2), p50: +g[g.length >> 1].toFixed(1), p95: +g[(g.length * 0.95) | 0].toFixed(1), max: +g[g.length - 1].toFixed(1), over50: w.length, seeMin: Object.fromEntries(Object.entries(see).map(([k, x]) => [k, +Math.min(...x).toFixed(2)])), clearance: pass.filter((x) => x[1] > 0).length + '/' + pass.length, wordOverThorn: hid.join('/'), hintOnGround: `${L.hint[0]}/${L.hint[1]}`, hintOffScreen: L.hint[2], ringCutPx: +L.cut.toFixed(1), musicSteps: M.length, musicMidBar: bad.length ? bad.slice(0, 4) : 0, offGrid: step, moods: [...new Set(M.map((m) => `${m.bars}${m.key[1]}${m.bass}${m.voice}`))].join(' '), mode: window.__p.mode() };
  });
  if (measure) fs.writeFileSync(measure, JSON.stringify(await p.evaluate(() => ({ flow: window.__log.flow, gaps: window.__log.gaps, see: window.__log.see }))));
  let again = null;
  if (r.mode === 'result') { await p.touchscreen.tap(W / 2, H * 0.6); await p.waitForTimeout(400); again = (await st()).mode; }
  console.log(`${W}x${H} ${mode} each ${each}`, JSON.stringify(r), 'replay', again, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await c.close(); await b.close(); srv.close();
})().catch(async (e) => { await browser?.close(); console.log('FAIL', String(e).slice(0, 400)); process.exit(1); });

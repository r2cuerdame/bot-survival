const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
(async () => {
  const srv = http.createServer((q, r) => {
    if (q.url === '/blank') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<!doctype html>'); }
    const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0])));
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:${srv.address().port}/blank`);
  const ver = process.argv[2] || 'one-lap-even';
  const rows = await p.evaluate(async (ver) => {
    const base = `/${ver}/js/`;
    const { createGame } = await import(base + 'core.js');
    const { bake, createMusic } = await import(base + 'music.js');
    const { brain, BOTS, rng } = await import(`/${ver}/test/bots.mjs`);
    const { createAudio, tap, hit } = await import('/shared-audio/js/index.js');
    const bank = await bake(), SR = 44100, SEC = 78;
    const mute = bank.hat.constructor && new OfflineAudioContext(1, 1, SR).createBuffer(1, 1, SR);
    async function render(keep, sfx, voice = sfx) {
      const off = new OfflineAudioContext(1, SR * SEC, SR);
      const audio = createAudio({ context: off, theme: 'paper', musicDb: -3, sfxDb: -4, uiDb: -10, latencyKey: 'x' });
      audio.prepare();
      let now = 0;
      const ctx = { get currentTime() { return now; }, createBufferSource: () => off.createBufferSource(), createGain: () => off.createGain() };
      const music = createMusic({ context: ctx, bus: (n) => audio.bus(n) }, Object.fromEntries(Object.entries(bank).map(([k, v]) => [k, keep(k) ? v : mute])));
      const hand = createMusic({ context: ctx, bus: (n) => audio.bus(n) }, voice ? bank : Object.fromEntries(Object.keys(bank).map((k) => [k, mute])));
      const g = createGame(), log = { taps: [], hits: [], kick: [], clap: [] }, r = rng(5).r, think = brain(BOTS['7개씩'], r);
      g.start(1); music.start(g, 1, 0); hand.start(g, 1, 0);
      let base = 1, seen = new Set();
      for (now = 0.9; now < SEC - 1; now += 0.005) {
        music.tick();
        g.advance(now);
        const s = g.state;
        if (s.phase === 'done') break;
        if (s.t0 !== base) { base = s.t0; seen.clear(); }
        const k = Math.round(g.phaseAt(now));
        if (k < 0 || s.phase !== 'run' || seen.has(k) || now < g.slotTime(k)) continue;
        seen.add(k);
        if (!think(g, k)) continue;
        const t = now, out = g.tap(t);
        if (!out) continue;
        if (out.kind === 'plant') { if (sfx) tap(audio, { strong: true, at: t }); hand.sing(out.slot, t, 0.85); log.taps.push(t); }
        if (out.kind === 'clear') { if (sfx) hit(audio, { grade: 'perfect', step: Math.min(12, s.cleared), at: t }); hand.heap(out.slot, t, g.layer(out.slot) + 1); log.hits.push(t); }
      }
      const buf = (await off.startRendering()).getChannelData(0);
      return { buf, log, end: now };
    }
    const N = 2048;
    const power = (x, t, lo, hi) => {
      const re = new Float64Array(N), im = new Float64Array(N), at = Math.round(t * SR);
      for (let i = 0; i < N; i++) re[i] = (x[at + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i + N / 4)) / (N * 1.25)));
      for (let i = 1, j = 0; i < N; i++) { let q = N >> 1; for (; j & q; q >>= 1) j ^= q; j ^= q; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
      for (let l = 2; l <= N; l <<= 1) for (let i = 0; i < N; i += l) for (let k = 0; k < l / 2; k++) {
        const a = (-2 * Math.PI * k) / l, c = Math.cos(a), s = Math.sin(a), u = i + k, w = u + l / 2, x1 = re[w] * c - im[w] * s, y1 = re[w] * s + im[w] * c;
        re[w] = re[u] - x1; im[w] = im[u] - y1; re[u] += x1; im[u] += y1;
      }
      let e = 1e-12;
      for (let i = Math.ceil((lo * N) / SR); i <= (hi * N) / SR; i++) e += re[i] ** 2 + im[i] ** 2;
      return 10 * Math.log10(e);
    };
    const drum = (k) => ['kick', 'clap', 'snare'].includes(k);
    const [kick, clap, rest, bed, press] = await Promise.all([render((k) => k === 'kick'), render((k) => k === 'clap'), render((k) => !drum(k)), render(() => true), render(() => false, true)]);
    const all = await render(() => true, true);
    const cmp = (name, a, b, times, lo, hi) => {
      const d = times.map((t) => power(a.buf, t, lo, hi) - power(b.buf, t, lo, hi)).filter((x) => x > -60).sort((x, y) => x - y);
      return { 소리: name, 대역: `${lo}-${hi}`, 횟수: d.length, '중앙 dB': +d[d.length >> 1].toFixed(1), '나쁜 10% dB': +d[Math.floor(d.length * 0.1)].toFixed(1) };
    };
    const beats = [], backs = [];
    for (let t = 1; t < all.end - 1; t += 60 / 108) { if (power(kick.buf, t, 40, 120) > -20) beats.push(t); if (power(clap.buf, t, 1000, 4000) > -20) backs.push(t); }
    let top = 0;
    for (const x of all.buf) top = Math.max(top, Math.abs(x));
    return { rows: [
      cmp('킥 / 나머지 음악', kick, rest, beats, 40, 120), cmp('클랩 / 나머지 음악', clap, rest, backs, 1000, 4000),
      cmp('심는 점프 / 음악 전체', press, bed, all.log.taps, 1000, 4000), cmp('넘는 점프 / 음악 전체', press, bed, all.log.hits, 1000, 4000),
    ], top, end: all.end };
  }, ver);
  console.log(ver);
  console.table(rows.rows);
  console.log('peak after limiter', rows.top.toFixed(3), 'run', rows.end.toFixed(1), 's');
  await b.close(); srv.close();
})().catch((e) => { console.log('FAIL', String(e).slice(0, 500)); process.exit(1); });

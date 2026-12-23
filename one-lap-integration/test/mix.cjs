const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url))); fs.readFile(f, (e, b) => { r.writeHead(e && !f.endsWith('none.html') ? 404 : 200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(e ? '' : b); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const p = await b.newPage();
  await p.goto(`http://127.0.0.1:${srv.address().port}/one-lap-integration/test/none.html`);
  const { course } = JSON.parse(fs.readFileSync(path.join(__dirname, 'course.json'), 'utf8'));
  const out = await p.evaluate(async (rec) => {
    const { bake, createMusic } = await import('/one-lap-integration/js/music.js');
    const { createTake } = await import('/one-lap-integration/js/take.js');
    const { SLOT } = await import('/one-lap-integration/js/core.js');
    const bank = await bake();
    const SR = 44100, LEAD = 2.5;
    async function render(how, part) {
      const take = createTake(rec.rings);
      const sec = LEAD + (take.state.map.end + 20) * SLOT;
      const c = new OfflineAudioContext(1, Math.ceil(sec * SR), SR);
      let now = 0;
      const fake = { get currentTime() { return now; }, createGain: () => c.createGain(), createBufferSource: () => (part === 'press' && !window.__own ? { connect: (x) => x, playbackRate: {}, start() {}, stop() {}, set buffer(v) {} } : c.createBufferSource()), createBiquadFilter: () => c.createBiquadFilter() };
      const music = createMusic({ context: fake, bus: () => c.destination }, bank);
      take.start(LEAD);
      music.start(take, LEAD, 8, how);
      let i = 0;
      for (now = 0; now < sec; now += 0.02) {
        music.tick();
        const x = take.state.map.thorns[i];
        if (how === 'rec' && x && now >= LEAD + x.k * SLOT) { window.__own = true; if (part !== 'back') music.pressed(x.ring, x.k, x.deg, LEAD + x.k * SLOT); window.__own = false; i++; }
      }
      const f = new OfflineAudioContext(2, c.length, SR), s = f.createBufferSource();
      s.buffer = await c.startRendering();
      const m = f.createChannelMerger(2), hp = f.createBiquadFilter(), lp = f.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1000; lp.type = 'lowpass'; lp.frequency.value = 4000;
      s.connect(m, 0, 0); s.connect(hp).connect(lp).connect(m, 0, 1); m.connect(f.destination); s.start();
      const r = await f.startRendering();
      return { full: r.getChannelData(0), band: r.getChannelData(1), take };
    }
    const db = (d, a, n) => { let e = 0; const i = Math.round(a * SR), m = Math.round(n * SR); for (let j = i; j < i + m; j++) e += d[j] * d[j]; return 10 * Math.log10(e / m + 1e-12); };
    const mine = await render('rec', 'press'), back = await render('rec', 'back'), all = await render('rec', 'all'), full = await render('full'), raw = await render('raw');
    const map = mine.take.state.map;
    const gap = map.thorns.map((x) => db(mine.band, LEAD + x.k * SLOT, 0.12) - db(back.band, LEAD + x.k * SLOT, 0.12)).sort((a, b) => a - b);
    const parts = map.parts.filter((m) => !m.final).map((m) => ({ part: m.rest ? 'rest' : 'ring ' + (m.ring + 1), all: +db(all.full, LEAD + m.k * SLOT, m.len * SLOT).toFixed(1), full: +db(full.full, LEAD + m.k * SLOT, m.len * SLOT).toFixed(1), raw: +db(raw.full, LEAD + m.k * SLOT, m.len * SLOT).toFixed(1), rawBand: +db(raw.band, LEAD + m.k * SLOT, m.len * SLOT).toFixed(1) }));
    const top = (d) => +d.reduce((a, x) => Math.max(a, Math.abs(x)), 0).toFixed(2);
    return { mid: +gap[gap.length >> 1].toFixed(1), low: +gap[Math.floor(gap.length * 0.1)].toFixed(1), parts, peaks: [top(all.full), top(full.full), top(raw.full)] };
  }, course);
  console.log(`jump note over everything else, 1-4 kHz: median ${out.mid} dB, worst tenth ${out.low} dB; peaks rec/full/raw ${out.peaks.join(' ')}`);
  console.table(out.parts);
  await b.close(); srv.close();
})().catch((e) => { console.log('MIX_FAIL', String(e).slice(0, 400)); process.exit(1); });

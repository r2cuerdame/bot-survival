const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '../..');
let browser;
(async () => {
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0];
    if (u === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<!doctype html>'); }
    fs.readFile(path.join(root, path.normalize(u)), (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': 'text/javascript' }); r.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const b = browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
  const p = await b.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  const rows = await p.evaluate(async () => {
    const { createAudio } = await import('/shared-audio/js/index.js');
    const { createSound } = await import('/match-sky/js/sound.js');
    const cases = {
      'launch 3': (s) => s.launch(3, true, 0), 'launch 6': (s) => s.launch(6, true, 0), 'launch 12': (s) => s.launch(12, true, 0),
      'clash 6': (s) => s.clash(6, 0), 'clash 14': (s) => s.clash(14, 0),
      'land 3': (s) => s.land([0, 1, 3], true, 0), 'land 9': (s) => s.land([0, 1, 2, 3, 4, 0, 1, 2, 3], true, 0),
      alarm: (s) => s.alarm(3, true), light: (s) => s.light(3, true), squeeze: (s) => s.squeeze()
    };
    const out = [];
    for (const [name, fire] of Object.entries(cases)) {
      const ctx = new OfflineAudioContext(1, 48000 * 1.5, 48000);
      const real = createAudio({ theme: 'paper', sfxDb: -3, context: ctx, autoSuspend: false });
      real.prepare();
      const audio = { get context() { return ctx; }, ready: true, state: 'running', now: () => 0, bus: real.bus, noise: real.noise, once: () => true };
      fire(createSound(audio));
      const d = (await ctx.startRendering()).getChannelData(0);
      let peak = 0, sum = 0, end = 0;
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); peak = Math.max(peak, a); sum += a * a; if (a > 0.01) end = i; }
      const N = 8192, seg = d.slice(0, N);
      let low = 0, phone = 0, all = 0;
      for (let f = 40; f < 8000; f *= 1.06) {
        let re = 0, im = 0;
        for (let i = 0; i < N; i++) { const w = 2 * Math.PI * f * i / 48000; re += seg[i] * Math.cos(w); im += seg[i] * Math.sin(w); }
        const e = (re * re + im * im) * f; all += e; if (f < 150) low += e; if (f > 700 && f < 5000) phone += e;
      }
      out.push({ name, peak: +peak.toFixed(2), energy: +sum.toFixed(0), ms: Math.round(end / 48), low: +(low / all).toFixed(2), phone: +(phone / all).toFixed(2) });
    }
    return out;
  });
  rows.forEach((r) => console.log(JSON.stringify(r)));
  const by = Object.fromEntries(rows.map((r) => [r.name, r]));
  const pass = !errs.length && rows.every((r) => r.peak > 0.05 && r.peak < 0.9) && by['launch 12'].energy > by['launch 6'].energy && by['launch 6'].energy > by['launch 3'].energy && by['launch 12'].ms > by['launch 3'].ms && by['clash 14'].energy > by['clash 6'].energy && by['land 9'].energy > by['land 3'].energy;
  console.log(pass ? 'SOUND_PASS' : 'SOUND_FAIL', errs.join('|'));
  await b.close(); srv.close(); process.exit(pass ? 0 : 1);
})().catch(async (e) => { await browser?.close(); console.log('SOUND_FAIL', e.message); process.exit(1); });

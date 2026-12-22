import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const url = process.argv[2];
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
await page.goto(url);
await page.waitForSelector('body.ready');
await page.tap('#start');
await page.waitForTimeout(1200);
const out = await page.evaluate(async () => {
  const { sim, sound } = window.stemThief;
  for (const g of sim.guards) g.mode = 'asleep';
  const tap = (node) => {
    const an = sound.ctx.createAnalyser();
    an.fftSize = 1024;
    node.connect(an);
    return an;
  };
  const all = tap(sound.master);
  const lead = tap(sound.stems.lead.room);
  const buf = new Float32Array(1024);
  const power = (an) => {
    an.getFloatTimeDomainData(buf);
    return buf.reduce((n, v) => n + v * v, 0) / buf.length;
  };
  const db = (list) => +(10 * Math.log10(list.reduce((a, b) => a + b, 0) / (list.length || 1) + 1e-12)).toFixed(1);
  let peak = 0;
  const measure = async (sec) => {
    const got = { loud: [], quiet: [], lead: [] };
    const end = performance.now() + sec * 1000;
    while (performance.now() < end) {
      await new Promise((r) => requestAnimationFrame(r));
      const e = power(all);
      for (const v of buf) peak = Math.max(peak, Math.abs(v));
      got.lead.push(power(lead));
      const c = sim.cover;
      if (!c.horn && (c.left < 0.12 || c.span - c.left < 0.35)) continue;
      got[c.loud ? 'loud' : 'quiet'].push(e);
    }
    return { loud: db(got.loud), quiet: got.quiet.length ? db(got.quiet) : null, lead: db(got.lead) };
  };
  const drift = () => {
    const loop = 1263761 / 44100;
    const d = Math.abs(sound.place() - ((sim.beat * (60 / 134) + sound.lag() * sound.rate) % loop));
    return +(Math.min(d, loop - d) * 1000).toFixed(1);
  };
  const r = {};
  r.band = await measure(7.2);
  sim.weight = 3;
  r.heavy = await measure(7.2);
  sim.weight = 0;
  sim.play(sim.horns[0]);
  await new Promise((ok) => setTimeout(ok, 300));
  r.horn = await measure(3.6);
  sim.horns[0].shut = 1;
  sim.until = sim.beat + 3;
  sim.emit('shut', { horn: 'G0', guard: 0 });
  r.fadeStart = await measure(0.4);
  await new Promise((ok) => setTimeout(ok, 450));
  r.fadeEnd = await measure(0.4);
  await new Promise((ok) => setTimeout(ok, 600));
  r.after = await measure(7.2);
  sim.rushBeat = sim.beat;
  await measure(3);
  r.rush = await measure(5.5);
  r.tempo = sim.tempo;
  r.rate = sound.rate;
  r.drift = drift();
  r.peak = +peak.toFixed(3);
  return r;
});
await browser.close();
console.log(JSON.stringify(out, null, 1));
const checks = {
  bandGap: out.band.loud - out.band.quiet >= 6,
  heavyGap: out.heavy.loud - out.heavy.quiet >= 6,
  hornNoQuiet: out.horn.quiet === null && out.horn.lead > -45,
  fades: out.fadeEnd.lead < out.fadeStart.lead - 4,
  goneAfter: out.after.lead < -70,
  bandQuieterAfter: out.after.loud < out.band.loud,
  rushInTime: Math.abs(out.rate - out.tempo) < 0.001 && out.tempo > 1.15 && out.drift < 70,
  audible: out.band.quiet > -75,
};
console.log(checks);
const bad = Object.values(checks).filter((v) => !v).length;
console.log(bad ? 'AUDIO_FAIL' : 'AUDIO_PASS');
process.exit(bad ? 1 : 0);

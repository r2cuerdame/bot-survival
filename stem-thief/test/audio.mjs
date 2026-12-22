import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const url = process.argv[2];
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const measure = async (count) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
  await page.goto(url);
  await page.waitForSelector('body.ready');
  await page.tap('#start');
  await page.waitForFunction(() => Object.keys(window.stemThief.sound.takes).length === 9 && Object.keys(window.stemThief.sound.buffers).length === 3);
  await page.waitForTimeout(600);
  return page.evaluate(async (n) => {
    const { sim, sound } = window.stemThief;
    const core = await import(new URL('js/core.js', location.href).href);
    sim.stolen.push(...core.LOOT.slice(0, n));
    for (const g of sim.guards) g.mode = 'asleep';
    const tap = (node) => {
      const an = sound.ctx.createAnalyser();
      an.fftSize = 1024;
      node.connect(an);
      return { an, buf: new Float32Array(1024) };
    };
    const music = tap(sound.music);
    const sfx = tap(sound.sfx);
    const out = tap(sound.master);
    const power = (t) => {
      t.an.getFloatTimeDomainData(t.buf);
      let e = 0;
      let peak = 0;
      for (const v of t.buf) {
        e += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
      return [e / t.buf.length, peak];
    };
    const played = {};
    const take = sound.take.bind(sound);
    sound.take = (name, ...rest) => {
      played[name.split('_')[0]] = (played[name.split('_')[0]] || 0) + 1;
      take(name, ...rest);
    };
    const sum = { loud: [0, 0], quiet: [0, 0], leak: [0, 0] };
    let peak = 0;
    let last = performance.now();
    let clock = 0;
    const end = last + 14400;
    while (performance.now() < end) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now();
      const c = core.coverAt(sim.music, sim.beat);
      clock += (now - last) / 1000;
      last = now;
      if (c.loud && clock > core.TUNE.stepEvery) {
        clock = 0;
        sound.step(true, sim.stolen);
      }
      const m = power(music)[0];
      const s = power(sfx)[0];
      peak = Math.max(peak, power(out)[1]);
      if (!(c.left > 0.12 && c.span - c.left > 0.3)) continue;
      const k = c.loud ? 'loud' : 'quiet';
      sum[k][0] += m;
      sum[k][1] += 1;
      if (c.loud) {
        sum.leak[0] += s;
        sum.leak[1] += 1;
      }
    }
    const db = ([a, k]) => +(10 * Math.log10(a / k + 1e-12)).toFixed(1);
    return { stolen: n, musicLoud: db(sum.loud), musicQuiet: db(sum.quiet), steps: db(sum.leak), played, peakBeforeLimiter: +peak.toFixed(3) };
  }, count);
};
const rows = await Promise.all([0, 1, 2, 3].map(measure));
await browser.close();
let bad = 0;
for (const r of rows) {
  console.log(JSON.stringify(r));
  if (!(r.musicLoud - r.musicQuiet >= 6)) bad += 1;
  if (!(Math.abs(r.musicLoud - rows[0].musicLoud) <= 1.5)) bad += 1;
  if (Object.keys(r.played).length !== r.stolen) bad += 1;
}
for (let i = 1; i < rows.length; i += 1) if (rows[i].steps <= rows[0].steps) bad += 1;
console.log(bad ? `AUDIO_FAIL ${bad}` : 'AUDIO_PASS');
process.exit(bad ? 1 : 0);

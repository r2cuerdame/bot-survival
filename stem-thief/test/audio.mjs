import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const url = process.argv[2];
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const LOOT = ['clock', 'glasses', 'cage', 'musicbox'];

async function level(stolen, x, z) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForSelector('body.ready');
  await page.tap('#start');
  await page.waitForFunction(() => Object.keys(window.stemThief.sound.takes).length === 10);
  await page.waitForTimeout(600);
  const r = await page.evaluate(async ([list, px, pz]) => {
    const { sim, sound } = window.stemThief;
    sim.stolen = list;
    sim.boxFrom = sim.time - 6;
    for (const g of sim.guards) Object.assign(g, { mode: 'asleep', x: 1.5, z: 18.5, ear: -99 });
    Object.assign(sim.player, { x: px, z: pz });
    await new Promise((done) => setTimeout(done, 700));
    const an = sound.ctx.createAnalyser();
    an.fftSize = 2048;
    const cut = sound.ctx.createBiquadFilter();
    cut.type = 'highpass';
    cut.frequency.value = 400;
    sound.master.connect(cut).connect(an);
    const buf = new Float32Array(2048);
    const sum = { loud: [0, 0], quiet: [0, 0] };
    let peak = 0;
    const end = performance.now() + 7500;
    while (performance.now() < end) {
      await new Promise((next) => requestAnimationFrame(next));
      an.getFloatTimeDomainData(buf);
      const m = sim.music;
      let e = 0;
      for (const v of buf) {
        e += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
      if (m.left < 0.2 || m.span - m.left < 0.5) continue;
      const k = sum[m.loud ? 'loud' : 'quiet'];
      k[0] += e / buf.length;
      k[1] += 1;
    }
    const db = ([a, n]) => +(10 * Math.log10(a / n + 1e-12)).toFixed(1);
    return { loud: db(sum.loud), quiet: db(sum.quiet), peakBeforeLimiter: +peak.toFixed(2) };
  }, [stolen, x, z]);
  await ctx.close();
  return r;
}

const [hall, far, one, all] = await Promise.all([level([], 5.5, 4.5), level([], 5.5, 17.5), level(['clock'], 5.5, 17.5), level(LOOT, 5.5, 17.5)]);
console.log(JSON.stringify({ hall, far, one, all }, null, 1));
const ok = hall.loud - hall.quiet > 12 && hall.loud - far.loud > 10 && one.quiet > far.quiet + 3 && all.quiet > one.quiet + 3 && [hall, far, one, all].every((r) => r.peakBeforeLimiter < 1);
await browser.close();
console.log(ok ? 'AUDIO_PASS' : 'AUDIO_FAIL');
process.exit(ok ? 0 : 1);

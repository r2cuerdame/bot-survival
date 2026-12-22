import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const url = process.argv[2];
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const LOOT = ['candlestick', 'glasses', 'clock', 'musicbox'];

async function level(stage, stolen) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForSelector('body.ready');
  await page.tap(`#stage${stage}`);
  await page.waitForFunction(() => Object.keys(window.stemThief.sound.takes).length === 13 && Object.keys(window.stemThief.sound.buffers).length === 3);
  await page.waitForTimeout(600);
  const r = await page.evaluate(async (list) => {
    const { sim, sound } = window.stemThief;
    const calls = {};
    const play = sound.item.bind(sound);
    sound.item = (kind, action, ...rest) => {
      const src = play(kind, action, ...rest);
      if (src.src) calls[`${kind} ${action}`] = (calls[`${kind} ${action}`] || 0) + 1;
      return src;
    };
    sim.stolen = list;
    sim.boxFrom = sim.time - 5;
    for (const g of sim.guards) Object.assign(g, { mode: 'asleep', x: 1.5, z: 1.5, ear: -99 });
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
    for (const gait of ['walk', 'run']) sound.step(gait, sim, false);
    const db = ([a, n]) => +(10 * Math.log10(a / n + 1e-12)).toFixed(1);
    return { loud: db(sum.loud), quiet: db(sum.quiet), peakBeforeLimiter: +peak.toFixed(2), calls, playing: sim.state };
  }, stolen);
  await ctx.close();
  return r;
}

const [hall, bare, house, one, all] = await Promise.all([level(2, []), level(2, LOOT), level(1, []), level(1, ['clock']), level(1, LOOT)]);
console.log(JSON.stringify({ hall, bare, house, one, all }, null, 1));
const named = ['candlestick run', 'glasses walk', 'glasses run', 'clock tick', 'clock tock', 'musicbox wind', 'musicbox ring'];
const ok = hall.loud - hall.quiet > 12 && hall.loud - house.loud > 15 && one.quiet > house.quiet + 3 && all.quiet > one.quiet + 3
  && named.every((n) => all.calls[n] > 0 && bare.calls[n] > 0) && !Object.keys(house.calls).length && [hall, bare, house, one, all].every((r) => r.peakBeforeLimiter < 1);
await browser.close();
console.log(ok ? 'AUDIO_PASS' : 'AUDIO_FAIL');
process.exit(ok ? 0 : 1);

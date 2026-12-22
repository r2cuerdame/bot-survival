import fs from 'node:fs';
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
const levels = (setup, seconds) => page.evaluate(async ([stolen, sec]) => {
  const { sim, sound } = window.stemThief;
  const core = await import(new URL('js/core.js', location.href).href);
  for (const s of stolen) {
    if (!sim.present[s]) continue;
    sim.present[s] = false;
    sim.stolen.push(s);
  }
  for (const g of sim.guards) g.mode = 'asleep';
  const an = sound.ctx.createAnalyser();
  an.fftSize = 1024;
  sound.master.connect(an);
  const buf = new Float32Array(1024);
  const sum = { loud: [0, 0], quiet: [0, 0] };
  let peak = 0;
  const end = performance.now() + sec * 1000;
  while (performance.now() < end) {
    await new Promise((r) => requestAnimationFrame(r));
    an.getFloatTimeDomainData(buf);
    const c = core.coverAt(sim.present, sim.beat);
    const inside = c.left > 0.12 && c.span - c.left > 0.3;
    let e = 0;
    for (const v of buf) {
      e += v * v;
      peak = Math.max(peak, Math.abs(v));
    }
    if (!inside) continue;
    const k = c.loud ? 'loud' : 'quiet';
    sum[k][0] += e / buf.length;
    sum[k][1] += 1;
  }
  sound.master.disconnect(an);
  const db = ([a, n]) => +(10 * Math.log10(a / n + 1e-12)).toFixed(1);
  return { loud: db(sum.loud), quiet: db(sum.quiet), peakBeforeLimiter: +peak.toFixed(3) };
}, [setup, seconds]);
let bad = 0;
for (const set of [[], ['lead'], ['lead', 'bass'], ['lead', 'bass', 'drums']]) {
  const r = await levels(set, 7.2);
  console.log('stolen', set.length, JSON.stringify(r));
  if (r.loud - r.quiet < 6 || r.quiet < -75) bad += 1;
}
await browser.close();
console.log(bad ? 'AUDIO_FAIL' : 'AUDIO_PASS');

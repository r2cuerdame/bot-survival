import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright');
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
let bad = 0;
const check = (name, ok, info) => {
  console.log(ok ? 'ok  ' : 'FAIL', name, JSON.stringify(info));
  if (!ok) bad += 1;
};
for (const [w, h] of [[390, 844], [320, 568]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
  await page.goto(process.argv[3]);
  await page.waitForSelector('body.ready');
  await page.tap('#start');
  await page.waitForTimeout(300);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const put = (items, x, z, gx, gz) => page.evaluate(([list, px, pz, qx, qz]) => {
    const { sim } = window.stemThief;
    sim.stolen = list;
    sim.boxFrom = sim.time;
    sim.guards.forEach((g, i) => {
      Object.assign(g, { mode: i ? 'asleep' : 'patrol', path: [], wait: 6, ear: 0, eye: 0, lookAt: undefined });
      if (i) Object.assign(g, { x: 1.5, z: 1.5 });
      else Object.assign(g, { x: qx, z: qz, angle: Math.atan2(px - qx, pz - qz) + 0.9 });
    });
    Object.assign(sim.player, { x: px, z: pz, hidden: false, still: 0 });
  }, [items, x, z, gx, gz]);
  const read = () => page.evaluate(() => {
    const { sim, mode } = window.stemThief;
    return { mode, hidden: sim.player.hidden, noise: +sim.player.noise.toFixed(2), eye: +sim.guards[0].eye.toFixed(2), hears: sim.guards[0].hears, x: +sim.player.x.toFixed(2), how: sim.caughtHow };
  });
  await put(['clock'], 3, 18.5, 4.5, 16.5);
  await touch('touchStart', w / 2, h * 0.7);
  for (let i = 0; i < 90 && (await read()).x > 1.62; i += 1) {
    await touch('touchMove', w / 2 - 22, h * 0.7);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd');
  await page.waitForTimeout(700);
  const inside = await read();
  await page.evaluate(() => {
    const g = window.stemThief.sim.guards[0];
    g.angle = Math.atan2(1.5 - g.x, 18.5 - g.z);
    g.wait = 1.2;
  });
  await page.waitForTimeout(900);
  const lit = await read();
  await page.screenshot({ path: `${out}/${w}_hidden.png` });
  check(`${w} curtain blocks the light`, inside.hidden && lit.hidden && lit.eye === 0 && lit.mode === 'play' && !lit.hears, { inside, lit });
  await put(['clock', 'glasses', 'cage', 'musicbox'], 1.5, 18.5, 2.5, 18.5);
  await page.waitForFunction(() => window.stemThief.mode === 'caught', null, { timeout: 15000 }).catch(() => {});
  const found = await read();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${w}_found.png` });
  check(`${w} heavy bag leaks through the curtain`, found.mode === 'caught' && found.how === 'found', found);
  check(`${w} errors`, errors.length === 0, errors);
  await ctx.close();
}
await browser.close();
console.log(bad ? 'HIDE_FAIL' : 'HIDE_PASS');
process.exit(bad ? 1 : 0);

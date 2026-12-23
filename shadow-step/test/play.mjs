import { createRequire } from 'node:module';
import { hand } from './hand.mjs';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const live = process.argv[2];
const tag = live ? 'live' : 'local';
const server = live ? null : await serve(8932);
const url = live || 'http://127.0.0.1:8932/';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
const sizes = [[390, 844], [320, 568], [412, 915]];
const run = async ([w, h], shots) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  const bad = [];
  p.on('pageerror', (e) => bad.push(e.message));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bad.push(`${m.type()} ${m.text()}`); });
  p.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  p.on('requestfailed', (r) => bad.push(`failed ${r.url()}`));
  await p.goto(url);
  await p.waitForFunction(() => window.__shadowStep, null, { timeout: 20000 });
  const cdp = await c.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await p.waitForTimeout(800);
  const began = Date.now();
  const clears = [];
  let stage = -1;
  let down = false;
  let fx = w / 2;
  let fy = h * 0.8;
  let shot = 0;
  let strokes = 0;
  for (;;) {
    const s = await p.evaluate(() => window.__shadowStep.state);
    if (s.stage !== stage) { stage = s.stage; clears.push({ stage: stage + 1, at: (Date.now() - began) / 1000 }); }
    if (shots && Date.now() - began > shot * 1500) await p.screenshot({ path: `test/out/${tag}-${w}-${String(shot++).padStart(2, '0')}.png` });
    if (s.ended || Date.now() - began > 60000) { clears.push({ ended: s.ended, at: (Date.now() - began) / 1000 }); break; }
    if (s.done) { if (down) { await touch('touchEnd'); down = false; } await p.waitForTimeout(80); continue; }
    const goal = hand(s.stage, s);
    const [a, d] = await p.evaluate(([g, t]) => [window.__shadowStep.screen(...t), window.__shadowStep.screen(...g)], [goal, s.target]);
    const dx = d[0] - a[0];
    const dy = d[1] - a[1];
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      const k = Math.min(1, 9 / len);
      if (down && (fx + dx * k < 6 || fx + dx * k > w - 6 || fy + dy * k < h * 0.45 || fy + dy * k > h - 6)) { await touch('touchEnd'); down = false; }
      if (!down) { fx = dx > 0 ? w * 0.25 : w * 0.75; fy = dy > 0 ? h * 0.6 : h * 0.9; await touch('touchStart', fx, fy); down = true; strokes++; }
      fx += dx * k; fy += dy * k;
      await touch('touchMove', fx, fy);
    }
    await p.waitForTimeout(16);
  }
  if (down) await touch('touchEnd');
  await p.waitForTimeout(700);
  if (shots) await p.screenshot({ path: `test/out/${tag}-${w}-end.png` });
  const gaps = (await p.evaluate(() => window.__shadowStep.frames())).slice(5).sort((x, y) => x - y);
  await p.locator('#replay').tap();
  await p.waitForTimeout(200);
  const replay = await p.evaluate(() => window.__shadowStep.state.stage === 0 && !window.__shadowStep.state.ended);
  await p.locator('#sound').tap();
  const off = await p.evaluate(() => document.getElementById('sound').className === 'off');
  await p.locator('#again').tap();
  await c.close();
  return { size: `${w}x${h}`, cleared: clears.at(-1).ended, clears, strokes, replay, off, errors: bad, ...(shots ? {} : { p50: gaps[gaps.length >> 1], p99: gaps[Math.floor(gaps.length * 0.99)] }) };
};
const out = await Promise.all(sizes.map((s, i) => run(s, i < 2)));
out.forEach((o) => console.log(JSON.stringify(o)));
console.log(out.every((o) => o.cleared && o.replay && o.off && !o.errors.length) ? 'PASS' : 'FAIL');
await b.close();
server?.close();

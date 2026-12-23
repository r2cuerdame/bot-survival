import { createRequire } from 'node:module';
import { hand } from './hand.mjs';
const { webkit, devices } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const b = await webkit.launch({ headless: true });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
const p = await c.newPage();
const bad = [];
p.on('pageerror', (e) => bad.push(e.message));
p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) bad.push(m.text().slice(0, 200)); });
await p.goto(process.argv[2]);
await p.waitForFunction(() => window.__shadowStep, null, { timeout: 20000 });
const start = Date.now();
let s;
let down = false;
let x = 195;
let y = 520;
const seen = new Set();
while (Date.now() - start < 75000) {
  s = await p.evaluate(() => window.__shadowStep.state);
  if (!seen.has(s.stage)) { seen.add(s.stage); console.log('stage', s.stage + 1, ((Date.now() - start) / 1000).toFixed(1)); }
  if (s.ended) break;
  if (s.done) { if (down) { await p.mouse.up(); down = false; } await p.waitForTimeout(100); continue; }
  const [a, d] = await p.evaluate(([g, t]) => [window.__shadowStep.screen(...t), window.__shadowStep.screen(...g)], [hand(s.stage, s), s.target]);
  const dx = d[0] - a[0];
  const dy = d[1] - a[1];
  const k = Math.min(1, 9 / Math.max(1e-6, Math.hypot(dx, dy)));
  if (Math.hypot(dx, dy) > 1) {
    if (down && (x + dx * k < 6 || x + dx * k > 384 || y + dy * k < 300 || y + dy * k > 655)) { await p.mouse.up(); down = false; }
    if (!down) { x = dx > 0 ? 100 : 290; y = dy > 0 ? 400 : 600; await p.mouse.move(x, y); await p.mouse.down(); down = true; }
    x += dx * k; y += dy * k;
    await p.mouse.move(x, y);
  }
  await p.waitForTimeout(16);
}
await p.screenshot({ path: 'test/out/webkit-end.png' });
console.log(s.ended ? 'WEBKIT CLEAR' : 'WEBKIT NOT CLEAR', ((Date.now() - start) / 1000).toFixed(1), JSON.stringify(bad));
await b.close();

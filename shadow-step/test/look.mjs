import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const server = await serve(8931);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--enable-gpu'] });
await Promise.all([[390, 844, 1], [390, 844, 2], [390, 844, 3], [320, 568, 3]].map(async ([w, h, n]) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => console.log(m.type(), m.text()));
  await p.goto(`http://127.0.0.1:8931/?stage=${n}`);
  await p.waitForTimeout(2600);
  await p.screenshot({ path: `test/out/look-${w}-${n}.png` });
}));
await b.close(); server.close();

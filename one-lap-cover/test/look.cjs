const path = require('node:path');
const { serve, launch } = require('./serve.cjs');
const [out] = process.argv.slice(2);
(async () => {
  const s = await serve(), b = await launch();
  try {
    for (const [width, height] of [[390, 844], [320, 568], [390, 664], [844, 390], [1280, 800]]) {
      const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true })).newPage();
      p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
      const shot = (n) => p.screenshot({ path: path.join(out, `${width}x${height}-${n}.png`) });
      await p.goto(s.url);
      await p.waitForSelector('main[data-ready]');
      await shot('0blank');
      await p.tap('[data-word=rabbit]');
      await p.tap('[data-slot=center] .place');
      await p.tap('[data-word=moonlight]');
      await p.waitForTimeout(400);
      await shot('1held');
      await p.tap('[data-slot=border] .place');
      await p.tap('[data-word=strawberry]');
      await p.tap('[data-slot=background] .place');
      await p.waitForTimeout(400);
      await shot('2full');
      await p.tap('.done');
      await p.waitForTimeout(1200);
      await shot('3done');
      await p.close();
    }
  } finally { await b.close(); s.close(); }
})();

const path = require('node:path');
const { serve, launch } = require('./serve.cjs');
const [out, list, px = '640', cols = '3'] = process.argv.slice(2);
(async () => {
  const s = await serve(), b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: +px * +cols + 10 * (+cols + 1), height: 600 } });
    p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
    await p.goto(`${s.url}all.html?words=strawberry`);
    await p.waitForFunction(() => window.__sheet);
    await p.evaluate(async ({ list, px }) => {
      const { drawCover } = await import('./js/cover.js');
      await document.fonts.load('40px Jua', '가');
      document.body.innerHTML = '';
      document.body.style.cssText = 'padding:10px;display:flex;flex-wrap:wrap;gap:10px;line-height:0';
      for (const t of list.split(',')) {
        const [border, center, background] = t.split('.').map((x) => (x === '-' ? null : x));
        const c = document.createElement('canvas');
        c.width = c.height = px;
        drawCover(c, { border, center, background });
        document.body.append(c);
      }
    }, { list, px: +px });
    await p.screenshot({ path: path.resolve(out), fullPage: true, type: 'jpeg', quality: 90 });
  } finally { await b.close(); s.close(); }
})();

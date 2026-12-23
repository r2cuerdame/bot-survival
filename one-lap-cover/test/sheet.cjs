const path = require('node:path');
const { serve, launch } = require('./serve.cjs');
const [out, words = '', px = '104', width = '1180'] = process.argv.slice(2);
(async () => {
  const s = await serve(), b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: +width, height: 900 } });
    p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
    await p.goto(`${s.url}all.html?px=${px}${words ? '&words=' + words : ''}`);
    await p.waitForFunction(() => window.__sheet, null, { timeout: 120000 });
    console.log(await p.evaluate(() => window.__sheet));
    await p.screenshot({ path: path.resolve(out), fullPage: true, type: 'jpeg', quality: 88 });
  } finally { await b.close(); s.close(); }
})();

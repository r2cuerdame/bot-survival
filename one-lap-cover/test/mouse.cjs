const { serve, launch } = require('./serve.cjs');
const live = process.argv[2];
(async () => {
  const s = live ? null : await serve(), b = await launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.setDefaultTimeout(5000);
    await p.goto(live || s.url);
    await p.waitForSelector('main[data-ready]');
    const mid = async (q, u = 0.5, v = 0.5) => { const r = await p.locator(q).boundingBox(); return [r.x + r.width * u, r.y + r.height * v]; };
    await p.mouse.move(...(await mid('[data-word=strawberry]')));
    await p.mouse.down();
    await p.mouse.move(...(await mid('.cover', 0.5, 0.5)), { steps: 6 });
    await p.mouse.up();
    await p.click('[data-word=hill]');
    await p.click('[data-slot=background] .place');
    const got = await p.evaluate(() => localStorage.getItem('one-lap-cover/1'));
    await p.click('.done');
    await p.waitForTimeout(500);
    const open = await p.locator('main.finished').count();
    const pass = got === '{"words":{"border":null,"center":"strawberry","background":"hill"},"finished":false}' && open === 1;
    console.log('mouse', pass ? 'ok' : 'FAIL ' + got + open);
    if (!pass) process.exitCode = 1;
  } finally { await b.close(); s?.close(); }
})();

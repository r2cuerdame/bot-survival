const PW = require(process.env.PLAYWRIGHT || 'playwright'), { serve, open } = require('./serve.cjs');
const out = process.argv[2], w = +(process.argv[3] || 390), h = +(process.argv[4] || 844), nap = (m) => new Promise((r) => setTimeout(r, m));
setTimeout(() => { console.log('LOOK_FAIL time'); process.exit(4); }, 100000).unref();
(async () => {
  const [s, url] = await serve(), { b, p, errs } = await open(PW, { w, h });
  await p.goto(url + '?qa=1'); await p.waitForFunction(() => window.__bell); await nap(3200);
  await p.screenshot({ path: `${out}/${w}-0title.png` });
  const scene = async (n, act, prep, ms = 0) => {
    await p.evaluate(([act, prep, ms]) => {
      const B = __bell; B.start(act); const g = B.g; g.rand = (() => { let q = 5; return () => (q = q * 16807 % 2147483647) / 2147483647; })();
      if (g.state !== 'play') { g.owed = 0; g.wantPick = false; }
      window.__spin = (sec, r = 0.55) => { const g = B.g; if (!g.held) g.press(); const cx = g.hero.tx, cy = g.hero.ty; for (let i = 0; i < sec * 120; i++) { const a = i / 120 * 9; g.move(cx + Math.cos(a) * r - g.hero.tx, cy + Math.sin(a) * r - g.hero.ty); g.step(); if (i % 2) { const e = g.events; g.events = []; e.forEach((x) => B.view.event(x, g)); B.view.draw(g, 1 / 60, 1 / 60); } } };
      new Function('g', 'B', prep)(g, B);
    }, [act, prep, ms]); await nap(ms); await p.screenshot({ path: `${out}/${w}-${n}.png` });
  };
  await scene('1swing', 0, "g.nextWave=0; __spin(4.6); ", 30);
  await scene('2pots', 0, "g.nextWave=99; for(let i=0;i<3;i++) g.spawn('pot',(i-1)*2,-2.5); for(let i=0;i<6;i++) g.spawn('imp',(i-2.5)*1.2,-4); g.hero.ty=3; __spin(1.4); g.release(); for(let i=0;i<16;i++) g.step();", 20);
  await scene('3blast', 0, "g.nextWave=99; g.spawn('bomb',0.3,1.2,{st:'walk'}); for(let i=0;i<9;i++) g.spawn('imp',(i%3-1)*0.8,-1.2-(i/3|0)*0.7,{st:'walk'}); __spin(1.2);", 60);
  await scene('4boss0', 0, "g.nextWave=99; g.callBoss(); g.boss.y=-3; g.boss.st='walk'; g.boss.cd=0.9; __spin(1.5);", 60);
  await scene('5act1', 1, "g.wantPick=false; g.owed=0; g.nextWave=99; g.spawn('ram',2,-4,{st:'walk',cd:0.3}); g.spawn('leech',-3,-2); for(let i=0;i<7;i++) g.spawn('imp',(i-3),-5); __spin(1.0);", 60);
  await scene('6boss1', 1, "g.wantPick=false; g.owed=0; g.nextWave=99; g.callBoss(); g.boss.y=-3; g.boss.st='walk'; g.boss.cd=0.3; __spin(1.1);", 60);
  await scene('7act2', 2, "g.wantPick=false; g.owed=0; g.nextWave=99; g.gifts={fire:2,twin:2,heavy:1}; g.spawn('toss',-2,-4,{st:'walk',cd:0.2}); g.spawn('toss',2,-4,{st:'walk',cd:0.4}); for(let i=0;i<8;i++) g.spawn('imp',(i-3.5),-3); __spin(1.5);", 60);
  await scene('8boss2', 2, "g.wantPick=false; g.owed=0; g.nextWave=99; g.callBoss(); g.boss.y=-3; g.boss.st='walk'; g.boss.cd=0.4; __spin(1.0);", 60);
  await scene('9pick', 0, "g.gifts={long:1}; g.wantPick=true; g.step();", 500);
  await scene('Awin', 2, "g.wantPick=false; g.owed=0; g.nextWave=99; g.callBoss(); g.boss.y=-2; g.boss.st='kneel'; g.boss.stun=999; g.state='last'; g.hero.ty=2; __spin(0.8); g.finish();", 3300);
  await p.evaluate(() => { __bell.start(0); __bell.g.hero.hp = 1; __bell.g.hurtHero(0, 0); }); await nap(2600); await p.screenshot({ path: `${out}/${w}-Bend.png` });
  const info = await p.evaluate(() => __bell.view.r.info.render.calls + ' calls ' + __bell.view.r.info.render.triangles + ' tris');
  console.log(info, JSON.stringify([...new Set(errs)].slice(0, 8), null, 1)); await b.close(); s.close();
})().catch((e) => { console.log('LOOK_FAIL', e.message); process.exit(1); });

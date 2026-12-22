import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const shots = process.env.SHOTS ? resolve(process.env.SHOTS) : fileURLToPath(new URL('../check/', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const SIZES = [[320, 568], [390, 844]];
const PACE = Number(process.env.PACE || 380);

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
  try {
    if (!file.startsWith(root + sep)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/ember-workshop/`;

async function play([width, height], ending) {
  const profile = await mkdtemp(join(tmpdir(), 'ember-workshop-'));
  const context = await chromium.launchPersistentContext(profile, {
    headless: true,
    args: ['--mute-audio'],
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
  });
  const problems = [];
  const steps = [];
  try {
    const page = context.pages()[0];
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()}: ${r.url()}`));

    const snap = () => page.evaluate(() => window.emberWorkshop.snapshot());
    const touch = (p) => page.touchscreen.tap(p.x, p.y);
    const wait = (ms) => page.waitForTimeout(ms);
    const until = async (what, test, ms = 8000) => {
      const end = Date.now() + ms;
      for (;;) {
        const s = await snap();
        if (test(s)) return s;
        if (Date.now() > end) throw new Error(`${width}x${height} timed out: ${what} ${JSON.stringify(s)}`);
        await wait(40);
      }
    };
    const shoot = (name) => page.screenshot({ type: 'jpeg', quality: 84, path: join(shots, `${name}-${width}x${height}.jpg`) });
    const tapUntil = async (what, where, test, max = 12) => {
      for (let i = 0; i < max; i++) {
        const s = await snap();
        if (test(s)) return s;
        await touch(s.at[where]);
        await wait(PACE);
      }
      return until(what, test);
    };
    const start = ({ restarts, pointer, ...s }) => s;
    const done = (name, s) => steps.push(`${name}@${s.clock.toFixed(1)}s`);

    await page.goto(url);
    await page.waitForSelector('#stage.lit');
    await wait(500);
    const initial = await snap();
    assert.equal(initial.phase, 'ready');
    assert.equal(initial.clock, 0);
    assert.deepEqual([initial.iron, initial.ember, initial.key, initial.gate], ['inside', 'inside', 'none', 'locked']);
    const fits = await page.evaluate(() => {
      const b = document.getElementById('stage').getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
    });
    assert.ok(fits, 'stage fits the viewport');
    const again = async () => {
      const b = await page.locator('#again').boundingBox();
      assert.ok(b.height >= 44 && b.y + b.height <= height && b.x >= 0 && b.x + b.width <= width, 'restart button is reachable');
      await touch({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
      await page.waitForSelector('#result', { state: 'hidden' });
      await wait(400);
      const s = await snap();
      assert.deepEqual(start(s), start(initial), 'restart returns the initial state');
      return s;
    };
    if (ending === 'out') {
      for (let i = 0; i < 120 && (await snap()).phase !== 'out'; i++) {
        await touch((await snap()).at.enemy);
        await wait(200);
      }
      const out = await snap();
      assert.equal(out.phase, 'out', 'ignoring every warning puts the ember out');
      assert.equal(out.hero.hp, 0);
      await page.waitForSelector('#result[data-kind="out"]:not([hidden])');
      await wait(500);
      await shoot('8-out');
      assert.equal((await again()).restarts, 1);
      steps.push('out → relight = initial state');
      assert.deepEqual(problems, []);
      return { size: `${width}x${height}`, run: ending, result: 'PASS', steps, problems };
    }
    await shoot('1-start');

    const fight = async () => {
      let shell = false;
      for (let i = 0; i < 200; i++) {
        const s = await snap();
        if (!s.enemy.alive) return s;
        if (!shell && s.enemy.shell === 0) {
          shell = true;
          assert.notEqual(s.iron, 'inside', 'iron leaves the enemy with its shell');
          assert.equal(s.ember, 'inside', 'ember stays in the core until defeat');
          done('shell broken', s);
        }
        if (s.enemy.state === 'wind' || s.enemy.state === 'slam') {
          await touch(s.at.safe);
          if (i > 2 && !fight.shot) {
            fight.shot = true;
            await wait(250);
            await shoot('2-dodge');
          }
          await until('slam ends', (n) => n.enemy.state !== 'wind' && n.enemy.state !== 'slam');
        } else await touch(s.at.enemy);
        await wait(PACE);
      }
      throw new Error('enemy never fell');
    };

    await touch(initial.at.enemy);
    const first = await until('first strike', (s) => s.enemy.shell < initial.enemy.shell);
    assert.equal(first.pointer, 'touch');
    done('first hit', first);
    const fallen = await fight();
    done('defeat', fallen);
    assert.ok(fallen.hero.hp > 0);

    const dropped = await until('both drops', (s) => ['floor', 'held'].includes(s.iron) && ['floor', 'held'].includes(s.ember));
    await shoot('3-drops');
    if (dropped.iron === 'floor' && dropped.ember === 'floor') {
      await touch(dropped.at.gate);
      await wait(1700);
      assert.equal((await snap()).gate, 'locked', 'gate stays shut without the key');
    }
    for (const name of ['iron', 'ember']) await tapUntil(`take ${name}`, name, (s) => s[name] === 'held', 6);
    const carrying = await snap();
    assert.deepEqual([...carrying.hero.held].sort(), ['ember', 'iron']);
    done('both materials', carrying);

    await tapUntil('first piece placed', 'forge', (s) => s.hero.held.length === 1, 8);
    assert.equal((await snap()).key, 'none', 'one piece makes no key');
    await tapUntil('second piece placed', 'forge', (s) => s.hero.held.length === 0, 8);
    const joined = await until('pieces slide together', (s) => s.joined === 1);
    assert.equal(joined.strikes, 0);
    await wait(700);
    await shoot('4-fusion-a-placed');
    for (let n = 1; n <= 5; n++) {
      await touch((await snap()).at.forge);
      const s = await until(`strike ${n}`, (q) => q.strikes === n);
      await wait(PACE);
      if (n === 2) await shoot('4-fusion-b-melting');
      if (n === 5) done('fused', s);
    }
    const made = await until('key ready', (s) => s.key === 'ready');
    assert.deepEqual([made.iron, made.ember], ['fused', 'fused']);
    await wait(900);
    await shoot('4-fusion-c-key');

    await tapUntil('key taken', 'forge', (s) => s.key === 'held', 4);
    await tapUntil('gate unlocks', 'gate', (s) => s.gate !== 'locked', 8);
    const open = await until('gate open', (s) => s.gate === 'open');
    done('gate open', open);
    await wait(500);
    await shoot('5-gate-open');
    await tapUntil('leaving', 'gate', (s) => s.phase === 'clear', 8);
    const clear = await until('clear', (s) => s.phase === 'clear');
    done('clear', clear);
    await page.waitForSelector('#result[data-kind="clear"]:not([hidden])');
    await wait(900);
    await shoot('6-clear');

    const fresh = await again();
    assert.equal(fresh.restarts, 1);
    await shoot('7-restart');
    steps.push('restart = initial state');

    assert.deepEqual(problems, []);
    return { size: `${width}x${height}`, run: ending, result: 'PASS', hp: clear.hero.hp, steps, problems };
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

const jobs = SIZES.flatMap((size) => ['clear', 'out'].map((ending) => play(size, ending)));
const settled = await Promise.allSettled(jobs);
const report = settled.map((r) => (r.status === 'fulfilled' ? r.value : { result: 'FAIL', error: String(r.reason) }));
const failed = settled.some((r) => r.status === 'rejected');
server.closeAllConnections();
await new Promise((ok) => server.close(ok));
console.log(JSON.stringify(report, null, 2));
if (!failed) await writeFile(join(shots, 'result.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(failed ? 'EMBER_WORKSHOP_FAIL' : 'EMBER_WORKSHOP_PASS');
process.exitCode = failed ? 1 : 0;

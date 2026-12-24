const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

const [live, output] = process.argv.slice(2);
const root = path.resolve(__dirname, '../..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const SLOT = 30 / 108;
const charges = [41, 85, 95];

async function checkChart() {
  const { AIR, REACH, SLOT: slot } = await import('../js/core.js');
  const { createSong, createTake, layout } = await import('../js/record/course.js');
  const { CHARGE_AIR, CHARGE_LEAD, MIN_HOLD, comparison, markCharges } = await import('../js/record/mixed.js');
  assert.equal(slot, SLOT);
  const plain = layout(comparison.rounds, comparison.rules);
  const mixed = layout(comparison.rounds, comparison.rules);
  markCharges(mixed);
  const normalSong = createSong(plain), mixedSong = createSong(mixed);
  for (let k = 0; k < plain.end; k += 0.5) {
    assert.deepEqual(mixedSong.where(k * slot), normalSong.where(k * slot));
    assert.deepEqual(mixedSong.state.spikes, normalSong.state.spikes);
  }
  let before = Infinity, after = Infinity;
  for (const [i, thorn] of mixed.thorns.entries()) {
    if (!thorn.charge) continue;
    const prev = mixed.thorns[i - 1], next = mixed.thorns[i + 1];
    assert.ok(!prev.charge && !next?.charge);
    before = Math.min(before, (thorn.k - prev.k) * slot - CHARGE_LEAD - REACH - AIR);
    if (next) after = Math.min(after, (next.k - thorn.k) * slot - CHARGE_AIR - 2 * REACH);
  }
  assert.ok(before > 0.5 && after > 0.8);
  const target = charges[0] * slot;
  for (const [down, up, why] of [[-0.32, -0.30, 'hold'], [-0.51, -0.22, 'releaseEarly'], [-0.44, 0.095, 'releaseLate']]) {
    const take = createTake(mixed);
    take.start(0);
    for (const thorn of mixed.thorns.filter(({ k }) => k < charges[0])) take.tap(thorn.k * slot);
    take.tap(target + down);
    take.release(target + up);
    assert.equal(take.state.why, why);
  }
  console.log(JSON.stringify({ chargeWindowMs: Math.round((CHARGE_LEAD - REACH - MIN_HOLD) * 1000),
    previousLandingBeforeChargeMs: Math.round(before * 1000), chargeLandingBeforeNextInputMs: Math.round(after * 1000) }));
}

async function run(browser, url, width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR',
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => { if (!response.ok()) errors.push(`${response.status()} ${response.url()}`); });
  if (live && process.env.LOCAL_AUDIO) {
    await page.route(/\/(?:shared-audio\/js\/[^/]+|js\/music)\.js$/, (route) => {
      const name = new URL(route.request().url()).pathname.slice(1);
      return route.fulfill({ path: path.join(root, name.startsWith('shared-audio/') ? name : `one-lap-cut/${name}`) });
    });
  }
  await page.addInitScript(() => {
    window.__oneLapCutProbe = (probe) => { window.__p = probe; };
    window.__touch = [];
    for (const name of ['pointerdown', 'pointerup', 'pointercancel']) {
      addEventListener(name, (e) => {
        if (e.isTrusted && e.pointerType === 'touch') window.__touch.push(name);
      }, true);
    }
  });

  const touch = (type) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchStart' ? [{ x: width / 2, y: height * 0.6 }] : [],
  });
  const tap = async () => { await touch('touchStart'); await touch('touchEnd'); };
  const phase = (name) => page.waitForFunction((goal) => window.__p?.cutter.phase === goal, name);
  const at = (seconds) => page.waitForFunction((offset) => {
    const { cutter, heard } = window.__p;
    return heard() >= cutter.probe().take.state.origin + offset;
  }, seconds, { polling: 5, timeout: 18000 });
  const shot = async (name) => output && page.screenshot({ path: path.join(output, `${width}-${name}.png`), scale: 'css' });
  const read = () => page.evaluate(() => {
    const { take, scene, view } = window.__p.cutter.probe();
    const { phase, origin, taps, met, heldAt, why, failK } = take.state;
    return { phase, origin, taps, met: [...met.keys()], heldAt, why, failK,
      air: scene.state.jumpAir, height: scene.state.jumpHeight, charge: view.charge };
  });
  try {
    await page.goto(url);
    const launch = page.getByRole('button', { name: '두 점프 비교' });
    await launch.waitFor();
    assert.equal(await page.evaluate(() => innerWidth), width);
    await shot('title');
    await launch.tap();
    await phase('run');
    const chart = await page.evaluate(() => window.__p.cutter.probe().map.thorns.map(({ k, charge }) => ({ k, charge })));
    assert.equal(chart.length, 32);
    assert.deepEqual(chart.filter((thorn) => thorn.charge).map(({ k }) => k), charges);
    assert.ok(chart.some(({ k }, i) => chart[i + 3]?.k === k + 3));
    const initialStore = await page.evaluate(() => localStorage.getItem('oneLapCut.records'));
    const cue = (text) => page.waitForFunction((value) => document.querySelector('#mixed-kind').textContent.includes(value), text);
    await cue('둥근');
    await shot('tap');
    await at(8 * SLOT - 0.015);
    await touch('touchStart');
    assert.deepEqual((await read()).met, [8], 'tap jumps while the finger is still down');
    assert.equal((await read()).air, 0.23);
    await touch('touchEnd');
    await at(9 * SLOT - 0.015);
    await tap();
    await phase('dead');
    assert.deepEqual([(await read()).why, (await read()).failK], ['empty', 9]);
    await shot('wrong-ground');

    async function retry(record = false) {
      const prior = (await read()).origin;
      await page.waitForFunction(() => window.__p.cutter.since(performance.now() / 1000) > 0.62);
      if (record) await page.evaluate(() => { window.__song = window.__p.music.record(); });
      await tap();
      await phase('run');
      const fresh = await read();
      assert.ok(fresh.origin > prior);
      assert.deepEqual(fresh.taps, []);
      assert.equal(fresh.heldAt, null);
    }

    await retry();
    for (const { k } of chart) {
      if (k === charges[0]) break;
      await at(k * SLOT - 0.015);
      await tap();
    }
    await cue('쌍가시');
    await at(charges[0] * SLOT - 0.32);
    await tap();
    await phase('dead');
    assert.deepEqual([(await read()).why, (await read()).failK], ['hold', 41]);
    await shot('wrong-charge');

    await retry(true);
    const hold = [];
    for (const { k, charge } of chart) {
      if (charge) {
        await cue('쌍가시');
        if (k === 85) {
          await at(k * SLOT - 0.51);
          await touch('touchStart');
          assert.notEqual((await read()).heldAt, null);
          await touch('touchCancel');
          assert.equal((await read()).heldAt, null);
        }
        await at(k * SLOT - 0.44);
        const before = (await read()).taps.length;
        await touch('touchStart');
        const down = await read();
        assert.notEqual(down.heldAt, null);
        assert.equal(down.taps.length, before, 'charge does not jump on press');
        await page.waitForFunction(() => window.__p.cutter.probe().view.charge !== null);
        if (k === 41) await shot('charge');
        await at(k * SLOT - 0.005);
        await touch('touchEnd');
        const up = await read();
        assert.equal(up.heldAt, null);
        assert.equal(up.taps.length, before + 1);
        assert.ok(up.met.includes(k));
        assert.deepEqual([up.air, up.height], [0.36, 1.65]);
        hold.push({ slot: k, ms: up.taps.at(-1) - down.heldAt, errorMs: Math.round(up.taps.at(-1) - k * SLOT * 1000) });
        if (k === 41) {
          await page.waitForFunction(() => document.querySelector('#mixed-cue').dataset.launched === 'true');
          await shot('release');
        }
      } else {
        await at(k * SLOT - 0.015);
        await tap();
      }
    }
    await phase('done');
    const last = await read();
    assert.deepEqual(last.met, chart.map(({ k }) => k));
    assert.equal(last.taps.length, 32);
    await page.waitForFunction(() => window.__p.cutter.since(performance.now() / 1000) > 0.65);
    assert.equal(await page.locator('#mixed-cue').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('oneLapCut.records')), initialStore);
    await shot('done');
    const count = await page.evaluate(() => ({ touch: window.__touch,
      music: window.__song.filter(({ part }) => part !== 'end').map(({ t, ...step }) => step),
      misses: window.__p.cutter.misses }));
    assert.ok(count.touch.includes('pointercancel'));
    assert.equal(count.misses.length, 2);
    assert.equal(count.music.length, 232);
    assert.deepEqual(errors, []);
    return { width, height, taps: 29, charges: hold, completed: last.met.length, trustedDown: count.touch.filter((e) => e === 'pointerdown').length,
      errors, music: count.music.length, musicTrace: createHash('sha256').update(JSON.stringify(count.music)).digest('hex'),
      wrongInputs: ['empty', 'hold'], retries: 2, cancel: true };
  } catch (error) {
    console.error(width, await read().catch(() => null), errors);
    await shot('error').catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  await checkChart();
  if (output) fs.mkdirSync(output, { recursive: true });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const name = path.join(root, url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
    fs.readFile(name, (error, bytes) => {
      res.writeHead(error ? 404 : 200, { 'Content-Type': mime[path.extname(name)] || 'application/octet-stream' });
      res.end(bytes);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = live || `http://127.0.0.1:${server.address().port}/one-lap-cut/`;
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
    const results = [];
    for (const [w, h] of [[320, 568], [390, 844]]) {
      results.push(await run(browser, url, w, h));
      console.log(JSON.stringify(results.at(-1)));
    }
    assert.equal(results[0].musicTrace, results[1].musicTrace);
    if (output) fs.writeFileSync(path.join(output, 'touch.json'), JSON.stringify({ url, results }, null, 2));
  } finally {
    await browser?.close();
    server.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });

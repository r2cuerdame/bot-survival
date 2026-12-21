import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coordinate, generate } from '../puzzle.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [remote, screenshots] = process.argv.slice(2);
const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  try {
    if (!file.startsWith(root + sep)) throw new Error('Outside site');
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
if (!remote) await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = remote || 'http://127.0.0.1:' + server.address().port;
if (screenshots) await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch();
const report = [];

try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const game = generate('district-1', 1);
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    const successes = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text()); });
    page.on('response', (response) => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });
    await page.addInitScript(() => {
      window.haptics = [];
      window.oscillators = 0;
      window.waveShapers = 0;
      window.contexts = [];
      Object.defineProperty(navigator, 'vibrate', { value: (pattern) => { window.haptics.push(pattern); return true; } });
      const createOscillator = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.oscillators++;
        if (!window.contexts.includes(this)) window.contexts.push(this);
        return createOscillator.call(this);
      };
      const createWaveShaper = AudioContext.prototype.createWaveShaper;
      AudioContext.prototype.createWaveShaper = function () {
        window.waveShapers++;
        return createWaveShaper.call(this);
      };
    });
    const cell = (index) => page.locator('.cell').nth(index);
    const touch = (id) => page.locator('#' + id).tap();
    const snapshot = (name) => screenshots && page.screenshot({ path: resolve(screenshots, width + '-' + name + '.png'), animations: 'disabled' });
    const background = (locator, pseudo) => locator.evaluate((element, pseudo) => getComputedStyle(element, pseudo).backgroundImage, pseudo);

    await page.goto(url);
    await page.locator('#start').waitFor();
    if (process.env.LIAR_EXPECT_SHARED_AUDIO === '1') await page.waitForLoadState('networkidle');
    assert.equal(await page.evaluate(() => window.oscillators), 0);
    await snapshot('title');
    await touch('start');
    await page.waitForFunction(() => window.contexts.some((audio) => audio.state === 'running'));
    if (process.env.LIAR_EXPECT_SHARED_AUDIO === '1') {
      assert.equal(await page.evaluate(() => window.waveShapers), 1);
      successes.push('Claude paper engine running');
    }
    assert.deepEqual(await page.evaluate(() => window.haptics), [10]);

    const box = await page.evaluate(() => {
      const targets = [...document.querySelectorAll('.cell, .controls button, .utility')]
        .filter((element) => !element.hidden).map((element) => element.getBoundingClientRect());
      return {
        horizontal: document.documentElement.scrollWidth - innerWidth,
        vertical: document.documentElement.scrollHeight - innerHeight,
        min: Math.min(...targets.flatMap((rect) => [rect.width, rect.height])),
        outside: targets.filter((rect) => rect.left < 0 || rect.right > innerWidth || rect.bottom > innerHeight).length,
      };
    });
    assert.equal(box.horizontal, 0);
    assert.equal(box.vertical, 0);
    assert.ok(box.min >= 44 && box.outside === 0);
    successes.push('no clipping and 44px+ controls');

    const sealed = game.mines[0];
    assert.match(await background(cell(sealed)), /sealed_envelope\.webp/);
    assert.match(await background(cell(game.lead)), /sealed_polaroid_back\.webp/);
    assert.match(await background(page.locator('#witness'), '::before'), /interrogation_room\.webp/);
    await touch('mark');
    await cell(sealed).tap();
    assert.match(await cell(sealed).getAttribute('aria-label'), /위험 표식/);
    assert.match(await background(cell(sealed)), /brass_pin\.webp/);
    assert.equal(await page.locator('#hazards').textContent(), '05');
    await cell(sealed).tap();
    assert.equal(await page.locator('#hazards').textContent(), '06');
    await cell(game.liar).tap();
    assert.match(await cell(game.liar).getAttribute('aria-label'), /용의자 핀/);
    assert.match(await background(cell(game.liar).locator('.portrait'), '::after'), /brass_pin\.webp/);
    await cell(game.liar).tap();
    await touch('mark');

    const before = await page.locator('#pairLabel').textContent();
    await cell(game.lead).tap();
    assert.match(await cell(game.lead).getAttribute('aria-label'), /증언/);
    const after = await page.locator('#pairLabel').textContent();
    assert.notEqual(after, before);
    assert.match(after, /\/3/);
    await touch('nextPair');
    const pair = await page.locator('.cell.paired-a, .cell.paired-b').evaluateAll((cells) => cells.map((element) => ({
      number: element.querySelector('.number').textContent,
      pair: element.querySelector('.pair-tag').textContent,
      outline: getComputedStyle(element).outlineStyle,
    })));
    assert.equal(pair.length, 2);
    assert.equal(pair[0].pair, pair[1].pair);
    assert.notEqual(pair[0].number, pair[1].number);
    assert.deepEqual(pair.map(({ outline }) => outline).sort(), ['dashed', 'solid']);
    assert.ok(await page.locator('.thread-ink').getAttribute('d'));
    await snapshot('thread');
    await page.locator('#thread').evaluate((element) => { element.style.visibility = 'hidden'; });
    assert.equal(await page.locator('.paired-a .pair-tag, .paired-b .pair-tag').count(), 2);
    await snapshot('pair-without-thread');
    await page.locator('#thread').evaluate((element) => { element.style.visibility = ''; });
    successes.push('reveal, flag, numbered and outlined pair');

    await cell(game.liar).tap();
    const witnessPortrait = page.locator('#portrait');
    assert.doesNotMatch(await background(witnessPortrait), /_confess\.webp/);
    await touch('accuse');
    assert.match(await page.locator('#witnessLabel').textContent(), /사건 종결/);
    assert.match(await background(witnessPortrait), /_confess\.webp/);
    assert.equal(await background(witnessPortrait), await background(cell(game.liar).locator('.portrait')));
    assert.equal(await page.locator('.cell.open .portrait').evaluateAll((portraits) =>
      portraits.filter((element) => getComputedStyle(element).backgroundImage.includes('_confess.webp')).length), 1);
    assert.equal(await cell(game.liar).locator('.number').textContent(), String(game.corrected));
    assert.equal(await boardCount(page, '.cell.open'), 30);
    assert.equal(await boardCount(page, '.cell.mine'), 6);
    assert.equal(await page.locator('#liars').textContent(), '0');
    await snapshot('success');
    await touch('accuse');
    assert.equal(await page.locator('#episode').textContent(), '02');
    assert.doesNotMatch(await background(witnessPortrait), /_confess\.webp/);
    successes.push('correct accusation and next case');

    await page.goto(url);
    await touch('start');
    const honest = game.initial.filter((index) => index !== game.liar).slice(0, 3);
    for (const [index, id] of honest.entries()) {
      await cell(id).tap();
      await touch('accuse');
      assert.equal(await page.locator('#trust').getAttribute('aria-label'), '신뢰 ' + (2 - index) + '개');
      assert.match(await cell(id).getAttribute('aria-label'), /진실 확인/);
      if (index === 0) {
        assert.equal(await page.locator('#accuse').isDisabled(), true);
        await snapshot('wrong');
      }
    }
    assert.match(await page.locator('#witnessLabel').textContent(), /수사 중단/);
    await snapshot('failed');
    await touch('accuse');
    assert.equal(await page.locator('#trust').getAttribute('aria-label'), '신뢰 3개');
    await cell(game.mines[0]).tap();
    assert.equal(await page.locator('#trust').getAttribute('aria-label'), '신뢰 2개');
    assert.match(await background(cell(game.mines[0])), /hazard_evidence\.webp/);
    successes.push('A WebP props and witness confession');
    await touch('pause');
    assert.equal(await page.locator('#notes').evaluate((dialog) => dialog.open), true);
    await touch('soundToggle');
    await touch('vibrationToggle');
    await touch('resume');
    const muted = await page.evaluate(() => [window.oscillators, window.haptics.length]);
    await cell(game.initial[0]).tap();
    assert.deepEqual(await page.evaluate(() => [window.oscillators, window.haptics.length]), muted);
    successes.push('wrong accusation, exhausted trust, retry, hazard, pause and mute');

    for (const [episode, rule] of [[6, '은폐'], [11, '대각선']]) {
      const next = new URL(url);
      next.searchParams.set('case', episode);
      await page.goto(next.href);
      await touch('start');
      assert.match(await page.locator('#witnessLabel').textContent(), new RegExp(rule));
      const variant = generate('district-1', episode);
      await cell(variant.liar).tap();
      await touch('accuse');
      assert.equal(await cell(variant.liar).locator('.number').textContent(), String(variant.corrected));
      assert.equal(await boardCount(page, '.cell.mine'), 7);
    }
    successes.push('concealment and diagonal variants');
    assert.deepEqual(errors, []);
    report.push({ width, height, ...box, successes, errors, correct: coordinate(game.liar) });
    await context.close();
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  if (server.listening) server.close();
}

function boardCount(page, selector) {
  return page.locator('#board ' + selector).count();
}

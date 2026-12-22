import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const site = fileURLToPath(new URL('../', import.meta.url));
const [target = 'local', screenshots] = process.argv.slice(2);
const mime = { '.html': 'text/html', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname.replace(/\/$/, '/index.html');
  const file = resolve(site, '.' + pathname);
  try {
    if (!file.startsWith(resolve(site) + sep)) throw new Error('Outside site');
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

if (screenshots) await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ args: ['--mute-audio'] });
const report = [];
try {
  if (target === 'local') await new Promise(done => server.listen(0, '127.0.0.1', done));
  const url = target === 'local' ? 'http://127.0.0.1:' + server.address().port + '/testimony/' : target;
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('requestfailed', request => errors.push(request.url() + ' ' + request.failure().errorText));
    page.on('response', response => { if (response.status() >= 400) errors.push(response.status() + ' ' + response.url()); });

    const tap = selector => page.locator(selector).tap();
    const screenshot = name => screenshots && page.screenshot({ path: resolve(screenshots, width + '-' + name + '.png') });
    const cell = page.getByRole('button', { name: '윤서 · 음향실 제외', exact: true });
    const otherCell = page.getByRole('button', { name: '세라 · 편집실 제외', exact: true });
    const submit = page.locator('#submit-accusation');

    assert.equal((await page.goto(url)).status(), 200);
    await cell.waitFor();
    await page.waitForFunction(() => Array.from(document.images).every(img => img.complete && img.naturalWidth > 0));
    assert.equal(await page.locator('tbody tr').count(), 4);
    assert.equal(await page.locator('tbody td button').count(), 16);
    const layout = await page.evaluate(() => {
      const bounds = [...document.querySelectorAll('td button, summary, #accuse')].map(item => item.getBoundingClientRect());
      const quotes = [...document.querySelectorAll('#testimonies q')].map(quote => {
        const range = document.createRange();
        range.selectNodeContents(quote);
        return {
          lines: range.getClientRects().length,
          font: parseFloat(getComputedStyle(quote).fontSize),
          right: range.getBoundingClientRect().right,
          bottom: range.getBoundingClientRect().bottom,
        };
      });
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        minTouch: Math.min(...bounds.flatMap(rect => [rect.width, rect.height])),
        quotes,
        portraits: document.images.length,
      };
    });
    assert.equal(layout.overflow, 0);
    assert.ok(layout.minTouch >= 44);
    assert.equal(layout.portraits, 4);
    assert.equal(layout.quotes.length, 4);
    assert.ok(layout.quotes.every(quote => quote.lines === 1 && quote.font >= 15 && quote.right <= width && quote.bottom <= height), JSON.stringify(layout));
    await screenshot('board');

    await cell.tap();
    assert.equal(await cell.getAttribute('aria-pressed'), 'true');
    assert.notEqual(await cell.evaluate(button => getComputedStyle(button).color), 'rgba(0, 0, 0, 0)');
    await otherCell.tap();
    await cell.tap();
    assert.equal(await cell.getAttribute('aria-pressed'), 'false');
    assert.equal(await otherCell.getAttribute('aria-pressed'), 'true');

    await tap('#hint summary');
    assert.match(await page.locator('#hint p').first().innerText(), /윤서와 세라.*음향실/);
    assert.equal(await page.locator('#next-hint').isVisible(), false);
    await tap('#show-next');
    assert.match(await page.locator('#next-hint').innerText(), /윤서와 민재.*세라/);
    await screenshot('hint');

    await tap('#accuse');
    assert.equal(await submit.isDisabled(), true);
    await tap('#suspect-options label:has(input[value=yunseo])');
    assert.equal(await submit.isDisabled(), true);
    await tap('#room-options label:has(input[value=sound])');
    await submit.tap();
    assert.match(await page.locator('#feedback').innerText(), /지목이 빗나갔어요/);
    assert.equal(await page.locator('#verdict').isVisible(), false);
    await screenshot('wrong');
    await tap('#close-accusation');
    assert.equal(await page.locator('#accusation').isVisible(), false);
    assert.equal(await otherCell.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#next-hint').isVisible(), true);

    await tap('#accuse');
    assert.equal(await submit.isDisabled(), true);
    await tap('#suspect-options label:has(input[value=sera])');
    await tap('#room-options label:has(input[value=editing])');
    await submit.tap();
    assert.match(await page.locator('#feedback').innerText(), /지목이 빗나갔어요/);
    await tap('#suspect-options label:has(input[value=yunseo])');
    assert.equal(await page.locator('#feedback').innerText(), '');
    await submit.tap();
    await page.getByRole('heading', { name: '사건 해결' }).waitFor();
    assert.match(await page.locator('#explanation').innerText(), /윤서 · 편집실/);
    assert.equal(await page.locator('#accuse').isVisible(), false);
    assert.equal(await otherCell.getAttribute('aria-pressed'), 'true');
    await page.locator('#verdict').scrollIntoViewIfNeeded();
    await screenshot('solved');

    await tap('#restart');
    assert.equal(await page.locator('#verdict').isVisible(), false);
    assert.equal(await page.locator('td button[aria-pressed=true]').count(), 0);
    assert.equal(await page.locator('#hint').getAttribute('open'), null);
    assert.equal(await page.locator('#show-next').getAttribute('aria-expanded'), 'false');
    assert.deepEqual(errors, []);
    report.push({ viewport: width + '×' + height, ...layout, markers: 'pass', hints: 'pass', wrongThenCorrect: 'pass', restart: 'pass', errors });
    await context.close();
  }
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  if (server.listening) server.close();
}

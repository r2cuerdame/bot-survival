import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const p = path.join(root, rel);
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
let pass = false;

const GAME_PARTS = 4;

async function runSounds() {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${base}/dungeon-hero/audio/test/selftest.html`);
  await page.waitForFunction(() => window.__SELFTEST, null, { timeout: 120000 });
  return { ...(await page.evaluate(() => window.__SELFTEST)), errors };
}

async function runGame(part) {
  const game = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const gameErrors = [];
  game.on('pageerror', (e) => gameErrors.push(String(e)));
  game.on('console', (m) => m.type() === 'error' && gameErrors.push(m.text()));
  await game.goto(`${base}/dungeon-hero/index.html`);
  await game.addScriptTag({ type: 'module', url: '/dungeon-hero/audio/dh_audio.js' });
  await game.waitForFunction(() => window.DungeonHeroAudio && window.DungeonHero, null, { timeout: 5000 });
  const before = await game.evaluate(() => {
    const A = window.DungeonHeroAudio;
    const orig = A.play;
    window.__calls = [];
    A.play = (id, d) => {
      const ok = orig(id, d);
      window.__calls.push([id === 'S6' && d && d.sk === 1 ? 'S6K' : id, ok]);
      return ok;
    };
    return { state: A.state, early: orig('S1', {}) };
  });
  await game.touchscreen.tap(195, 30);
  await game.waitForFunction(() => window.DungeonHeroAudio.state === 'running', null, { timeout: 5000 });
  const replay = await game.evaluate(async ({ part, parts }) => {
    const { solveBFS } = await import('/dungeon-hero/js/solver.js');
    const G = window.DungeonHero;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const out = [];
    const order = G.LEVELS.map((L, i) => ({ i, par: L.par || 0 })).sort((x, y) => y.par - x.par || x.i - y.i);
    const mine = [];
    const load = Array(parts).fill(0);
    for (const o of order) {
      const k = load.indexOf(Math.min(...load));
      load[k] += o.par + 4;
      if (k === part) mine.push(o.i);
    }
    for (const i of mine.sort((x, y) => x - y)) {
      G.loadLevel(i);
      await wait(80);
      G.skipIntro();
      const path = solveBFS(G.level).path;
      const from = window.__calls.length;
      for (const c of path) {
        G.move(c);
        await wait(170);
      }
      await wait(300);
      const calls = window.__calls.slice(from);
      out.push({ i, id: G.level.id, moves: path.length, cleared: calls.some(([id]) => id === 'S7'), calls: calls.length, silent: calls.filter(([, ok]) => !ok).length });
    }
    const curtain = part === 0 ? ['S12', 'S13'].map((id) => window.DungeonHeroAudio.play(id, {})) : [];
    const { stepEx, stateKey } = await import('/dungeon-hero/js/core.js');
    let revive = null;
    for (let i = 0; part === 0 && i < G.LEVELS.length && !revive; i++) {
      G.loadLevel(i);
      const L = G.level;
      if (!L.mons.some((m) => m.sk)) continue;
      const seen = new Set([stateKey(L.start)]);
      let q = [{ s: L.start, path: [], ev: [] }];
      for (let depth = 0; depth < Math.min(10, L.par) && !revive; depth++) {
        const nq = [];
        for (const n of q) {
          for (const d of ['U', 'D', 'L', 'R']) {
            const r = stepEx(L, n.s, d);
            if (!r.ok) continue;
            const ev = n.ev.concat(r.events.map((e) => e.t));
            const path = n.path.concat(d);
            if (ev.includes('revive') && ev.includes('rattle')) { revive = { i, id: L.id, path }; break; }
            const k = stateKey(r.state);
            if (!seen.has(k)) { seen.add(k); nq.push({ s: r.state, path, ev }); }
          }
          if (revive) break;
        }
        q = nq;
      }
    }
    if (revive) {
      G.loadLevel(revive.i);
      await wait(80);
      G.skipIntro();
      const from = window.__calls.length;
      for (const c of revive.path) {
        G.move(c);
        await wait(170);
      }
      await wait(300);
      const calls = window.__calls.slice(from);
      out.push({ i: 99, id: `${revive.id} revive path ${revive.path.join('')}`, moves: revive.path.length, cleared: true, calls: calls.length, silent: calls.filter(([, ok]) => !ok).length, seq: calls.map(([id]) => id).join(' ') });
    }
    const ids = [...new Set(window.__calls.map(([id]) => id))].sort();
    return { out, ids, curtain, levels: G.LEVELS.length, state: window.DungeonHeroAudio.state };
  }, { part, parts: GAME_PARTS });
  return { before, replay, gameErrors };
}

try {
  const [r, ...games] = await Promise.all([runSounds(), ...Array.from({ length: GAME_PARTS }, (_, k) => runGame(k))]);
  console.log(r.lines.join('\n'));
  console.log('\nsound peak_dB mid_1-4k_% call_ms');
  r.stats.forEach((s) => console.log(`${s.name} ${s.peakDb} ${s.midPct} ${s.callMs}`));
  r.errors.forEach((e) => console.log('  selftest error: ' + e));

  const out = games.flatMap((g) => g.replay.out).sort((x, y) => x.i - y.i);
  const ids = [...new Set(games.flatMap((g) => g.replay.ids))].sort();
  const gameErrors = games.flatMap((g) => g.gameErrors);
  const levels = games[0].replay.levels;
  const played = new Set(out.filter((l) => l.i < 99).map((l) => l.i)).size;
  out.forEach((l) => console.log(`${l.id} moves ${l.moves} cleared ${l.cleared} sound calls ${l.calls} silent ${l.silent}${l.seq ? ` : ${l.seq}` : ''}`));
  console.log(`\nlevels ${played}/${levels}; before first tap: state ${games.map((g) => g.before.state)}, play() -> ${games.map((g) => g.before.early)}; after: state ${games.map((g) => g.replay.state)}; ids heard ${ids.join(',')}; S12,S13 direct play -> ${games[0].replay.curtain}; errors ${gameErrors.length}`);
  gameErrors.forEach((e) => console.log('  game error: ' + e));
  const all = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S6K', 'S7', 'S8', 'S9', 'S10', 'S11'].every((id) => ids.includes(id));
  const early = games.every((g) => g.before.early === false && g.replay.state === 'running');
  const curtain = games[0].replay.curtain.length === 2 && games[0].replay.curtain.every(Boolean);
  const gameOk = gameErrors.length === 0 && all && early && curtain && played === levels && out.some((l) => l.i === 99) && out.every((l) => l.cleared && l.silent === 0);
  pass = r.pass && r.errors.length === 0 && gameOk;
} finally {
  await browser.close();
  server.close();
}
console.log(pass ? 'SELFTEST_PASS' : 'SELFTEST_FAIL');
process.exitCode = pass ? 0 : 1;

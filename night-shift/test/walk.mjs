import { createShift, nightFor, random, CAMS } from '../js/core.js';
import { WAYS } from '../js/walk.js';
import { arrange } from '../js/layout.js';
const N = Number(process.argv[2] || 600), OLD = process.env.OLD === '1', DT = 1 / 60, L = (n) => arrange(n).cover, rows = [], seen = {};
let bad = 0;
for (const night of [1, 2, 3]) for (const eye of ['grid', 'patrol', 'guard']) {
  const c = { shifts: N, moves: 0, jumpSeen: 0, popIn: 0, popOut: 0, scene: 0, tooFast: 0, slid: 0, fuzz: 0, fuzzMove: 0, moveFuzz: 0, base: 0, frames: 0, reals: 0, stuck: 0, turns: 0 };
  for (let n = 0; n < N; n++) {
    const S = createShift({ seed: n * 7919 + 31, shift: night + 0, ...nightFor(night), rules: OLD ? { walk: null, fuzz: null } : {} }), r = random(n + 5);
    let t = 0, next = 2 + r() * 2; const blips = [], begins = [];
    while (!S.over && t < 200) {
      if (eye === 'patrol' && !S.away() && !S.chance) { if (S.view === null && S.still() && t > next) { const i = 1 + Math.floor(r() * (S.screens.length - 1)); if (S.hides(i)) S.sit(); else S.look(i); next = t + 2; } else if (S.view !== null && S.zoomLeft <= 0 && S.lock <= 0 && t > next + 2) { S.back(); next = t + 1 + r(); } }
      if (eye === 'guard' && !S.away()) {
        const a = S.crew.find((x) => x.state === 'cross' && S.inFrame(x) && (x.last || r() < 0.002)), v = S.view === null ? 0 : S.screens[S.view].place;
        if (S.chance) { if (S.chance.step === 'pass' && S.chance.t > 0.54) S.grab(); }
        else if (S.view === null && a && S.still() && t > next) { const i = S.eyes[a.at][0]; if (S.hides(i)) S.sit(); else S.look(i); }
        else if (S.view !== null && S.zoomLeft <= 0 && S.lock <= 0) { if (a && a.at === v) { if (r() < 0.02) { if (S.kick()) next = t + 1; } } else S.back(); }
      }
      if (S.job) { S.act(); S.grip(true); if (S.job.kind === 'screen') { if (S.view === null && S.still()) S.look(S.job.screen); else if (S.view === S.job.screen) S.kick(); else if (S.view !== null) S.back(); } }
      const was = S.crew.map((a) => ({ at: a.at, p: a.p, state: a.state, guise: a.guise, moving: !!a.move || a.leaving })), noise = S.cams.map((x) => x.blip);
      S.update(DT); t += DT; S.take();
      S.cams.forEach((x, i) => { if (x.blip > noise[i]) blips.push([t, i]); });
      S.crew.forEach((a, k) => {
        const b = was[k];
        const vis = (at, p) => at > 0 && p > WAYS[CAMS[at]].seen[0] && p < WAYS[CAMS[at]].seen[1];
        if (a.at > 0 && a.at === b.at && a.state !== 'kicked') { const v = Math.abs(a.p - b.p) * WAYS[CAMS[a.at]].len / DT; if (v > 3.2) { c.jumpSeen++; c.tooFast++; } if (a.guise && b.guise && a.p !== b.p) c.slid++; }
        if (a.at !== b.at && vis(a.at, a.p)) c.popIn++;
        if (a.at !== b.at && b.state === 'gone') c.scene++; else if (a.at !== b.at && b.state !== 'kicked' && vis(b.at, b.p)) c.popOut++;
        seen[`${a.who} ${a.trail.map((x) => CAMS[x.cam]).join('>')}`] = 1;
        const go = (a.at > 0 && a.at !== b.at) || (b.at > 0 && a.at !== b.at && b.state !== 'kicked') || (a.at > 0 && !b.moving && (a.move || a.leaving));
        if (go && a.who !== 'sheep') { begins.push([t, a.at > 0 ? a.at : b.at]); c.moves++; }
      });
    }
    if (!S.over) c.stuck++; c.reals += S.sent; c.turns += S.turns;
    const near = (list, x, i, w) => list.some(([y, j]) => j === i && Math.abs(y - x) <= w);
    blips.forEach(([x, i]) => { if (i === 0) return; c.fuzz++; if (near(begins, x, i, 0.5)) c.fuzzMove++; });
    begins.forEach(([x, i]) => { if (near(blips, x, i, 0.5)) c.moveFuzz++; });
    for (let k = 0; k < 40; k++) { c.frames++; if (near(begins, r() * t, 1 + Math.floor(r() * (S.count - 1)), 0.5)) c.base++; }
  }
  const pc = (a, b) => (b ? +(100 * a / b).toFixed(1) : 0);
  rows.push({ night, eye, moves: c.moves, 'position jumps': c.jumpSeen, 'pop in': c.popIn, 'pop out': c.popOut, 'caught in the last-chance scene': c.scene, 'prop slid': c.slid, 'static per shift': +(c.fuzz / N).toFixed(1), 'static=move %': pc(c.fuzzMove, c.fuzz), 'random moment=move %': pc(c.base, c.frames), 'move has static %': pc(c.moveFuzz, c.moves), 'escapes sent': +(c.reals / N).toFixed(2), stuck: c.stuck });
  if (!OLD && (c.jumpSeen || c.popIn || c.popOut || c.slid || c.stuck)) bad++;
}
console.table(rows); console.log('routes', Object.keys(seen).filter((k) => k.includes('>')).join(', ')); console.log(bad ? 'WALK_FAIL' : 'WALK_PASS'); process.exit(bad ? 1 : 0);

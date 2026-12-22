import { createShift, random, screensFor } from '../js/core.js';
import { arrange } from '../js/layout.js';
const DT = 1 / 60;
const N = Number(process.argv[2] || 1000);
const SHIFT = 3;
const CAP = Number(process.env.CAP || 1800);
const only = process.argv[3];
const SCREENS = screensFor(SHIFT), L = arrange(SCREENS.length);
const free = (S) => S.view === null && S.want === null && S.lock <= 0 && !S.away();
const some = (S, p, r) => { const e = S.eyes[p].filter((i) => !S.hides(i)); return e.length ? e[Math.floor(r() * e.length)] : S.eyes[p][0]; };
const first = (p) => SCREENS.findIndex((s) => s.place === p);
const out = (a) => a.at > 0 && ['cross', 'back', 'mop'].includes(a.state);

const jobs = ({ wait, spare }, r) => {
  let at = 0, was = null, tap = 0;
  return (S, t) => {
    const j = S.job;
    if (!j) { was = null; return false; }
    if (was !== j) { was = j; at = t + wait * (0.7 + r() * 0.6); tap = 0; }
    if (j.kind === 'power') {
      if (j.step === 'off') { if (t >= at) S.act(); }
      else if (j.step === 'at') S.grip(true);
      return true;
    }
    if (t < at) return false;
    if (j.kind === 'phone' && j.step === 'ring') {
      if (S.crew.some((a) => a.state === 'cross' && a.stage > 0 && r() > spare)) return false;
      if (S.view !== null) { if (S.zoomLeft <= 0) S.back(); return true; }
      S.act(); return true;
    }
    if (j.kind === 'screen') {
      if (S.view === null) { if (free(S)) S.look(j.screen); return true; }
      if (S.view !== j.screen) return false;
      if (S.zoomLeft <= 0 && S.lock <= 0 && t >= tap) { S.kick(); tap = t + 0.5; }
      return true;
    }
    return S.away();
  };
};

const person = (o) => (r) => {
  const work = jobs(o, r);
  let eye = 0, heard = null, shift = 0, until = 0, target = -1, skip = new Map(), decided = null;
  return (S, t) => {
    if (work(S, t)) { until = 0; decided = null; return; }
    if (S.view === null) {
      until = 0; decided = null;
      if (S.want !== null || S.lock > 0) return;
      if (t < shift) return;
      if (target >= 0) { const i = target; target = -1; S.look(i); return; }
      const stir = S.cams.map((c, i) => (i && c.blip > 0 ? i : 0)).filter(Boolean);
      if (stir.length) heard = [stir[Math.floor(r() * stir.length)], t];
      const door = S.crew.find((a) => a.state === 'cross' && a.last && a.stage === a.stops.length - 1);
      if (door && r() < o.ear) heard = [door.at, t];
      const fresh = heard && t - heard[1] < 2.5;
      eye = fresh && r() < o.ear ? some(S, heard[0], r) : 1 + Math.floor(r() * (S.screens.length - 1));
      const place = S.screens[eye].place;
      shift = t + o.dwell * (0.7 + r() * 0.6);
      if ((skip.get(place) || 0) > t || S.cams[place].dark > 0 || S.hides(eye)) return;
      const there = S.crew.find((a) => a.at === place && out(a)), clear = there ? 1 - S.veil(there, S.screens[eye].eye) * o.fooled : 0;
      if (there ? r() < o.catch * clear * (S.broken(eye) ? 0.4 : 1) : r() < o.check * (fresh && heard[0] === place ? 3 : 1)) { target = eye; shift += o.react * (0.7 + r() * 0.6); }
      return;
    }
    if (S.lock > 0 || S.zoomLeft > 0) return;
    if (!until) until = t + o.stay * (0.8 + r() * 0.4);
    const here = S.screens[S.view], seen = S.on(here.place).filter(out), a = seen.find((x) => x.state === 'cross') || seen[0];
    if (a && decided === null) decided = t + o.react * (0.7 + r() * 0.6) * (1 + S.veil(a, here.eye) * o.fooled);
    if (a && decided !== null && t >= decided) {
      const right = a.state === 'cross';
      if ((right || r() < o.slip)) S.kick(); else { skip.set(here.place, t + (a.who === 'sheep' ? 9 : 5)); S.back(); }
      return;
    }
    if (!a && t >= until + (decided !== null ? 2 : 0)) { skip.set(here.place, t + 1.5); if (r() < o.slip * 0.4) S.kick(); else S.back(); }
  };
};

const blind = (r, act) => { const work = jobs({ wait: 1, spare: 1 }, r); return (S, t) => { if (!work(S, t)) act(S, t); }; };
const BOTS = {
  careful: person({ dwell: 0.7, catch: 0.9, ear: 0.85, check: 0.02, fooled: 0.5, react: 0.6, stay: 2.6, slip: 0.05, wait: 0.9, spare: 0.1 }),
  ordinary: person({ dwell: 1.0, catch: 0.55, ear: 0.5, check: 0.05, fooled: 0.9, react: 1.0, stay: 3.0, slip: 0.35, wait: 2.0, spare: 0.5 }),
  distracted: person({ dwell: 1.3, catch: 0.35, ear: 0.2, check: 0.08, fooled: 1, react: 1.5, stay: 3.0, slip: 0.5, wait: 3.5, spare: 0.8 }),
  random: (r) => { let at = 0; return blind(r, (S, t) => { if (t < at) return; at = t + 0.12 + r() * 0.3; if (S.view === null) S.look(Math.floor(r() * S.screens.length)); else if (r() < 0.75) S.kick(); else S.back(); }); },
  sweepKick: (r) => { let i = 0; return blind(r, (S) => { if (free(S)) S.look(1 + (i++ % (S.screens.length - 1))); else if (S.view !== null) S.kick(); }); },
  doorKick: (r) => blind(r, (S) => { if (free(S)) S.look(first(3)); else if (S.view !== null) S.kick(); }),
  camper: (r) => blind(r, (S) => { if (free(S)) S.look(first(3)); else if (S.view !== null && S.on(3).some((a) => a.state === 'cross')) S.kick(); }),
  ignoreJobs: person({ dwell: 0.7, catch: 0.9, ear: 0.85, check: 0.02, fooled: 0.5, react: 0.6, stay: 2.6, slip: 0.05, wait: 1e9, spare: 0 }),
  starer: (r) => blind(r, (S) => { const a = S.crew.find((x) => x.state === 'cross'); if (free(S) && a) S.look(some(S, a.at, r)); }),
  nothing: () => () => {}
};

const table = {};
const all = { exits: 0, hidden: 0, back: 99, seen: 99, elsewhere: 0, warn: 99, stuck: 0, wait: 0, lies: 0, clues: 0, reals: {}, doors: {} };
for (const [name, make] of Object.entries(BOTS).filter(([k]) => !only || only.split(',').includes(k))) {
  let win = 0, stuck = 0, kicks = 0, wrong = 0, sent = 0, done = 0, door = 0;
  const lost = [], wall = [];
  for (let n = 0; n < N; n++) {
    const S = createShift({ seed: n * 7919 + 13, shift: SHIFT, cover: L.cover });
    const act = make(random(n + 99)), legs = new Map(), told = [];
    let t = 0, asked = 0;
    const real = S.script.filter((e) => e.kind === 'real').length;
    while (!S.over && t < CAP) {
      act(S, t);
      const before = S.crew.map((a) => (a.at > 0 && a.last ? S.blind(a.at) : ''));
      S.update(DT); t += DT;
      for (const e of S.take()) {
        if (e.type === 'job' && S.crew.some((a) => a.state === 'cross' && a.last)) all.stuck++;
        if (e.type === 'look') asked = t;
        if (e.type === 'enter' && e.who !== 'sheep') legs.set(e.who, { blindFrom: t, open: 0, back: -9, latch: 0, was: true });
        if (e.type === 'latch') { door++; legs.get(e.who).latch = t; }
        if (e.type === 'talk') told.push({ ...e.clue, plan: S.plan.slice(), out: S.crew.filter((a) => a.kind === 'real' && a.route && a.state !== 'kicked').map((a) => ({ who: a.who, kind: 'real', route: a.route })) });
      }
      if (S.view !== null && S.zoomLeft <= 0 && asked) { all.wait = Math.max(all.wait, t - asked); asked = 0; }
      S.crew.forEach((a, k) => {
        const g = legs.get(a.who);
        if (!g || !a.last || (a.state !== 'cross' && a.state !== 'gone')) return;
        const dim = !!before[k];
        if (!dim) { g.open += DT; if (g.was) g.back = t; } else if (!g.was) g.blindFrom = t;
        g.was = dim;
      });
    }
    for (const c of told) {
      const lies = all.lies;
      all.clues++;
      const reals = c.plan.filter((e) => e.kind === 'real'), goal = (e) => e.route[e.route.length - 1];
      const after = S.script.filter((e) => c.plan.includes(e) && e.kind === 'real');
      if (c.type === 'next' && ![after[0] || {}, ...c.out].some((e) => e.who === c.who && goal(e) === c.cam)) all.lies++;
      if (c.type === 'free' && [...reals, ...c.out].some((e) => goal(e) === c.cam)) all.lies++;
      if (c.type === 'free' && S.out && S.out.at === c.cam) all.lies++;
      if (c.type === 'fake' && (reals.some((e) => e.who === c.who) || (S.out && S.out.who === c.who))) all.lies++;
      if (c.type === 'quiet' && (reals.length || c.out.length)) all.lies++;
      if (all.lies > lies && process.env.WHY) console.log(name, n, c.type, c.who, c.cam, JSON.stringify(c.out), JSON.stringify(reals), S.out?.who, S.out?.at);
    }
    all.reals[real] = (all.reals[real] || 0) + 1;
    if (!S.over) stuck++;
    if (S.over === 'out') {
      const g = legs.get(S.out.who);
      all.exits++; all.seen = Math.min(all.seen, g.open); all.warn = Math.min(all.warn, t - g.latch);
      if (g.open < DT) all.hidden++;
      if (g.was) all.elsewhere++; else all.back = Math.min(all.back, t - g.back);
      lost.push(S.time);
    }
    if (S.over === 'clear') { win++; wall.push(t); }
    kicks += S.kicks; wrong += S.wrong; sent += S.sent; done += S.done;
  }
  const mid = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null);
  table[name] = { win: +(100 * win / N).toFixed(1), stuck, real: +(sent / N).toFixed(1), atDoor: +(door / N).toFixed(2), kicks: +(kicks / N).toFixed(1), wrong: +(wrong / N).toFixed(1), jobs: +(done / N).toFixed(1), lostAt: mid(lost), wonAt: mid(wall) };
}
console.table(table);
console.log(`exits ${all.exits}, started and finished unseen ${all.hidden}, least time left after eyes came back ${all.back.toFixed(2)}s, least visible time on the last leg ${all.seen.toFixed(2)}s, left while the player was on another screen ${all.elsewhere}, least time from door sound to exit ${all.warn.toFixed(2)}s`);
console.log(`longest wait to see a screen ${all.wait.toFixed(2)}s, jobs started during a last leg ${all.stuck}, clues ${all.clues} false ${all.lies}, planned escapes ${JSON.stringify(all.reals)}`);
if (!only) {
  const fair = !all.hidden && !all.stuck && !all.lies && all.back >= 3 && all.wait <= 2.02 && Object.keys(all.reals).every((k) => k === '3' || k === '4');
  const ok = fair && table.careful.win >= 90 && table.ordinary.win >= 40 && table.ordinary.win <= 60 && ['random', 'sweepKick', 'doorKick', 'camper', 'nothing', 'starer'].every((k) => table[k].win <= 5) && ['careful', 'ordinary', 'distracted'].every((k) => !table[k].stuck);
  console.log(ok ? 'SIM_PASS' : 'SIM_FAIL'); process.exit(ok ? 0 : 1);
}

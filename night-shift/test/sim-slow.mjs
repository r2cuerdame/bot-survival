import { createShift, random, screensFor, teamFor, nightFor, choiceFor, RULES } from '../js/core.js';
import { arrange } from '../js/layout.js';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const DT = 1 / 60, LEAST = 1.5 - 1e-9;
const N = Number(process.argv[2] || 1000);
const MODE = process.env.MODE || '', NIGHT = MODE ? 5 : Number(process.env.NIGHT || 0), SHIFT = NIGHT || 3, STAGE = process.env.STAGE === 'all' ? 'all' : Number(process.env.STAGE || 0), LAMP = process.env.LAMP !== '0', CREW = MODE ? choiceFor(MODE) : NIGHT ? nightFor(NIGHT, LAMP) : teamFor(STAGE), has = (who) => CREW.team.includes(who);
const CAP = Number(process.env.CAP || (NIGHT ? 400 : 1800));
const only = process.argv[3];
const runs = (name) => (/^ordinary/.test(name) && !only ? N * 8 : N);
const PART = process.env.PART?.split('/').map(Number);
const RULE = JSON.parse(process.env.RULE || '{}'), GLOW = Number(process.env.GLOW ?? 0.15), COON = process.env.COON === '1';
const G = { notice: 0.35, tell: 0.35, slow: 1.5, slip: 1.5, lamp: 0.95, heard: 0.9, listen: 1.2, keep: 0.8, peek: 0.15, ...JSON.parse(process.env.GUESS || '{}') };
const SCREENS = screensFor(SHIFT, !NIGHT), L = arrange(SCREENS.length);
const free = (S) => S.still() && !S.away();
const face = (S, i) => (S.hides(i) ? S.sit() : S.look(i));
const some = (S, p, r) => { const e = S.eyes[p].filter((i) => !S.hides(i)); return e.length ? e[Math.floor(r() * e.length)] : S.eyes[p][0]; };
const first = (p) => SCREENS.findIndex((s) => s.place === p);
const out = (a) => a.at > 0 && ['cross', 'back', 'mop'].includes(a.state);

const SKILL = Number(process.env.SKILL || 0.6), GRIP = 0.45;
const bell = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const quantile = (p) => { let a = 0, b = 6; for (let i = 0; i < 60; i++) { const z = (a + b) / 2, t = 1 / (1 + 0.2316419 * z), q = 1 - 2 * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); if (q < p) a = z; else b = z; } return (a + b) / 2; };
const catcher = (r) => { let of = null, at = 0; return (S) => { const c = S.chance; if (!c) { of = null; return; } if (c.step !== 'pass') return; if (of !== c) { of = c; at = S.R.chance.pass / 2 + bell(r) * GRIP / 2 / quantile(SKILL); } if (c.t >= at) S.grab(); }; };
const masher = (gap) => (r) => { let at = r() * gap; return (S, t) => { if (t < at) return; at = t + gap; S.grab(); }; };

const jobs = ({ wait, spare, seat }, r) => {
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
      if (S.view === null) { if (free(S)) (seat === 'direct' ? S.look : (i) => face(S, i))(j.screen); return true; }
      if (S.view !== j.screen) return false;
      if (S.zoomLeft <= 0 && S.lock <= 0 && t >= tap) { S.kick(); tap = t + 0.5; }
      return true;
    }
    return S.away();
  };
};

const person = (o) => (r) => {
  const work = jobs(o, r), grab = catcher(r);
  const caughtBy = new Map(); let known = true, sure = false, ears = 0, until3 = 0, gold = false, lit = -1, used = false, until2 = 0, rest = 0, sharp = 1, spots = true, eye = 0, heard = null, shift = 0, until = 0, target = -1, skip = new Map(), decided = null;
  return (S, t) => {
    if (S.chance) { grab(S); until = 0; decided = null; target = -1; return; }
    if (work(S, t)) { until = 0; decided = null; return; }
    if (S.view === null) {
      until = 0; decided = null; lit = -1; used = false; known = r() < G.tell; gold = false; sharp = 1; spots = r() < 1 - o.duped * 0.8;
      if (!S.still() && !S.hear) return;
      if (t < shift && !S.hear) return;
      if (target >= 0) { const i = target; target = -1; S.look(i); return; }
      const stir = S.cams.map((c, i) => (i && c.blip > 0 ? i : 0)).filter(Boolean);
      if (stir.length) heard = [stir[Math.floor(r() * stir.length)], t];
      const door = S.crew.find((a) => a.state === 'cross' && a.last && a.stage === a.stops.length - 1);
      if (door && r() < o.ear) heard = [door.at, t];
      if (S.hear) {
        S.cams.forEach((_, i) => { if (S.audible(i) && !caughtBy.has(i)) caughtBy.set(i, r() < G.heard); });
        const rooms = [...caughtBy].filter(([i, ok]) => ok && (skip.get(i) || 0) <= t).map(([i]) => i);
        if (t < until3 && !(rooms.length && (o.hear === 'hold' || t > until3 - G.keep))) return;
        S.listen(false); ears = t + o.every * (0.8 + r() * 0.4);
        if (rooms.length) { heard = [rooms[Math.floor(r() * rooms.length)], t]; sure = true; }
      } else if (o.hear && t >= ears && (o.hear !== 'some' || S.power > S.R.hear.drain * 2.4 + 5) && !(heard && t - heard[1] < 2.5) && S.listen(true)) { caughtBy.clear(); until3 = t + S.R.hear.rise + (o.hear === 'hold' ? 99 : G.listen * (0.7 + r() * 0.6)); return; }
      const fresh = heard && t - heard[1] < 2.5;
      eye = fresh && (sure || r() < o.ear) ? some(S, heard[0], r) : 1 + Math.floor(r() * (S.screens.length - 1));
      const place = S.screens[eye].place;
      shift = t + o.dwell * (0.7 + r() * 0.6);
      if ((skip.get(place) || 0) > t || S.cams[place].dark > 0) return;
      if (S.hides(eye) && o.seat !== 'direct') { if (o.seat !== 'still' && r() < (fresh && heard[0] === place ? o.ear : o.move)) S.sit(); return; }
      const there = S.crew.find((a) => a.at === place && out(a)), clear = there ? (!S.shown(there) ? 0 : there.guise ? 1 - o.duped : 1 - S.veil(there, S.screens[eye].eye) * o.fooled) : 0;
      const told = sure && heard[0] === place; sure = false;
      if (told || (there ? r() < o.catch * clear * (S.gloomy(place) ? G.notice : 1) * (S.broken(eye) ? 0.4 : 1) : r() < (S.gloomy(place) ? Math.max(o.check, G.peek) : o.check) * (fresh && heard[0] === place ? 3 : 1))) { target = eye; shift += o.react * (0.7 + r() * 0.6); }
      return;
    }
    if (o.lamp === 'always' && !S.lamp && S.zoomLeft <= 0 && S.lock <= 0 && t >= rest) { S.shine(true); lit = t; }
    if (S.lock > 0 || S.zoomLeft > 0) return;
    if (!until) until = t + o.stay * (0.8 + r() * 0.4);
    const here = S.screens[S.view], seen = S.on(here.place).filter(out), dusky = S.gloomy(here.place) && !gold, a = S.gloomy(here.place) && !known ? null : seen.find((x) => x.state === 'cross' && ((gold && x.who === 'leopard') || ((!x.guise || spots) && S.shown(x)))) || seen.find((x) => !x.guise);
    const doubt = !a || dusky || (S.R.ice?.rest > S.R.rest && !a.iced && (!o.hear || S.power > 70)) || (a.who === 'leopard' && a.guise);
    if (o.lamp === 'some' && !used && doubt && S.power > 45 && t > until - o.stay * 0.85) { used = true; if (r() < o.reach && S.shine(true)) { lit = t; until2 = t + 1.1 + r() * 0.8; until = until2 + 0.2; if (decided !== null) decided = Math.max(decided, until2 + 0.2); } }
    if (S.lamp && !gold && t - lit > 0.5) {
      const cat = seen.find((x) => x.who === 'leopard' && x.guise && x.state === 'cross');
      gold = true; sharp = GLOW; if (!known) known = r() < (G.lamp - G.tell) / (1 - G.tell); if (S.gloomy(here.place) && decided !== null) decided = Math.min(decided, t + 0.4); if (COON) spots ||= r() < 1 - o.duped * 0.35;
      if (cat) decided = Math.min(decided ?? Infinity, t + o.react * (0.7 + r() * 0.6) * (1 + S.veil(cat, here.eye) * o.fooled * GLOW));
    }
    if (o.lamp === 'some' && S.lamp && t >= until2) S.shine(false);
    if (a && decided === null) decided = t + (a.guise ? 0.8 : 0) + o.react * (0.7 + r() * 0.6) * (1 + S.veil(a, here.eye) * o.fooled * sharp) * (dusky ? G.slow : 1);
    if (a && decided !== null && t >= decided) {
      if (S.lamp) { S.shine(false); decided = t + 0.2; rest = t + 0.6; return; }
      const right = a.state === 'cross' || (a.who === 'sheep' && S.R.wool && dusky && !gold);
      if ((right || r() < o.slip * (dusky ? G.slip : 1))) S.kick(); else { skip.set(here.place, t + (a.who === 'sheep' ? 9 : 5)); S.back(); }
      return;
    }
    if (!a && t >= until + (decided !== null ? 2 : 0)) { skip.set(here.place, t + 1.5); if (r() < o.slip * 0.4) { S.shine(false); S.kick(); } else S.back(); }
  };
};

const blind = (r, act, grab = () => {}) => { const work = jobs({ wait: 1, spare: 1 }, r); return (S, t) => { if (S.chance) grab(S, t); else if (!work(S, t)) act(S, t); }; };
const dimmer = (wait, place, grab) => (r) => { const work = jobs({ wait, spare: 1 }, r), hit = grab ? catcher(r) : () => {}; let i = 0; return (S, t) => { if (S.chance) { hit(S, t); return; } if (work(S, t)) return; if (free(S)) S.look(place ? first(place) : 1 + (i++ % (S.screens.length - 1))); else if (S.view !== null) S.shine(true); }; };
const USUAL = { duped: 0.5, dwell: 1.0, catch: 0.55, ear: 0.5, check: 0.05, fooled: 0.9, react: 1.0, stay: 3.0, slip: 0.35, wait: 2.0, spare: 0.5, move: 0.25 };
const CAMP = [...new Set(SCREENS.map((s) => s.place))].filter((p) => p && p !== 3);
const BOTS = {
  careful: person({ duped: 0.25, dwell: 0.7, catch: 0.9, ear: 0.85, check: 0.02, fooled: 0.5, react: 0.6, stay: 2.6, slip: 0.05, wait: 0.9, spare: 0.1, move: 0.5 }),
  ordinary: person({ duped: 0.5, dwell: 1.0, catch: 0.55, ear: 0.5, check: 0.05, fooled: 0.9, react: 1.0, stay: 3.0, slip: 0.35, wait: 2.0, spare: 0.5, move: 0.25 }),
  still: person({ duped: 0.5, dwell: 1.0, catch: 0.55, ear: 0.5, check: 0.05, fooled: 0.9, react: 1.0, stay: 3.0, slip: 0.35, wait: 2.0, spare: 0.5, seat: 'still' }),
  direct: person({ duped: 0.5, dwell: 1.0, catch: 0.55, ear: 0.5, check: 0.05, fooled: 0.9, react: 1.0, stay: 3.0, slip: 0.35, wait: 2.0, spare: 0.5, seat: 'direct' }),
  distracted: person({ duped: 0.7, dwell: 1.3, catch: 0.35, ear: 0.2, check: 0.08, fooled: 1, react: 1.5, stay: 3.0, slip: 0.5, wait: 3.5, spare: 0.8, move: 0.1 }),
  random: (r) => { let at = 0; const due = (t) => { if (t < at) return false; at = t + 0.12 + r() * 0.3; return true; }; return blind(r, (S, t) => { if (!due(t)) return; if (S.view === null) { const k = Math.floor(r() * (S.screens.length + 1)); if (k < S.screens.length) S.look(k); else S.sit(); } else if (r() < 0.75) S.kick(); else S.back(); }, (S, t) => { if (due(t)) S.grab(); }); },
  sweepKick: (r) => { let i = 0; return blind(r, (S) => { if (free(S)) { const k = 1 + (i % (S.screens.length - 1)); if (!S.hides(k)) i++; face(S, k); } else if (S.view !== null) { if (S.kick()) S.back(); } }, masher(1 / 60)(r)); },
  sweepMash: (r) => { let i = 0; return blind(r, (S) => { if (free(S)) { const k = 1 + (i % (S.screens.length - 1)); if (!S.hides(k)) i++; face(S, k); } else if (S.view !== null) { if (S.kick()) S.back(); } }, masher(0.4)(r)); },
  doorKick: (r) => blind(r, (S) => { if (free(S)) face(S, first(3)); else if (S.view !== null) S.kick(); }, catcher(r)),
  camper: (r) => blind(r, (S) => { if (free(S)) face(S, first(3)); else if (S.view !== null && S.on(3).some((a) => a.state === 'cross')) S.kick(); }),
  camperCatch: (r) => blind(r, (S) => { if (free(S)) face(S, first(3)); else if (S.view !== null && S.on(3).some((a) => a.state === 'cross')) S.kick(); }, catcher(r)),
  gluedKick: (r) => blind(r, (S) => { if (free(S)) face(S, first(3)); else if (S.view !== null) S.kick(); }),
  ...Object.fromEntries(CAMP.map((p) => [`stay${p}Catch`, (r) => blind(r, (S) => { if (free(S)) face(S, first(p)); else if (S.view !== null && S.on(p).some((a) => a.state === 'cross')) S.kick(); }, catcher(r))])),
  ignoreJobs: person({ duped: 0.25, dwell: 0.7, catch: 0.9, ear: 0.85, check: 0.02, fooled: 0.5, react: 0.6, stay: 2.6, slip: 0.05, wait: 1e9, spare: 0, move: 0.5 }),
  starer: (r) => blind(r, (S) => { const a = S.crew.find((x) => x.state === 'cross'); if (free(S) && a) face(S, some(S, a.at, r)); }),
  starerCatch: (r) => blind(r, (S) => { const a = S.crew.find((x) => x.state === 'cross'); if (free(S) && a) face(S, some(S, a.at, r)); }, catcher(r)),
  nothing: () => () => {},
  ...(MODE === 'c' ? { ordinaryHear: person({ ...USUAL, hear: 'some', every: 7 }), ordinaryBoth: person({ ...USUAL, lamp: 'some', reach: 0.7, hear: 'some', every: 7 }), hearAlways: person({ ...USUAL, hear: 'always', every: 0.4 }), hearHold: person({ ...USUAL, hear: 'hold', every: 0.1 }), hearCamp: (r) => blind(r, (S) => { const a = S.crew.find((x) => x.state === 'cross' && x.last); if (S.power > 12) S.listen(true); else { S.listen(false); if (free(S) && a) S.look(a.at); else if (S.view !== null && S.on(S.screens[S.view].place).some((x) => x.state === 'cross')) S.kick(); } }, catcher(r)) } : {}),
  ...(NIGHT === 5 && LAMP ? { iceCamp: (r) => blind(r, (S) => { if (free(S)) face(S, first(3)); else if (S.view !== null) { const a = S.on(3).find((x) => x.state === 'cross'); if (a && !a.iced && S.R.ice) S.shine(true); else { S.shine(false); if (a) S.kick(); } } }, catcher(r)), ordinaryLamp: person({ ...USUAL, lamp: 'some', reach: 0.7 }), alwaysOn: person({ ...USUAL, lamp: 'always' }), tripRepair: dimmer(0.3, 0, true), tripDoor: dimmer(0.3, 3, true), tripStall: dimmer(1e9, 0, true), tripLate: dimmer(12, 0, true) } : {})
};

const table = {}, raw = {};
const all = { ice: 0, glued: 0, shaded: 0, soon: 99, moved: 0, twice: 0, exits: 0, hidden: 0, back: 99, seen: 99, elsewhere: 0, warn: 99, stuck: 0, wait: 0, lies: 0, plain: 99, bare: 0, guised: 0, legs: 0, props: 0, lone: 0, den: 0, cat: 0, glint: 99, brief: 0, blend: 0, lizard: 0, seam: 99, short: 0, clues: 0, reals: {}, doors: {} };
const names = Object.keys(BOTS).filter((k) => !only || only.split(',').includes(k));
if (PART) for (const name of names) {
  const make = BOTS[name];
  let loose = 0, caught = 0, saved = 0, win = 0, stuck = 0, kicks = 0, wrong = 0, sent = 0, done = 0, door = 0, moves = 0, trips = 0, burned = 0, listened = 0, ice = 0, darkOut = 0;
  const lost = [], wall = [];
  for (let n = PART[0]; n < N; n += PART[1]) {
    const S = createShift({ seed: n * 7919 + 13, shift: SHIFT, cover: L.cover, ...CREW, rules: { ...RULE, ...(RULE.hear ? { hear: { ...CREW.ease.hear, ...RULE.hear } } : {}), ...(RULE.lamp ? { lamp: { ...CREW.ease.lamp, ...RULE.lamp } } : {}), ...(RULE.ice ? { ice: { ...CREW.ease.ice, ...RULE.ice } } : {}), ...(RULE.gloom ? { gloom: { ...CREW.ease.gloom, ...RULE.gloom } } : {}), chance: RULE.chance === null ? null : { ...RULES.chance, ...RULE.chance } } });
    const act = make(random(n + 99)), legs = new Map(), told = [], frost = new Map(); let alive = 0;
    let t = 0, asked = 0, chances = 0, came = -99;
    const real = S.script.filter((e) => e.kind === 'real').length;
    const escaped = (a) => {
      const g = legs.get(a.who);
      if (a.wait >= S.R.linger) { all.glued++; return; }
      if (a.held >= S.R.shade) { all.shaded++; return; }
      all.exits++; all.seen = Math.min(all.seen, g.open); if (a.who === 'raccoon') { all.lone++; all.plain = Math.min(all.plain, g.plain); } if (a.who === 'leopard') { all.cat++; all.glint = Math.min(all.glint, g.plain); if (g.plain < LEAST) all.brief++; } if (a.who === 'chameleon') { all.lizard++; all.seam = Math.min(all.seam, g.plain); if (g.plain < LEAST) all.short++; } all.warn = Math.min(all.warn, t - g.latch);
      if (g.open < DT) all.hidden++;
      if (g.was) all.elsewhere++; else if (a.pauses <= S.R.pauses) all.back = Math.min(all.back, t - g.back);
    };
    while (!S.over && t < CAP) {
      act(S, t); if (!S.chance) alive += DT;
      const coat = S.crew.map((a) => [a.guise, a.p, a.at, a.state === 'kicked']);
      const before = S.crew.map((a) => (a.at > 0 && a.last ? S.blind(a.at) : ''));
      const froze = S.chance && [S.time, S.crew.filter((a) => a !== S.chance.a).map((a) => a.p + a.t + a.state).join()];
      S.update(DT); t += DT;
      if (froze && S.chance && (froze[0] !== S.time || froze[1] !== S.crew.filter((a) => a !== S.chance.a).map((a) => a.p + a.t + a.state).join())) all.moved++;
      for (const e of S.take()) {
        if (e.type === 'job' && !S.trips && S.crew.some((a) => a.state === 'cross' && a.last)) all.stuck++;
        if (e.type === 'ice') frost.set(e.who, alive); if (e.type === 'rush' || e.type === 'kick') { if (e.type === 'rush' && alive - frost.get(e.who) > all.ice) all.ice = alive - frost.get(e.who); frost.delete(e.who); }
        if (e.type === 'loose') { loose++; if (++chances > 1) all.twice++; escaped(S.chance.a); }
        if (e.type === 'caught') caught++;
        if (e.type === 'returned') came = t;
        if (e.type === 'gone' || e.type === 'loose') all.soon = Math.min(all.soon, t - came);
        if (e.type === 'look') asked = t;
        if (e.type === 'enter' && e.who !== 'sheep') legs.set(e.who, { blindFrom: t, open: 0, plain: 0, worn: false, back: -9, latch: 0, was: true });
        if (e.type === 'latch') { door++; legs.get(e.who).latch = t; legs.get(e.who).plain = 0; }
        if (e.type === 'talk') told.push({ ...e.clue, at: S.time, plan: S.plan.slice(), out: S.crew.filter((a) => a.kind === 'real' && a.route && a.state !== 'kicked').map((a) => ({ who: a.who, kind: 'real', route: a.route })) });
      }
      if (S.view !== null && S.zoomLeft <= 0 && asked) { all.wait = Math.max(all.wait, t - asked); asked = 0; }
      if (!froze) S.crew.forEach((a, k) => {
        const g = legs.get(a.who), [worn, p, place, down] = coat[k];
        if (['raccoon', 'leopard', 'chameleon'].includes(a.who) && place > 0) {
          const hidden = S.cams[place].crackle > 0.02 || S.cams[place].dark > 0 || down || a.state === 'kicked';
          if (worn !== a.guise && !hidden) all.bare++;
          if (worn && a.guise && a.at === place && a.p !== p && !hidden) all.props++;
          if (g && a.guise && !g.worn) { g.worn = true; all[{ leopard: 'den', chameleon: 'blend' }[a.who] || 'guised']++; }
        }
        if (!g || !a.last || (a.state !== 'cross' && a.state !== 'gone')) return;
        const dim = !!before[k];
        if (!dim && !S.cams[place]?.crackle && (!a.guise || S.watched(a.at)) && S.shown(a)) g.plain += DT;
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
      if (S.loss?.dark) darkOut++; else if (S.chance === null && !S.out.tried) escaped(S.out);
      lost.push(S.time);
    }
    if (S.over === 'clear') { win++; if (S.saved) saved++; wall.push(t); }
    kicks += S.kicks; wrong += S.wrong; sent += S.sent; done += S.done; moves += S.moves; trips += S.trips; burned += S.burned; listened += S.listened; ice += S.crew.filter((a) => a.iced).length;
  }
  raw[name] = { loose, caught, saved, win, stuck, kicks, wrong, sent, done, door, moves, trips, burned, listened, ice, darkOut, lost, wall };
}
if (PART) { process.stdout.write(JSON.stringify({ raw, all })); process.exit(0); }
const file = fileURLToPath(import.meta.url), queue = names.flatMap((name) => { const split = 4 * runs(name) / N; return Array.from({ length: split }, (_, i) => [name, i, split]); });
const one = ([name, i, split]) => new Promise((ok, no) => { const c = spawn(process.execPath, [file, String(runs(name)), name], { env: { ...process.env, PART: `${i}/${split}` } }); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.stderr.pipe(process.stderr); c.on('close', (code) => (code ? no(new Error(`${name} ${i} exit ${code}`)) : ok(JSON.parse(s)))); });
const LOW = ['soon', 'back', 'seen', 'warn', 'plain', 'glint', 'seam'], got = [];
await Promise.all(Array.from({ length: Math.max(2, Math.floor(cpus().length / 2)) }, async () => { while (queue.length) got.push(await one(queue.shift())); }));
for (const g of got) {
  for (const [k, v] of Object.entries(g.all)) {
    if (typeof v === 'object') for (const [q, n] of Object.entries(v)) all[k][q] = (all[k][q] || 0) + n;
    else all[k] = LOW.includes(k) ? Math.min(all[k], v) : ['wait', 'ice'].includes(k) ? Math.max(all[k], v) : all[k] + v;
  }
  for (const [name, r] of Object.entries(g.raw)) { const t = (raw[name] ||= { loose: 0, caught: 0, saved: 0, win: 0, stuck: 0, kicks: 0, wrong: 0, sent: 0, done: 0, door: 0, moves: 0, trips: 0, burned: 0, listened: 0, ice: 0, darkOut: 0, lost: [], wall: [] }); for (const [k, v] of Object.entries(r)) t[k] = Array.isArray(v) ? t[k].concat(v) : t[k] + v; }
}
for (const name of names) {
  const { loose, caught, saved, win, stuck, kicks, wrong, sent, done, door, moves, trips, burned, listened, darkOut, lost, wall } = raw[name], G = runs(name);
  const mid = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null);
  table[name] = { shifts: G, win: +(100 * win / G).toFixed(1), caught: loose ? +(100 * caught / loose).toFixed(1) : null, savedWin: +(100 * saved / G).toFixed(1), stuck, real: +(sent / G).toFixed(1), atDoor: +(door / G).toFixed(2), kicks: +(kicks / G).toFixed(1), wrong: +(wrong / G).toFixed(1), jobs: +(done / G).toFixed(1), moves: +(moves / G).toFixed(1), ...(NIGHT === 5 ? { trips: +(trips / G).toFixed(2), lamp: +(burned / G).toFixed(1), ...(MODE === 'c' ? { hear: +(listened / G).toFixed(1) } : {}), darkOut: +(100 * darkOut / G).toFixed(1) } : {}), lostAt: mid(lost), wonAt: mid(wall) };
}
console.log(`stage ${STAGE}: ${CREW.team.join(' ')}, first out ${CREW.star || 'anyone'}`);
if (process.env.TERSE) { for (const k of names) console.log(process.env.TERSE, k, JSON.stringify((({ win, atDoor, wrong, trips, lamp, hear, darkOut, stuck }) => ({ win, atDoor, wrong, trips, lamp, hear, darkOut, stuck }))(table[k]))); } else console.table(table);
console.log(`exits ${all.exits}, started and finished unseen ${all.hidden}, least time left after eyes came back ${all.back.toFixed(2)}s, least visible time on the last leg ${all.seen.toFixed(2)}s, left while the player was on another screen ${all.elsewhere}, least time from door sound to exit ${all.warn.toFixed(2)}s`);
console.log(`left behind the player's own chair after ${CREW.ease?.shade ?? RULE.shade ?? RULES.shade}s ${all.shaded}`);
console.log(`left after the player stayed zoomed elsewhere for ${RULES.linger}s ${all.glued}`);
console.log(`longest wait to see a screen ${all.wait.toFixed(2)}s, jobs started during a last leg ${all.stuck}, clues ${all.clues} false ${all.lies}, planned escapes ${JSON.stringify(all.reals)}`);
console.log(`disguised legs ${all.guised}, changed in plain sight ${all.bare}, disguise slid ${all.props}, raccoon escapes ${all.lone}, least time a raccoon could be told apart after the door sound ${all.plain.toFixed(2)}s`);
console.log(`leopard legs in the dark ${all.den}, escapes ${all.cat}, least time its eyes or body could be seen after the door sound ${all.glint.toFixed(2)}s, under 1.5 s ${all.brief}`);
console.log(`chameleon legs in camouflage ${all.blend}, escapes ${all.lizard}, least time it could be told apart after the door sound ${all.seam.toFixed(2)}s, under 1.5 s ${all.short}`);
console.log(`last chance: moved while frozen ${all.moved}, twice in one shift ${all.twice}, soonest exit after coming back ${all.soon.toFixed(2)}s`);
if (MODE && !only) {
  const lazy = Object.keys(table).filter((k) => /^(random|sweep|door|camper|glued|stay|nothing|starer$|trip|iceCamp|hearCamp)/.test(k)), worst = lazy.reduce((a, b) => (table[b].win > table[a].win ? b : a)), w = (k) => table[k]?.win, within = (k, a, b) => w(k) >= a && w(k) <= b;
  const checks = { careful: w('careful') >= 90, nothing: w('nothing') === 0, lazy: w(worst) <= 10, frozen: !all.moved && !all.twice && all.soon >= 3, seen: !all.hidden && all.back >= 3, guise: !all.bare && !all.props && all.plain >= LEAST, ice: all.ice < 3.2, always: w('alwaysOn') < w('ordinary'), ...(MODE === 'a' ? {} : { none: within('ordinary', 45, 55), lamp: within('ordinaryLamp', 60, 70) }), ...(MODE === 'c' ? { hear: within('ordinaryHear', 60, 70), both: within('ordinaryBoth', 70, 80), deaf: w('hearHold') < w('ordinary') && w('hearAlways') < w('ordinaryBoth') } : {}), stuck: Object.keys(table).every((k) => !/^(careful|ordinary|still|direct|distracted)/.test(k) || !table[k].stuck) };
  const ok = Object.values(checks).every(Boolean);
  console.log(`mode ${MODE}: longest freeze ${all.ice.toFixed(2)}s, best lazy ${worst} ${w(worst)}`, JSON.stringify(checks)); console.log(ok ? 'SIM_PASS' : 'SIM_FAIL'); process.exit(ok ? 0 : 1);
}
if (!only && NIGHT) {
  const [low, high] = { 1: [85, 90], 2: [77, 83], 3: [69, 75], 5: [50, 65] }[NIGHT], lazy = Object.keys(table).filter((k) => /^(random|sweep|door|camper|glued|stay|nothing|starer$|trip)/.test(k));
  const worst = lazy.reduce((a, b) => (table[b].win > table[a].win ? b : a));
  const checks = { careful: table.careful.win >= (NIGHT === 1 ? 99 : 95), ordinary: table.ordinary.win >= low && table.ordinary.win <= high, nothing: table.nothing.win === 0, lazy: table[worst].win <= 10, frozen: !all.moved && !all.twice && all.soon >= 3, disguise: !all.bare && !all.props && (NIGHT === 1 || all.guised > 0) && all.plain >= LEAST, seen: !all.hidden && all.back >= 3, jobs: !all.stuck && !all.lies, seat: table.still.win < table.ordinary.win, stuck: ['careful', 'ordinary', 'still', 'direct', 'distracted'].every((k) => !table[k].stuck) };
  if (NIGHT === 5) Object.assign(checks, { leopard: all.den > 0 && !all.brief });
  if (NIGHT === 5 && LAMP) Object.assign(checks, { lamp: table.ordinaryLamp.win >= 50 && table.ordinaryLamp.win <= 65, optional: table.ordinary.win >= 45, always: table.alwaysOn.win < table.ordinary.win, trip: ['tripRepair', 'tripDoor', 'tripStall', 'tripLate'].every((k) => table[k].win < table.ordinary.win), outages: table.ordinaryLamp.trips <= 0.5 });
  const ok = Object.values(checks).every(Boolean);
  console.log(`night ${NIGHT} ordinary ${table.ordinary.win} careful ${table.careful.win} best lazy ${worst} ${table[worst].win}`, JSON.stringify(checks)); console.log(ok ? 'SIM_PASS' : 'SIM_FAIL'); process.exit(ok ? 0 : 1);
}
if (!only) {
  const fair = !all.moved && !all.twice && all.soon >= 3 && all.guised > 0 && !all.bare && !all.props && all.plain >= LEAST && all.den > 0 === has('leopard') && !all.brief && all.blend > 0 === has('chameleon') && !all.short && !all.hidden && !all.stuck && !all.lies && all.back >= 3 && all.wait <= 2.02 && Object.keys(all.reals).every((k) => k === '3' || k === '4');
  const ok = fair && table.careful.win >= 90 && table.ordinary.win >= 50 && table.ordinary.win <= 65 && ['random', 'sweepKick', 'sweepMash', 'doorKick', 'camper', 'nothing', 'starer'].every((k) => table[k].win <= 5) && ['careful', 'ordinary', 'distracted'].every((k) => !table[k].stuck);
  console.log(ok ? 'SIM_PASS' : 'SIM_FAIL'); process.exit(ok ? 0 : 1);
}

import { createShift, random, screensFor, teamFor, nightFor, RULES } from '../js/core.js';
import { arrange } from '../js/layout.js';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const DT = 1 / 60, LEAST = 1.5 - 1e-9;
const N = Number(process.argv[2] || 1000);
const NIGHT = Number(process.env.NIGHT || 0), SHIFT = NIGHT || 3, STAGE = process.env.STAGE === 'all' ? 'all' : Number(process.env.STAGE || 0), LAMP = process.env.LAMP !== '0', LONG = NIGHT === 5 && process.env.LONG !== '0', CREW = NIGHT ? nightFor(NIGHT, LAMP, LONG) : teamFor(STAGE), has = (who) => CREW.team.includes(who);
const CAP = Number(process.env.CAP || (LONG ? 1500 : NIGHT ? 400 : 1800));
const only = process.argv[3];
const runs = (name) => ((name === 'ordinary' || name === 'ordinaryLamp') && !process.env.FLAT && (!only || process.env.BIG) ? N * 8 : N);
const PART = process.env.PART?.split('/').map(Number);
const RULE = JSON.parse(process.env.RULE || '{}'), GLOW = Number(process.env.GLOW ?? 0.15), COON = process.env.COON === '1', LAMPS = JSON.parse(process.env.LAMPS || 'null');
const SIX = () => [0, 0, 0, 0, 0, 0], TEMPO = () => ({ lost: SIX(), empty: SIX(), span: SIX(), gone: SIX(), trip: SIX(), rests: [[], [], [], [], [], []], power: SIX(), reach: SIX(), idle: 0, idles: [], tail: 0, crowd: 0, late: 0, ends: [], miss: 0 });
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
  let gold = false, lit = -1, rash = false, used = false, until2 = 0, rest = 0, sharp = 1, spots = true, eye = 0, heard = null, shift = 0, until = 0, target = -1, skip = new Map(), decided = null;
  return (S, t) => {
    if (S.chance) { grab(S); until = 0; decided = null; target = -1; return; }
    if (work(S, t)) { until = 0; decided = null; return; }
    if (S.view === null) {
      until = 0; decided = null; lit = -1; used = false; gold = false; sharp = 1; spots = r() < 1 - o.duped * 0.8; if (o.mind !== undefined) rash = r() > o.mind;
      if (!S.still()) return;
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
      if ((skip.get(place) || 0) > t || S.cams[place].dark > 0) return;
      if (S.hides(eye) && o.seat !== 'direct') { if (o.seat !== 'still' && r() < (fresh && heard[0] === place ? o.ear : o.move)) S.sit(); return; }
      const there = S.crew.find((a) => a.at === place && out(a)), clear = there ? (!S.shown(there) ? 0 : there.guise ? 1 - o.duped : 1 - S.veil(there, S.screens[eye].eye) * o.fooled) : 0;
      if (there ? r() < o.catch * clear * (S.broken(eye) ? 0.4 : 1) : r() < o.check * (fresh && heard[0] === place ? 3 : 1)) { target = eye; shift += o.react * (0.7 + r() * 0.6); }
      return;
    }
    if (o.lamp === 'always' && !S.lamp && S.zoomLeft <= 0 && S.lock <= 0 && t >= rest) { S.shine(true); lit = t; }
    if (S.lock > 0 || S.zoomLeft > 0) return;
    if (!until) until = t + o.stay * (0.8 + r() * 0.4);
    const here = S.screens[S.view], seen = S.on(here.place).filter(out), a = seen.find((x) => x.state === 'cross' && ((gold && x.who === 'leopard') || ((!x.guise || spots) && S.shown(x)))) || seen.find((x) => !x.guise);
    const doubt = !a || (a.who === 'leopard' && a.guise);
    if (o.lamp === 'some' && !used && doubt && (rash || S.power > 45) && t > until - o.stay * 0.85) { used = true; if (r() < o.reach && S.shine(true)) { lit = t; until2 = t + (o.hold || 1.1) + r() * 0.8; until = until2 + 0.2; } }
    if (S.lamp && !gold && t - lit > 0.5) {
      const cat = seen.find((x) => x.who === 'leopard' && x.guise && x.state === 'cross');
      gold = true; sharp = GLOW; if (COON) spots ||= r() < 1 - o.duped * 0.35;
      if (cat) decided = Math.min(decided ?? Infinity, t + o.react * (0.7 + r() * 0.6) * (1 + S.veil(cat, here.eye) * o.fooled * GLOW));
    }
    if (o.lamp === 'some' && S.lamp && t >= until2) S.shine(false);
    if (a && decided === null) decided = t + (a.guise ? 0.8 : 0) + o.react * (0.7 + r() * 0.6) * (1 + S.veil(a, here.eye) * o.fooled * sharp);
    if (a && decided !== null && t >= decided) {
      if (S.lamp) { S.shine(false); decided = t + 0.2; rest = t + 0.6; return; }
      const right = a.state === 'cross';
      if ((right || r() < o.slip)) S.kick(); else { skip.set(here.place, t + (a.who === 'sheep' ? 9 : 5)); S.back(); }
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
  ...(NIGHT === 5 && LAMP ? { ordinaryLamp: person({ ...USUAL, lamp: 'some', reach: 0.7, ...(LONG ? { mind: 0.6, reach: 1, hold: Number(process.env.HOLD || 1.5) } : {}) }), ...(LONG ? { sparingLamp: person({ ...USUAL, lamp: 'some', reach: 0.7, mind: 0.6 }) } : {}), alwaysOn: person({ ...USUAL, lamp: 'always' }), tripRepair: dimmer(0.3, 0, true), tripDoor: dimmer(0.3, 3, true), tripStall: dimmer(1e9, 0, true), tripLate: dimmer(12, 0, true) } : {})
};

const table = {}, raw = {};
const all = { glued: 0, shaded: 0, soon: 99, moved: 0, twice: 0, exits: 0, hidden: 0, back: 99, seen: 99, elsewhere: 0, warn: 99, stuck: 0, wait: 0, lies: 0, plain: 99, bare: 0, guised: 0, legs: 0, props: 0, lone: 0, den: 0, cat: 0, glint: 99, brief: 0, blend: 0, lizard: 0, seam: 99, short: 0, clues: 0, reals: {}, doors: {} };
const add = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = k === 'rests' ? a[k].map((x, i) => x.concat(v[i])) : k === 'idles' || k === 'ends' ? a[k].concat(v) : Array.isArray(v) ? v.map((x, i) => a[k][i] + x) : ['idle', 'crowd', 'late'].includes(k) ? Math.max(a[k], v) : a[k] + v; };
const names = Object.keys(BOTS).filter((k) => !only || only.split(',').includes(k));
if (PART) for (const name of names) {
  const make = BOTS[name];
  let loose = 0, caught = 0, saved = 0, win = 0, stuck = 0, kicks = 0, wrong = 0, sent = 0, done = 0, door = 0, moves = 0, trips = 0, burned = 0, darkOut = 0, uses = 0, visits = 0;
  const lost = [], wall = [], tempo = TEMPO();
  for (let n = PART[0]; n < N; n += PART[1]) {
    const S = createShift({ seed: n * 7919 + 13, shift: SHIFT, cover: L.cover, ...CREW, rules: { ...RULE, ...(LAMPS && LAMP ? { lamp: { ...CREW.ease.lamp, ...LAMPS } } : {}), chance: RULE.chance === null ? null : { ...RULES.chance, ...RULE.chance } } });
    const act = make(random(n + 99)), legs = new Map(), told = [];
    let t = 0, asked = 0, chances = 0, came = -99, calm = 0, idle = 0, longest = 0, from = 0, hourly = -1, late = 0; const exits = [];
    const real = S.script.filter((e) => e.kind === 'real').length;
    const escaped = (a) => {
      const g = legs.get(a.who);
      if (a.wait >= S.R.linger) { all.glued++; return; }
      if (a.held >= S.R.shade) { all.shaded++; return; }
      all.exits++; all.seen = Math.min(all.seen, g.open); if (a.who === 'raccoon') { all.lone++; all.plain = Math.min(all.plain, g.plain); } if (a.who === 'leopard') { all.cat++; all.glint = Math.min(all.glint, g.plain); if (g.plain < LEAST) all.brief++; } if (a.who === 'chameleon') { all.lizard++; all.seam = Math.min(all.seam, g.plain); if (g.plain < LEAST) all.short++; } all.warn = Math.min(all.warn, t - g.latch);
      if (g.open < DT) all.hidden++;
      if (g.was) all.elsewhere++; else if (a.pauses <= S.R.pauses) all.back = Math.min(all.back, t - g.back);
    };
    while (!S.over && t < CAP && !(LONG && t > 700 && S.wrong > 120)) {
      act(S, t);
      const coat = S.crew.map((a) => [a.guise, a.p, a.at, a.state === 'kicked']);
      const before = S.crew.map((a) => (a.at > 0 && a.last ? S.blind(a.at) : ''));
      const froze = S.chance && [S.time, S.crew.filter((a) => a !== S.chance.a).map((a) => a.p + a.t + a.state).join()];
      S.update(DT); t += DT;
      if (LONG && !S.over) {
        const h = Math.min(5, Math.floor(S.time / 90)), outs = S.crew.filter((a) => a.who !== 'sheep' && !['idle', 'kicked', 'home'].includes(a.state)).length, busy = S.crew.some((a) => a.who !== 'sheep' && a.state !== 'idle') || S.chance;
        if (h !== hourly) { hourly = h; tempo.power[h] += S.power; tempo.reach[h]++; }
        if (S.crew.some((a) => a.kind === 'real' && ['hint', 'gap', 'cross'].includes(a.state))) late = S.time;
        tempo.span[h] += DT; tempo.crowd = Math.max(tempo.crowd, outs);
        if (busy) { if (calm > 1) tempo.rests[from].push(+calm.toFixed(1)); calm = 0; } else { if (!calm) from = h; calm += DT; tempo.empty[h] += DT; }
        if (busy || S.job) { if (process.env.WHY && idle > 33) console.error(name, n, 'idle', idle.toFixed(1), 'until', S.time.toFixed(0), S.job?.kind, JSON.stringify(S.script.map((e) => [Math.round(e.at), e.kind]))); longest = Math.max(longest, idle); idle = 0; } else idle += DT;
      }
      if (froze && S.chance && (froze[0] !== S.time || froze[1] !== S.crew.filter((a) => a !== S.chance.a).map((a) => a.p + a.t + a.state).join())) all.moved++;
      for (const e of S.take()) {
        if (e.type === 'job' && !S.trips && S.crew.some((a) => a.state === 'cross' && a.last)) all.stuck++;
        if (e.type === 'loose') { loose++; if (++chances > (S.R.again ? 2 : 1)) all.twice++; exits.push({ who: e.who, cam: e.cam, at: S.time }); escaped(S.chance.a); }
        if (e.type === 'gone' && !S.out?.tried) exits.push({ who: e.who, cam: e.cam, at: S.time });
        if (e.type === 'overload') tempo.trip[Math.min(5, Math.floor(S.time / 90))]++;
        if (e.type === 'caught') caught++;
        if (e.type === 'lampon') uses++;
        if (e.type === 'zoom') visits++;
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
    const LIMIT = S.R.ahead || 1e9;
    for (const c of told) {
      const lies = all.lies;
      all.clues++;
      const reals = c.plan.filter((e) => e.kind === 'real' && e.at <= c.at + LIMIT), goal = (e) => e.route[e.route.length - 1];
      const after = S.script.filter((e) => c.plan.includes(e) && e.kind === 'real');
      const near = exits.filter((e) => e.at >= c.at && e.at <= c.at + LIMIT);
      if (c.type === 'next' && LONG && after[0]?.who === c.who && after[0].at > c.at + LIMIT) all.lies++;
      if (c.type === 'next' && ![after[0] || {}, ...c.out].some((e) => e.who === c.who && goal(e) === c.cam)) all.lies++;
      if (c.type === 'free' && [...reals, ...c.out].some((e) => goal(e) === c.cam)) all.lies++;
      if (c.type === 'free' && (LONG ? near.some((e) => e.cam === c.cam) : S.out && S.out.at === c.cam)) all.lies++;
      if (c.type === 'fake' && (reals.some((e) => e.who === c.who) || (LONG ? near.some((e) => e.who === c.who) : S.out && S.out.who === c.who))) all.lies++;
      if (c.type === 'quiet' && (reals.length || c.out.length)) all.lies++;
      if (all.lies > lies && process.env.WHY) console.error(name, n, 'lie', c.type, c.who, c.cam, JSON.stringify(c.out), JSON.stringify(reals), S.out?.who, S.out?.at);
    }
    all.reals[real] = (all.reals[real] || 0) + 1;
    if (!S.over) stuck++;
    if (S.over === 'out') {
      if (S.loss?.dark) darkOut++; else if (S.chance === null && !S.out.tried) escaped(S.out);
      lost.push(S.time); tempo.lost[Math.min(5, Math.floor(S.time / 90))]++;
    }
    tempo.idle = Math.max(tempo.idle, longest); tempo.idles.push(+longest.toFixed(1));
    if (S.over === 'clear') { win++; tempo.tail += late > 530 ? 1 : 0; tempo.ends.push(Math.round(late)); if (S.missed) tempo.miss++; if (S.saved) saved++; wall.push(t); }
    kicks += S.kicks; wrong += S.wrong; sent += S.sent; done += S.done; moves += S.moves; trips += S.trips; burned += S.burned;
  }
  raw[name] = { loose, caught, saved, win, stuck, kicks, wrong, sent, done, door, moves, trips, burned, darkOut, uses, visits, lost, wall, tempo };
}
if (PART) { process.stdout.write(JSON.stringify({ raw, all })); process.exit(0); }
const file = fileURLToPath(import.meta.url), queue = names.flatMap((name) => { const split = 4 * runs(name) / N; return Array.from({ length: split }, (_, i) => [name, i, split]); });
const one = ([name, i, split]) => new Promise((ok, no) => { const c = spawn(process.execPath, [file, String(runs(name)), name], { env: { ...process.env, PART: `${i}/${split}` } }); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.stderr.pipe(process.stderr); c.on('close', (code) => (code ? no(new Error(`${name} ${i} exit ${code}`)) : ok(JSON.parse(s)))); });
const LOW = ['soon', 'back', 'seen', 'warn', 'plain', 'glint', 'seam'], got = [];
await Promise.all(Array.from({ length: Number(process.env.WORKERS) || Math.max(2, Math.floor(cpus().length / 2)) }, async () => { while (queue.length) got.push(await one(queue.shift())); }));
for (const g of got) {
  for (const [k, v] of Object.entries(g.all)) {
    if (typeof v === 'object') for (const [q, n] of Object.entries(v)) all[k][q] = (all[k][q] || 0) + n;
    else all[k] = LOW.includes(k) ? Math.min(all[k], v) : k === 'wait' ? Math.max(all[k], v) : all[k] + v;
  }
  for (const [name, r] of Object.entries(g.raw)) { const t = (raw[name] ||= { loose: 0, caught: 0, saved: 0, win: 0, stuck: 0, kicks: 0, wrong: 0, sent: 0, done: 0, door: 0, moves: 0, trips: 0, burned: 0, darkOut: 0, uses: 0, visits: 0, lost: [], wall: [], tempo: TEMPO() }); for (const [k, v] of Object.entries(r)) if (k === 'tempo') add(t[k], v); else t[k] = Array.isArray(v) ? t[k].concat(v) : t[k] + v; }
}
for (const name of names) {
  const { loose, caught, saved, win, stuck, kicks, wrong, sent, done, door, moves, trips, burned, darkOut, uses, visits, lost, wall } = raw[name], G = runs(name);
  const mid = (a) => (a.length ? +a.sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null);
  table[name] = { shifts: G, win: +(100 * win / G).toFixed(1), caught: loose ? +(100 * caught / loose).toFixed(1) : null, savedWin: +(100 * saved / G).toFixed(1), stuck, real: +(sent / G).toFixed(1), atDoor: +(door / G).toFixed(2), kicks: +(kicks / G).toFixed(1), wrong: +(wrong / G).toFixed(1), jobs: +(done / G).toFixed(1), moves: +(moves / G).toFixed(1), ...(NIGHT === 5 ? { trips: +(trips / G).toFixed(2), lamp: +(burned / G).toFixed(1), uses: +(uses / G).toFixed(1), visits: +(visits / G).toFixed(1), darkOut: +(100 * darkOut / G).toFixed(1) } : {}), lostAt: mid(lost), wonAt: mid(wall) };
}
console.log(`stage ${STAGE}: ${CREW.team.join(' ')}, first out ${CREW.star || 'anyone'}`);
console.table(table);
console.log(`exits ${all.exits}, started and finished unseen ${all.hidden}, least time left after eyes came back ${all.back.toFixed(2)}s, least visible time on the last leg ${all.seen.toFixed(2)}s, left while the player was on another screen ${all.elsewhere}, least time from door sound to exit ${all.warn.toFixed(2)}s`);
console.log(`left behind the player's own chair after ${CREW.ease?.shade ?? RULE.shade ?? RULES.shade}s ${all.shaded}`);
console.log(`left after the player stayed zoomed elsewhere for ${RULES.linger}s ${all.glued}`);
console.log(`longest wait to see a screen ${all.wait.toFixed(2)}s, jobs started during a last leg ${all.stuck}, clues ${all.clues} false ${all.lies}, planned escapes ${JSON.stringify(all.reals)}`);
console.log(`disguised legs ${all.guised}, changed in plain sight ${all.bare}, disguise slid ${all.props}, raccoon escapes ${all.lone}, least time a raccoon could be told apart after the door sound ${all.plain.toFixed(2)}s`);
console.log(`leopard legs in the dark ${all.den}, escapes ${all.cat}, least time its eyes or body could be seen after the door sound ${all.glint.toFixed(2)}s, under 1.5 s ${all.brief}`);
console.log(`chameleon legs in camouflage ${all.blend}, escapes ${all.lizard}, least time it could be told apart after the door sound ${all.seam.toFixed(2)}s, under 1.5 s ${all.short}`);
console.log(`last chance: moved while frozen ${all.moved}, twice in one shift ${all.twice}, soonest exit after coming back ${all.soon.toFixed(2)}s`);
if (LONG) {
  const cut = (a, q) => (a.length ? a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))] : null), pct = (a, b) => +(100 * a / Math.max(1e-9, b)).toFixed(1);
  for (const name of names.filter((k) => ['careful', 'ordinary', 'ordinaryLamp', 'sparingLamp', 'distracted'].includes(k) || only)) {
    const q = raw[name].tempo, n = q.lost.reduce((a, b) => a + b, 0), G = runs(name);
    console.log(`\n${name}: longest idle ${q.idle.toFixed(1)}s (median night ${cut(q.idles, 0.5)}s, 95% ${cut(q.idles, 0.95)}s), most animals out ${q.crowd}, last runner gone at ${cut(q.ends, 0.1)}/${cut(q.ends, 0.5)}/${cut(q.ends, 0.9)} (after 530 ${pct(q.tail, raw[name].win)}%, final escape dropped ${pct(q.miss, raw[name].win)}%), early losses ${pct(q.lost[0] + q.lost[1] + q.lost[2], n)}%, worst hour ${pct(Math.max(...q.lost), n)}%`);
    console.table(Object.fromEntries(q.span.map((v, h) => [`0${h}`, { emptyPct: pct(q.empty[h], v), restMin: cut(q.rests[h], 0.05), restMid: cut(q.rests[h], 0.5), restMax: cut(q.rests[h], 0.95), lostPct: pct(q.lost[h], n), tripsPerNight: +(q.trip[h] / G).toFixed(3), powerAtStart: Math.round(q.power[h] / Math.max(1, q.reach[h])) }])));
  }
}
if (!only && NIGHT) {
  const [low, high] = { 1: [85, 90], 2: [77, 83], 3: [69, 75], 5: [50, 65] }[NIGHT], lazy = Object.keys(table).filter((k) => /^(random|sweep|door|camper|glued|stay|nothing|starer$|trip)/.test(k));
  const worst = lazy.reduce((a, b) => (table[b].win > table[a].win ? b : a));
  const checks = { careful: table.careful.win >= (NIGHT === 1 ? 99 : 95), ordinary: table.ordinary.win >= low && table.ordinary.win <= high, nothing: table.nothing.win === 0, lazy: table[worst].win <= 10, frozen: !all.moved && !all.twice && all.soon >= 3, disguise: !all.bare && !all.props && (NIGHT === 1 || all.guised > 0) && all.plain >= LEAST, seen: !all.hidden && all.back >= 3, jobs: !all.stuck && !all.lies, seat: table.still.win < table.ordinary.win, stuck: ['careful', 'ordinary', 'still', 'direct', 'distracted'].every((k) => !table[k].stuck) };
  if (NIGHT === 5) Object.assign(checks, { leopard: all.den > 0 && !all.brief });
  if (NIGHT === 5 && LAMP) Object.assign(checks, { lamp: table.ordinaryLamp.win >= 50 && table.ordinaryLamp.win <= 65, optional: table.ordinary.win >= 45, always: table.alwaysOn.win < table.ordinary.win, trip: ['tripRepair', 'tripDoor', 'tripStall', 'tripLate'].every((k) => table[k].win < table.ordinary.win), outages: table.ordinaryLamp.trips <= 0.5 });
  if (LONG) {
    const sum = (a) => a.reduce((x, y) => x + y, 0), q = ['ordinary', 'ordinaryLamp'].map((k) => raw[k].tempo), share = (v) => v.empty.map((x, h) => x / v.span[h]);
    Object.assign(checks, { careful: table.careful.win >= 90, lazy: table[worst].win <= 5, early: q.every((v) => sum(v.lost.slice(0, 3)) <= 0.25 * sum(v.lost)), spread: q.every((v) => Math.max(...v.lost) <= 0.45 * sum(v.lost)), idle: ['careful', 'ordinary', 'ordinaryLamp'].every((k) => raw[k].tempo.idle <= 35), calmer: q.every((v) => { const e = share(v); return e[0] > e[2] - 0.01 && e[0] >= e[1] - 0.015 && e[1] > e[2] && e[2] > e[4] && e[4] > e[5]; }), crowd: q.every((v) => v.crowd <= 2), real: ['ordinary', 'ordinaryLamp'].every((k) => table[k].wonAt <= 600), outages: table.ordinaryLamp.trips >= 1 && table.ordinaryLamp.trips <= 1.5, late: sum(q[1].trip.slice(0, 2)) <= 0.1 * table.ordinaryLamp.shifts && sum(q[1].trip.slice(3)) > sum(q[1].trip) / 2 });
  }
  const ok = Object.values(checks).every(Boolean);
  console.log(`night ${NIGHT} ordinary ${table.ordinary.win} careful ${table.careful.win} best lazy ${worst} ${table[worst].win}`, JSON.stringify(checks)); console.log(ok ? 'SIM_PASS' : 'SIM_FAIL'); process.exit(ok ? 0 : 1);
}
if (!only) {
  const fair = !all.moved && !all.twice && all.soon >= 3 && all.guised > 0 && !all.bare && !all.props && all.plain >= LEAST && all.den > 0 === has('leopard') && !all.brief && all.blend > 0 === has('chameleon') && !all.short && !all.hidden && !all.stuck && !all.lies && all.back >= 3 && all.wait <= 2.02 && Object.keys(all.reals).every((k) => k === '3' || k === '4');
  const ok = fair && table.careful.win >= 90 && table.ordinary.win >= 50 && table.ordinary.win <= 65 && ['random', 'sweepKick', 'sweepMash', 'doorKick', 'camper', 'nothing', 'starer'].every((k) => table[k].win <= 5) && ['careful', 'ordinary', 'distracted'].every((k) => !table[k].stuck);
  console.log(ok ? 'SIM_PASS' : 'SIM_FAIL'); process.exit(ok ? 0 : 1);
}

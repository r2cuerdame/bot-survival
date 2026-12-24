import { arrange } from './layout.js';
import { PLAN } from './plan.js';
import { spotAt } from './disguise.js';
import { seatAt, lidAt } from './lurk.js';
import { blendAt } from './blend.js';
import { LINKS, CHOOSE, MARKS, PLAIN, UNSEEN } from './links.js';

export const RULES = {
  length: 90,
  slide: 1.0,
  lean: 0.7,
  zoom: 0.9,
  static: 0.8,
  leave: 0.8,
  leaveStatic: 0.4,
  kickHit: 1.0,
  kickWrong: 1.3,
  dark: 3,
  rest: 5,
  first: 9,
  lastReal: 45,
  reals: [4, 4],
  feints: [2, 3],
  tail: [66, 74],
  noise: [8, 13],
  hint: 3.4,
  gap: [1.8, 2.6],
  dwellFrom: 2.7,
  dwellTo: 2.4,
  turned: 2.4,
  blip: 0.45,
  disguise: true,
  settle: 0.7,
  worth: 1.2,
  still: 2.6,
  slow: 0.35,
  creep: 4.5,
  open: 3.3,
  walkOut: 3.4,
  mercy: 2.5,
  after: 3.05,
  glimpse: 1.5,
  linger: 5,
  shade: 4,
  gazed: 10,
  absorbed: 25,
  pauses: 99,
  mop: 11,
  hold: 0.5,
  patience: 4,
  knocks: 3,
  knock: 0.42,
  turnAway: 1.6,
  lever: 2,
  relight: 0.24,
  pick: 0.9,
  talk: 5.6,
  jobs: [[20, 27], [44, 52], [66, 73]],
  jobsUntil: 82,
  lamp: null,
  gloom: null,
  ice: null,
  hear: null,
  wool: null,
  senses: null,
  ways: null,
  linked: null,
  choose: null,
  marks: null,
  hidden: null,
  stay: null,
  alarm: null,
  begin: null,
  chance: { warn: 1.2, pass: 1.1, grip: 0.4, quiet: 0.45, scene: 3.2, gone: 0.2, skip: 0.35 }
};

export const CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry', 'stairs', 'storage', 'fence'];
export const RUNNERS = ['rabbit', 'raccoon', 'giraffe', 'leopard', 'chameleon'];
export const TEAMS = [['rabbit', 'raccoon', 'giraffe'], ['rabbit', 'raccoon', 'giraffe', 'leopard'], ['raccoon', 'giraffe', 'leopard', 'chameleon']];
export const STARS = [null, 'leopard', 'chameleon'];
export const teamFor = (stage) => (stage === 'all' ? { team: RUNNERS, star: null } : { team: TEAMS[Math.min(stage, TEAMS.length - 1)], star: STARS[Math.min(stage, STARS.length - 1)], ease: stage ? { dwellFrom: 3.0, dwellTo: 2.7 } : {} });
export const LAST_DAY = 3;
export const NIGHTS = {
  1: { team: ['rabbit'], star: 'rabbit', kinds: [], sheep: false, ease: { solo: true, reals: [4, 4], feints: [1, 1], first: 8, lastReal: 50, tail: [72, 76], noise: [1e9, 1e9], jobs: [], dark: 5, patience: 1, dwellFrom: 2.4, dwellTo: 2.2, after: 4.6, pauses: 2 } },
  2: { team: ['rabbit', 'raccoon'], star: 'raccoon', kinds: ['screen'], sheep: false, ease: { solo: true, reals: [4, 4], feints: [2, 2], first: 8, lastReal: 56, tail: [72, 76], jobs: [[24, 32], [54, 62]], dwellFrom: 2.6, dwellTo: 2.3, after: 3.4, pauses: 1 } },
  3: { team: ['rabbit', 'raccoon'], star: null, kinds: ['phone'], sheep: true, ease: { solo: true, reals: [4, 4], feints: [2, 2], first: 8, lastReal: 52, tail: [72, 76], jobs: [[24, 32], [54, 62]], dwellFrom: 2.0, dwellTo: 1.8, open: 2.6, absorbed: 7, pauses: 1 } }
};
export const TRIAL = 5;
export const LAMP = { drain: 18, regen: 2, rest: 1, low: 35, crit: 15, after: 40, cover: 12, total: 20 };
const FIVE = { shift: TRIAL, twice: false, team: ['rabbit', 'raccoon', 'giraffe', 'leopard'], star: 'leopard', kinds: [], sheep: true, ease: { jobs: [], dwellFrom: 3.2, dwellTo: 2.9, absorbed: 10, pauses: 1 } };
export const nightFor = (n, lamp = true) => (n === TRIAL ? { ...FIVE, ease: { ...FIVE.ease, lamp: lamp ? LAMP : null } } : { shift: n, twice: false, ...NIGHTS[n] });
export const GLOOM = { rooms: [1, 5], from: 12, lead: [0, 3], lag: [5, 8], off: [10, 15], on: [5, 8], warn: 0.8 };
export const ICE = { hold: 2.5, still: 0.6, rush: 1, speed: 1.3, rest: 14 };
export const HEAR = { drain: 10, rise: 1.0, step: 0.3 };
export const WOOL = { night: GLOOM, first: [14, 26], gap: [26, 34], early: 0.3, worth: 7, at: { 1: [1, 3], 5: [2, 4] } };
export const STRONG = { ...LAMP, drain: 20, after: 15, cover: 8, total: 8 };
export const MODES = { a: {}, b: { lamp: STRONG, gloom: GLOOM, ice: ICE }, c: { lamp: STRONG, gloom: GLOOM, ice: ICE, hear: HEAR } };
export const choiceFor = (mode) => ({ shift: TRIAL, twice: false, team: ['rabbit', 'raccoon', 'giraffe'], star: null, kinds: [], sheep: true, ease: { jobs: [], dwellFrom: 3.1, dwellTo: 2.8, absorbed: 10, pauses: 1, lamp: LAMP, wool: WOOL, ...MODES[mode] } });
export const SENSES = { ear: true, prop: true, stay: true, restack: true, cost: 30, dur: 2, keep: 3, rest: 3, busy: 3, hold: 4, lag: 0.26, out: 2.38, sneeze: 1.76, duck: 1.72, spur: 4, speed: 1.35, early: 2, mend: [16, 24], haul: [6, 8], linger: 1.6, after: [1, 4] };
export const DEEP = { rooms: [1, 5], from: 8, lead: [0, 2], lag: [3, 6], off: [14, 20], on: [4, 6], warn: 0.8 };
const FLOCK = { ...WOOL, night: DEEP, first: [2, 8], gap: [9, 14] };
export const KNOCKS = { hall: ['boxes', 'bucket'], laundry: ['basket', 'washer'] };
export const WATCH = { 1: [0, 1, 2, 3], 2: [0, 1, 2, 3, 4], 3: [0, 1, 2, 3, 4, 5], 4: [0, 1, 2, 3, 4, 5] };
const QUIET = { ...SENSES, ear: false, prop: false, stay: false, restack: false };
const STEPS = {
  1: { team: ['rabbit'], sheep: false, ease: { ways: [[1, 3], [2]], begin: [5, 12], solo: true, feints: [1, 2], lastReal: 56, noise: [1e9, 1e9], dark: 5, dwellFrom: 2.4, dwellTo: 2.2, after: 4.6, pauses: 2, senses: QUIET } },
  2: { team: ['rabbit', 'raccoon'], sheep: false, ease: { ways: [[1, 3], [2], [4, 3]], begin: [5, 10], reals: [5, 5], feints: [3, 3], turned: 6, dark: 6, dwellFrom: 2.1, dwellTo: 1.8, pauses: 1, lamp: STRONG, gloom: { ...DEEP, rooms: [1] }, ice: ICE, senses: QUIET } },
  3: { team: ['rabbit', 'raccoon'], sheep: true, ease: { ways: [[1, 3], [2], [1, 5], [4, 3]], begin: [6, 12], dwellFrom: 2.6, dwellTo: 2.3, absorbed: 10, pauses: 1, lamp: STRONG, wool: FLOCK, gloom: DEEP, ice: ICE, senses: { ...SENSES, prop: false, stay: false, restack: false } } },
  4: { team: ['rabbit', 'raccoon'], sheep: true, ease: { ways: [[1, 5], [1, 3], [2], [1, 5], [4, 3]], begin: [6, 12], dwellFrom: 2.5, dwellTo: 2.2, absorbed: 10, pauses: 1, lamp: STRONG, wool: FLOCK, gloom: DEEP, ice: ICE, senses: SENSES } }
};
export const LAST_STEP = 4;
export const ROAM = { linked: LINKS, choose: CHOOSE, marks: MARKS, reals: [6, 6], dwellFrom: 1.8, dwellTo: 1.5, open: 2.6 };
export const BLIND = { ...ROAM, reals: [6, 6], lastReal: 60, open: 0.8, walkOut: 1.8, hidden: { rest: [0, 0], wool: 14, balk: 1.6, cap: 7, sound: false }, stay: { last: 0, mid: 1.8 }, ways: [[2], [1, 3], [1, 5], [4, 3], [1, 4, 3], [4, 1, 3], [4, 1, 5]] };
export const BRISK = { ...ROAM, reals: [5, 5], lastReal: 60, open: 2, walkOut: 2.8, stay: { last: 0.3, mid: 2 } };
export const ALARM = { rooms: [2, 3, 5], at: 0.3, tie: 0.6 };
export const CANS = { ...BRISK, alarm: ALARM };
export const senseFor = (night = 4, extra = {}) => { const { ease, ...rest } = STEPS[night]; return { shift: TRIAL, twice: false, star: null, kinds: [], places: WATCH[night], ...rest, ease: { jobs: [], ...ease, senses: { ...ease.senses, ...extra } } }; };
const HIDE = { raccoon: spotAt, leopard: seatAt, chameleon: blendAt };

const PATHS = {
  4: [[1, 3], [2]],
  5: [[1, 3], [2], [4, 3]],
  6: [[1, 3], [2], [4, 3], [1, 5]],
  7: [[1, 3], [2], [4, 3], [1, 5], [6, 2]],
  8: [[1, 3], [7, 2], [4, 3], [1, 5], [6, 2], [4, 7, 5]],
  9: [[1, 3, 8], [7, 2], [4, 3, 8], [1, 5], [6, 2], [4, 7, 5], [6, 8]]
};
const STOPS = Object.fromEntries(CAMS.map((id) => [id, PLAN[id]]));
const last = (route) => route[route.length - 1];
export const LAST = 7;
export const monitorsFor = (shift) => (shift === TRIAL ? 6 : Math.min(9, shift + 3));
const TWICE = { 6: ['hall', 'door', 'laundry'] };
export const screensFor = (shift, both = true) => {
  const count = monitorsFor(shift), twice = (both && TWICE[count]) || [];
  return CAMS.slice(0, count).flatMap((id, place) => (twice.includes(id) ? [{ place, eye: 'A' }, { place, eye: 'B' }] : [{ place, eye: 'A' }]));
};

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createShift({ seed = 1, shift = 1, rules = {}, cover, team = RUNNERS, star = null, ease = {}, twice = true, kinds = null, sheep = true, places = null } = {}) {
  const R = { ...RULES, ...ease, ...rules };
  const rnd = random(seed), fleece = random(seed ^ 0x2545f491), hands = random(seed ^ 0x3c6ef372), feet = random(seed ^ 0x1b873593), roll = (who) => (R.wool && who === 'sheep' ? fleece() : rnd());
  const count = monitorsFor(shift);
  const routes = R.ways || PATHS[count];
  const screens = places ? places.map((place) => ({ place, eye: 'A' })) : screensFor(shift, twice);
  const hides = cover || arrange(screens.length).cover;
  const eyes = Array.from({ length: count }, (_, p) => screens.map((s, i) => (s.place === p ? i : -1)).filter((i) => i >= 0));
  const mix = (a, b, k) => a + (b - a) * k;
  const crew = sheep ? [...team, 'sheep'] : team;

  const S = {
    R, shift, count, routes, screens, eyes,
    time: 0, wall: 0,
    view: null, want: null, wait: 0, zoomLeft: 0, lock: 0,
    side: rnd() < 0.5 ? -1 : 1, chair: 0,
    busy: false, leaving: false, over: null, out: null, done: 0,
    kicks: 0, wrong: 0, looked: Array(count).fill(0), loss: null, turns: 0, moves: 0, sent: 0, stayed: 0,
    plan: [], chore: 26 + rnd() * 8, noise: mix(...R.noise, rnd()),
    job: null, jobs: [], lit: 99, chance: null, chanced: !R.chance, saved: 0,
    lamp: false, hear: false, heard: 0, listened: 0, beamed: false, used: { lamp: 0, kick: 0, pass: 0, hear: 0, spared: 0, sheep: 0, scan: 0, prod: 0 }, scan: null, nudge: null, rests: {}, props: R.senses?.stay ? { boxes: 'up' } : null, lift: null, mend: null, bell: null, rung: null, marks: {}, trace: [], night: [], fold: [], power: 100, spare: 99, tripped: false, trips: 0, burned: 0, dim: 0, dusk: 0,
    events: [],
    cams: Array.from({ length: count }, () => ({ dark: 0, blip: 0, crackle: 0 })),
    crew: crew.map((who, i) => ({ who, slot: i, state: 'idle', at: 0, p: 0, t: 0, dur: 0, route: null, leg: 0, last: false, kind: null, turn: -1, rest: 0, act: roll(who) < 0.5 ? 0 : 1, actLeft: 3 + roll(who) * 5, trail: [], stops: [], stage: 0, move: null, leaving: false, stare: 0, guise: false, flip: null, lid: 0, big: 0, mask: 0, shut: false, dimmed: -1, here: 0, chore: {}, ice: null, iced: false, stun: 0, spur: 0, task: null, space: 'room', exit: '', road: null, then: '', aim: null }))
  };
  const order = kinds || ['screen', 'power', 'phone'].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  S.jobs = R.jobs.map(([from, to], i) => ({ kind: order[i % order.length], at: mix(from, to, rnd()) }));
  S.chair = S.side;
  if (R.gloom || R.wool) {
    const own = random(seed ^ 0x5bd1e995), { rooms, from, lead, lag, off, on } = R.gloom || R.wool.night;
    rooms.forEach((cam, i) => { let t = from + mix(...(i ? lag : lead), own()); while (t < R.length) { const to = t + mix(...off, own()); S.fold.push({ cam, from: t, to, told: 0 }); t = to + mix(...on, own()); } });
    if (R.gloom) S.night = S.fold;
    if (R.wool) S.chore = from + mix(...R.wool.first, fleece());
  }

  const emit = (type, extra) => S.events.push({ type, ...extra });
  const set = (a, state, dur = 0) => { a.state = state; a.t = 0; a.dur = dur; };
  const pace = () => Math.min(1, S.time / R.length);
  const settled = () => Math.abs(S.chair - S.side) < 0.001;
  S.hides = (i, side = S.chair) => (side < -0.35 && hides[-1].includes(i)) || (side > 0.35 && hides[1].includes(i));
  S.on = (i) => S.crew.filter((a) => a.at === i && a.state !== 'gap' && a.state !== 'home');
  S.away = () => !!S.job && (S.job.kind === 'power' || (S.job.kind === 'phone' && S.job.step !== 'ring'));
  S.broken = (i) => S.job?.kind === 'screen' && S.job.screen === i;
  S.failing = (p) => eyes[p].some(S.broken);
  S.facing = (p) => S.view !== null && screens[S.view].place === p;
  S.watched = (p) => S.facing(p) && S.zoomLeft <= 0;
  S.veil = (a, eye = 'A') => { let best = 0, near = 9; for (const [i, [p, v]] of (STOPS[CAMS[a.at]]?.stops || []).entries()) if (Math.abs(p - a.p) < near) { near = Math.abs(p - a.p); best = eye === 'B' ? STOPS[CAMS[a.at]].far[i] : S.toppled(a.at, p) ? 0 : v; } return near < 0.06 ? best : 0; };
  S.toppled = (cam, p) => !!S.props && Object.entries(STOPS[CAMS[cam]].leans || {}).some(([prop, at]) => at === p && S.props[prop] !== 'up');
  S.echo = (i) => S.crew.find((a) => a.at > 0 && a.state === 'cross' && STOPS[CAMS[a.at]].pair?.cam === CAMS[i] && (STOPS[CAMS[a.at]].pair.until ? a.p <= STOPS[CAMS[a.at]].pair.until : S.veil(a) >= 0.5));
  S.blind = (p) => {
    if (S.away() || S.lit <= eyes[p][0]) return 'forced';
    if ((S.want !== null && screens[S.want].place === p) || (S.facing(p) && S.zoomLeft > 0)) return 'forced';
    if (S.hear || (S.scanning() && S.scan.cam === null) || S.cams[p].dark > 0 || (S.view !== null && !S.facing(p))) return 'other';
    if (S.view === null && (eyes[p].every((i) => S.hides(i)) || S.lock > R.leave - R.leaveStatic)) return 'other';
    return '';
  };
  const blip = (i) => { S.cams[i].blip = R.blip; };
  const fits = (a, p) => R.disguise && a.state === 'cross' && !!HIDE[a.who]?.(CAMS[a.at], p);
  S.scanning = () => !!S.scan && !S.scan.done;
  S.lampOn = (p) => S.lamp && S.facing(p);
  S.gloomy = (p) => S.night.some((n) => n.cam === p && S.time >= n.from && S.time < n.to);
  S.hush = (p) => !!R.wool && !S.lampOn(p) && S.fold.some((n) => n.cam === p && S.time >= n.from && S.time < n.to);
  S.murk = (p) => {
    const n = S.night.find((x) => x.cam === p && S.time >= x.from - R.gloom.warn && S.time < x.to + 0.5);
    if (!n) return 0;
    if (S.time < n.from) { const u = 1 - (n.from - S.time) / R.gloom.warn; return (u > 0.05 && u < 0.2) || (u > 0.38 && u < 0.6) || u > 0.84 ? 0.75 : 0; }
    if (S.time >= n.to) { const u = (S.time - n.to) / 0.5; return (u > 0.12 && u < 0.34) || (u > 0.52 && u < 0.68) ? 0.6 : 0; }
    return 1;
  };
  S.stirs = (p) => S.crew.some((a) => a.at === p && p > 0 && ((a.state === 'mop' && !R.wool) || (['cross', 'back', ...(R.wool ? ['mop'] : [])].includes(a.state) && !S.frozen(a) && (!!a.move || (a.leaving && !(a.halt > 0)) || a.t < R.hear.step))));
  S.audible = (p) => S.hear && S.heard >= R.hear.rise && S.stirs(p);
  S.frozen = (a) => !!a.ice && a.ice.step !== 'rush';
  S.shown = (a) => a.who !== 'leopard' || !a.guise || lidAt(a.lid) > 0.5 || S.lampOn(a.at);
  S.sheltered = () => S.job?.kind !== 'power' || !R.lamp || (S.dusk < R.lamp.total && (S.dim < R.lamp.cover || !['off', 'turn', 'at'].includes(S.job.step)));
  const mask = (a) => { blip(a.at); S.cams[a.at].crackle = R.blip; };
  const change = (a, to) => { a.flip = { to, t: 0 }; mask(a); emit('guise', { who: a.who, cam: a.at, to, near: S.watched(a.at) }); };
  const dwell = (r = rnd) => mix(R.dwellFrom, R.dwellTo, pace()) * (0.85 + r() * 0.3);
  const between = () => mix(...R.gap, rnd());

  const { joined, doorAt, hop, metres, pathIn, route: wayTo, legs, between: among } = R.hidden ? UNSEEN : PLAIN;
  const pack = R.linked, pacing = (a) => pack.speed[a.who] ?? 1.1, sights = [];
  const known = (cam) => { let at = -99; for (const x of sights) if (x.cam === cam && x.from <= S.time - R.choose.late) at = Math.min(x.to, S.time - R.choose.late); return at; };
  const pickWay = (cams) => {
    if (cams.length < 2) return cams[0];
    const rank = cams.map((cam) => [known(cam), feet(), cam]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[2]);
    return feet() < R.choose.odds ? rank[0] : rank[1 + Math.floor(feet() * (rank.length - 1))];
  };
  const nexts = (path) => [...new Set(routes.filter((x) => x.length > path.length && path.every((c, i) => x[i] === c)).map((x) => x[path.length]))];
  function trek(a, via, goal, then) {
    if (a.at >= 0 && a.at !== 0) mask(a);
    Object.assign(a, { from: a.at, road: legs(a.space, a.p, via, goal), then, move: null, leaving: false, guise: false, flip: null, ice: null, stun: 0, exit: '' });
    set(a, 'walk');
    ride(a, 0);
  }
  const homeward = (a, then = 'home') => trek(a, a.who === 'sheep' ? wayTo(a.space, 'room') : R.hidden ? a.path.slice(0, -1).reverse() : [...a.trail.slice(0, -1).map((x) => CAMS[x.cam]).reverse(), 'room'], null, then);
  function ride(a, dt) {
    let far = dt * pacing(a);
    while (a.road.length) {
      const g = a.road[0]; g.done = g.done || 0;
      const go = Math.min(far, g.m - g.done); g.done += go; far -= go;
      const u = g.done / g.m;
      if (g.hop) { a.at = -1; a.move = null; if (g.done >= g.m - 1e-9) { a.space = g.hop; a.at = CAMS.indexOf(g.hop); a.p = g.p; if (R.hidden && a.at < 0) thud(a.space); if (a.at > 0) { mask(a); emit('pass', { who: a.who, cam: a.at }); } } }
      else { a.p = mix(g.from, g.to, u); a.move = { from: g.from, to: g.to, t: u, dur: 1, jump: false }; }
      if (g.done < g.m - 1e-9) return;
      a.road.shift(); a.move = null;
    }
    const then = a.then; a.road = null; a.then = '';
    if (then === 'fold') fold(a);
    else if (then === 'lift') set(a, 'mop');
    else if (then === 'home' || then === 'landed') {
      Object.assign(a, { at: 0, p: 0, route: null }); set(a, 'idle'); blip(0);
      a.rest = then === 'landed' ? (a.dizzy ? R.ice.rest : pack.rest) : Math.max(a.rest, 1.5);
      if (then === 'landed') { a.dizzy = false; emit('landed', { who: a.who }); }
    }
  }

  const doorTo = (space, cam, came = '') => { const all = among(space, CAMS[cam]); if (!all.length) return CAMS[cam]; const fresh = all.filter((s) => s !== came), some = fresh.length ? fresh : all; return some[some.length > 1 ? Math.floor(feet() * some.length) : 0]; };
  function depart(a) { a.part = CAMS.includes(a.aim) ? '' : 'in'; leaveTo(a, 'gap', hop(a.space, a.aim) / pacing(a)); }
  function through(a) {
    if (a.part === 'in') {
      const from = a.space, done = a.route.slice(0, a.leg); let cam = a.route[a.leg];
      a.space = a.aim; a.path.push(a.space); a.p = doorAt(a.space, from); a.balked = 0; a.inside = S.wall;
      if (a.kind === 'real') { cam = pickWay(nexts(done).filter((c) => joined(a.space, CAMS[c]))); a.route = routes.find((x) => x[done.length] === cam && done.every((c, i) => x[i] === c)); }
      a.aim = CAMS[cam]; a.part = 'cross'; const m = metres(a.space, a.p, doorAt(a.space, a.aim)) / pacing(a);
      a.span = { from: a.p, to: doorAt(a.space, a.aim), dur: m }; set(a, 'gap', m + mix(...R.hidden.rest, feet()));
      thud(a.space);
    } else if (a.part === 'cross') { a.p = a.span.to; a.part = ''; set(a, 'gap', hop(a.space, a.aim) / pacing(a)); }
  }

  function thud(space) { if (!R.hidden.sound) return; S.thud = { space, t: S.wall }; emit('thud', { space }); }
  function balk(a) {
    if ((a.balked += 0.4) < R.hidden.balk) return;
    const done = a.route.slice(0, a.leg), cam = a.route[a.leg], other = a.kind === 'real' && S.wall - a.inside < R.hidden.cap ? nexts(done).filter((c) => c !== cam && joined(a.space, CAMS[c]) && !S.crew.some((b) => b !== a && b.at === c)) : [];
    a.balked = 0;
    if (!other.length) { a.kind = null; homeward(a); return; }
    const next = pickWay(other); a.route = routes.find((x) => x[done.length] === next && done.every((c, i) => x[i] === c)); a.aim = CAMS[next]; a.part = 'cross';
    a.span = { from: a.p, to: doorAt(a.space, a.aim), dur: metres(a.space, a.p, doorAt(a.space, a.aim)) / pacing(a) }; set(a, 'gap', a.span.dur);
  }

  function draft() {
    const some = ([a, b]) => a + Math.floor(rnd() * (b - a + 1));
    const n = some(R.reals), m = some(R.feints), list = [];
    let prev = 0, start = R.first, before = null, twice = null;
    if (R.begin) start = mix(...R.begin, rnd());
    for (let i = 0; i < n; i++) {
      if (R.begin) {
        const open = routes.filter((r) => `${r}` !== twice), route = open[Math.floor(rnd() * open.length)];
        twice = `${route}` === before ? before : null; before = `${route}`;
        list.push({ kind: 'real', at: mix(start, R.lastReal, i / (n - 1)) + (i ? (rnd() - 0.5) * 7 : 0), route });
        continue;
      }
      const free = routes.filter((r) => last(r) !== prev), open = free.length ? free : routes, route = i ? open[Math.floor(rnd() * open.length)] : routes[0];
      prev = last(route);
      list.push({ kind: 'real', at: mix(R.first, R.lastReal, i / (n - 1)) + (i ? (rnd() - 0.5) * 4 : 0), route });
    }
    const slots = list.slice(1).map((e, i) => (e.at + list[i].at) / 2).map((at) => [rnd(), at]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    [mix(...R.tail, rnd()), ...slots].slice(0, m).forEach((at, i) => list.push({ kind: i && rnd() < 0.35 ? 'peek' : 'feint', at, route: [routes[Math.floor(rnd() * routes.length)][0]], turn: rnd() < 0.5 ? 0 : 1 }));
    list.sort((a, b) => a.at - b.at);
    const order = team.map((w) => [w === star ? -1 : rnd(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    list.forEach((e, i) => { e.who = order[i % order.length]; });
    return list;
  }
  S.plan = draft();
  S.script = S.plan.slice();

  function direct(dt) {
    S.noise -= dt;
    if (S.noise <= 0) {
      S.noise = mix(...R.noise, rnd());
      const calm = S.cams.map((_, i) => i).filter((i) => i > 0 && eyes[i].length && !S.facing(i) && S.cams[i].dark <= 0 && !S.failing(i) && !S.on(i).length);
      if (calm.length && !S.away() && !pack) { const cam = calm[Math.floor(rnd() * calm.length)]; blip(cam); emit('noise', { cam }); }
    }
    const e = S.plan[0];
    if (!e || S.time < e.at || S.cams[0].dark > 0) return;
    const a = S.crew.find((x) => x.who === e.who);
    if (a.state !== 'idle' || a.rest > 0) return;
    if (R.solo && S.crew.some((x) => x.who !== 'sheep' && x.state !== 'idle')) return;
    S.plan.shift();
    Object.assign(a, { kind: e.kind, route: e.route, turn: e.turn ?? -1, leg: 0, trail: [], move: null, leaving: false, big: 0, mask: 0, shut: false, dimmed: -1, here: 0, chore: {}, ice: null, iced: false, stun: 0, spur: 0 });
    if (R.choose) { const first = pickWay(nexts([])); a.route = e.kind === 'real' ? routes.find((x) => x[0] === first) : [first]; }
    a.exit = ''; if (R.hidden) { a.space = 'room'; a.path = ['room']; a.part = ''; a.aim = doorTo('room', a.route[0]); } set(a, 'hint', R.hint);
    blip(0);
    emit('hint', { who: a.who, to: a.route[0] });
    if (e.kind === 'real') S.sent++;
  }

  function enter(a) {
    const to = a.route[a.leg];
    if (S.crew.some((b) => b !== a && !b.task && b.state !== 'walk' && b.at === to && (R.wool || b.who !== 'sheep'))) { a.t = a.dur - 0.4; if (R.hidden && !CAMS.includes(a.space)) balk(a); return; }
    if (pack && R.choose && a.kind === 'real') { const done = a.route.slice(0, a.leg + 1), more = nexts(done); if (more.length) { const next = pickWay(more); a.route = routes.find((x) => x[done.length] === next && done.every((c, i) => x[i] === c)); } }
    a.at = to;
    a.last = a.kind === 'real' && a.leg === a.route.length - 1;
    const here = STOPS[CAMS[to]];
    if (pack) {
      const next = a.kind === 'real' ? a.route[a.leg + 1] : (() => { const more = nexts([to]); return more.length ? more[Math.floor(feet() * more.length)] : undefined; })();
      a.aim = next === undefined ? null : CAMS[next]; a.came = R.hidden ? a.space : CAMS[a.from]; a.space = CAMS[to];
      if (R.hidden) { a.path.push(a.space); if (a.aim) a.aim = doorTo(a.space, next, a.came); }
      a.stops = pathIn(a.space, a.came, a.aim, here.stops.map(([p]) => p)).map((p) => ({ p, hold: dwell() * (R.stay ? (a.last ? R.stay.last : R.stay.mid) : 1) }));
    } else a.stops = here.stops.map(([p]) => ({ p, hold: dwell() }));
    if (a.last) a.stops.push({ p: here.open, hold: R.open });
    Object.assign(a, { p: a.stops[0].p, stage: 0, move: null, leaving: false, stare: 0, seen: 0, held: 0, halt: 0, mercy: R.mercy, wait: 0, pauses: 0, blinded: false, flip: null, here: 0, chore: {} });
    set(a, 'cross', a.stops.reduce((k, x) => k + x.hold, 0));
    a.guise = !S.facing(to) && fits(a, a.p);
    a.trail.push({ cam: to, time: S.time });
    mask(a);
    if (pack) { a.guise = false; a.p = doorAt(a.space, a.came); a.exit = ''; moveTo(a, a.stops[0].p); }
    emit('enter', { who: a.who, cam: to });
  }

  function leaveTo(a, state, dur) { a.from = a.at; if (a.at >= 0) mask(a); a.at = -1; a.move = null; a.guise = false; a.flip = null; a.ice = null; a.stun = 0; set(a, state, dur); }

  function moveTo(a, to) {
    if (pack) {
      a.move = { from: a.p, to, t: 0, dur: 1, jump: false, m: metres(a.space, a.p, to) }; a.stare = 0; a.guise = false; mask(a);
      emit('move', { who: a.who, cam: a.at, near: S.watched(a.at) });
      return;
    }
    const jump = !S.watched(a.at);
    a.move = { from: a.p, to, t: 0, dur: jump ? R.blip : R.creep, jump };
    a.stare = 0;
    if (jump) mask(a);
    emit('move', { who: a.who, cam: a.at, near: !jump });
  }

  function glide(a, dt) {
    const m = a.move;
    m.t += pack ? dt * (S.watched(a.at) && !bored(a) ? pack.creep : pacing(a)) / Math.max(m.m, 0.01) : dt;
    a.p = m.jump ? (m.t >= m.dur / 2 ? m.to : m.from) : mix(m.from, m.to, Math.min(1, m.t / m.dur));
    if (m.jump && a.p === m.to) a.guise = fits(a, m.to);
    if (m.t < m.dur) return;
    a.p = m.to; a.move = null; a.t = 0;
    if (a.exit) { const out = a.exit; a.exit = ''; if (out === 'home') homeward(a); else { const cam = a.route[a.leg + 1], next = R.hidden ? a.aim : CAMS[cam]; a.leg++; if (R.marks?.rooms.includes(a.at) && R.marks.who.includes(a.who)) S.trace.push({ cam: a.at, who: a.who, to: R.hidden ? next : cam, t: S.time }); if (R.hidden) depart(a); else leaveTo(a, 'gap', hop(a.space, next) / pacing(a)); } return; }
    if (a.state === 'cross' && a.last && a.stage === a.stops.length - 1) { if (HIDE[a.who] && R.disguise) a.seen = 0; emit('latch', { who: a.who, cam: a.at }); }
  }

  const leaveBy = (a, out) => { a.exit = out; moveTo(a, doorAt(a.space, out === 'home' ? a.came : a.aim)); };
  const note = (a) => { S.loss ||= { who: a.who, cam: a.at, trail: a.trail.map((x) => x.cam), facing: S.view === null ? null : screens[S.view].place, big: a.big, mask: a.mask, shut: a.shut, dimmed: a.dimmed, here: a.here, chore: { ...a.chore }, looked: S.looked.slice(), tried: false, chance: false }; };

  const bored = (a) => a.big + a.mask > R.gazed;
  const remains = (a) => a.leaving ? (1 - a.p) / (1 - STOPS[CAMS[a.at]].open) * R.walkOut : 99;

  function walkOut(a, dt, blind) {
    if (blind === 'forced') {
      if (S.sheltered()) return;
      if (R.wool && a.halt > 0) { a.halt -= dt; return; }
      a.p += dt * (1 - STOPS[CAMS[a.at]].open) / R.walkOut;
      if (a.p < 1) return;
      a.p = 1; note(a); S.loss.dark = true; set(a, 'gone'); S.over = 'out'; S.out = a; emit('gone', { who: a.who, cam: a.at });
      return;
    }
    if (a.halt > 0) { a.halt -= dt; return; }
    const left = remains(a);
    if (blind === 'other' && S.view !== null) a.wait += dt;
    if (left <= 0.4 && a.wait < R.linger && a.held < R.shade && (a.seen < R.glimpse || (blind && a.mercy > 0))) {
      a.mercy -= dt;
      if (S.view === null && (S.hear || eyes[a.at].every((i) => S.hides(i)))) a.held += dt;
      return;
    }
    const open = STOPS[CAMS[a.at]].open;
    a.p += dt * (S.watched(a.at) && !bored(a) ? R.slow : 1) * (1 - open) / R.walkOut;
    if (a.p < 1) return;
    a.p = 1;
    if (!S.chanced && S.stayed < R.absorbed) { if (S.view === null || S.lock <= 0) loosen(a); return; }
    note(a); set(a, 'gone'); S.over = 'out'; S.out = a; emit('gone', { who: a.who, cam: a.at });
  }

  function loosen(a) {
    S.loss = null; note(a); S.loss.chance = true;
    S.chanced = true;
    S.chance = { step: 'warn', t: 0, wall: 0, a, who: a.who, cam: a.at, from: rnd() < 0.5 ? -1 : 1, side: S.side, tap: -9, tried: false, hit: false };
    Object.assign(S, { beamed: false, view: null, want: null, zoomLeft: 0, lock: 0, busy: false, leaving: false, side: 0 });
    dark(); S.listen(false); S.scan = null; S.nudge = null; a.ice = null;
    set(a, 'gone');
    emit('loose', { who: a.who, cam: a.at, from: S.chance.from });
  }

  function pursue(dt) {
    const c = S.chance, { warn, pass, gone, scene } = R.chance;
    c.t += dt; c.wall += dt;
    if (c.step === 'warn' && c.t >= warn) { c.step = 'pass'; c.t -= warn; emit('dash', { who: c.who, from: c.from }); }
    else if (c.step === 'pass' && c.t >= pass + gone) { S.chance = null; S.side = c.side; S.over = 'out'; S.out = c.a; S.out.tried = true; S.loss.tried = c.tried; emit('gone', { who: c.who, cam: c.cam }); }
    else if (c.step === 'scene' && c.t >= scene) settle();
  }

  function settle() {
    const { a, side } = S.chance;
    S.chance = null; S.loss = null; S.saved++; S.side = side; S.lock = 0.3;
    Object.assign(a, { at: 0, p: 0, space: 'room', exit: '', route: null, kind: null, move: null, leaving: false, guise: false, flip: null, last: false, rest: R.rest });
    set(a, 'idle');
    blip(0);
    S.crew.forEach((b) => { b.ice = null; if (b.leaving) b.halt = Math.max(b.halt, R.after - remains(b)); });
    emit('returned', { who: a.who });
  }

  S.grab = () => {
    const c = S.chance;
    if (!c || c.step === 'scene') return false;
    const { pass, grip, quiet } = R.chance, quick = c.wall - c.tap < quiet;
    c.tap = c.wall;
    if (c.step === 'warn' || quick || c.tried || c.t > pass) return false;
    c.tried = true;
    c.hit = Math.abs(c.t - pass / 2) <= grip / 2;
    c.at = c.t / pass;
    if (c.hit) { c.step = 'scene'; c.t = 0; }
    emit(c.hit ? 'caught' : 'missed', { who: c.who, late: c.at > 0.5 });
    return c.hit;
  };

  S.skip = () => { const c = S.chance; if (c?.step !== 'scene' || c.t < R.chance.skip) return false; settle(); return true; };

  S.flee = (who) => {
    if (S.over || S.chance) return false;
    const a = S.crew.find((x) => x.who === who), route = routes[0];
    S.chanced = false; S.plan = S.plan.filter((e) => e.who !== who || e.at > S.time + 8);
    Object.assign(a, { at: last(route), p: 1, route, leg: route.length - 1, last: true, kind: 'real', trail: route.map((cam) => ({ cam, time: S.time })), move: null, leaving: true, guise: false, flip: null });
    loosen(a);
    return true;
  };

  function chill(a, dt) {
    if (!a.ice) {
      if (a.iced || a.flip || a.move?.jump || !S.lampOn(a.at)) return false;
      a.iced = true; a.ice = { step: 'hold', t: 0 };
      emit('ice', { who: a.who, cam: a.at });
    }
    const c = a.ice, next = (step) => { c.step = step; c.t = 0; emit(step === 'still' ? 'thaw' : 'rush', { who: a.who, cam: a.at }); };
    c.t += dt;
    if (c.step === 'hold' && (c.t >= R.ice.hold || !S.lampOn(a.at))) next('still');
    else if (c.step === 'still' && c.t >= R.ice.still) next('rush');
    else if (c.step === 'rush' && c.t >= R.ice.rush) a.ice = null;
    if (S.frozen(a) && a.last && S.blind(a.at)) a.blinded = true;
    return S.frozen(a);
  }

  const calm = (a, cam) => S.crew.every((b) => b === a || (b.at !== cam && !(['hint', 'gap'].includes(b.state) && b.route?.[b.leg] === cam)));
  const shade = (cam, need) => S.fold.find((n) => n.cam === cam && S.time >= n.from && n.to - S.time >= need);

  function graze(a, dt) {
    S.chore -= dt;
    if (S.chore > 0) return;
    const cam = R.wool.night.rooms.filter((c) => shade(c, R.wool.worth + (R.hidden ? R.hidden.wool : pack ? 6 : 1.4)) && calm(a, c)).sort((x, y) => (x === a.from) - (y === a.from))[0];
    if (cam === undefined) return;
    a.route = [cam]; a.leg = 0;
    if (pack) { trek(a, wayTo('room', CAMS[cam]), foldAt(cam)[0], 'fold'); return; }
    leaveTo(a, 'gap', 1.4);
  }

  const foldAt = (cam) => { const here = STOPS[CAMS[cam]], [from, to] = R.wool.at[cam]; return [...here.stops.map(([p]) => p), here.open].slice(from, to + 1); };
  function fold(a) {
    const cam = a.route[0], n = shade(cam, 4);
    if (!n || S.crew.some((b) => b !== a && b.state !== 'walk' && b.at === cam)) { if (pack) { S.chore = 3; homeward(a); return; } a.at = 0; a.route = null; S.chore = 3; set(a, 'idle'); return; }
    const spots = foldAt(cam);
    Object.assign(a, { at: cam, from: cam, stops: spots.map((p) => ({ p, hold: dwell(fleece) })), stage: 0, p: spots[0], move: null, leaving: false, halt: 0, stare: 0, big: 0, mask: 0, ice: null, iced: false, bare: false });
    set(a, 'mop'); mask(a);
    emit('enter', { who: 'sheep', cam });
  }

  function dust(a, dt) {
    if (R.ice && chill(a, dt)) return;
    const watched = S.watched(a.at), faced = S.facing(a.at);
    a.bare ||= !shade(a.at, faced ? 0 : R.wool.early);
    const dusk = !a.bare;
    if (watched) a.big += dt;
    if (a.move) { glide(a, dt); return; }
    if (watched) a.stare += dt;
    a.t += dt * (watched && dusk && !bored(a) ? (a.stare < R.still ? 0 : R.slow) : 1);
    if (dusk || faced) {
      if (a.t < a.stops[a.stage].hold) return;
      if (dusk && a.stage < a.stops.length - (faced ? 1 : 2)) { moveTo(a, a.stops[++a.stage].p); return; }
    }
    a.from = a.at; if (pack) homeward(a); else leaveTo(a, 'home', 1.4); S.chore = mix(...R.wool.gap, fleece());
  }

  const helper = S.crew.find((a) => a.who === 'sheep'), HALL = CAMS.indexOf('hall');
  function tidy(dt) {
    const E = R.senses, a = helper, L = S.lift, k = a.task;
    if (L) {
      const was = L.t / L.dur; L.t = Math.min(L.dur, L.t + dt);
      for (const u of [0.338, 0.598, 0.858]) if (was < u && L.t / L.dur >= u) emit('stack', { cam: HALL });
      if (L.t >= L.dur) { S.lift = null; S.props[L.prop] = 'up'; a.task = { step: 'stay', t: 0 }; }
    } else if (k?.step === 'stay') {
      if ((k.t += dt) < E.linger) return;
      a.task = null; if (pack) homeward(a); else leaveTo(a, 'home', 1.4); S.chore = mix(...E.after, hands());
    } else if (k) {
      if ((k.t += dt) < 1.4 || S.nudge || a.state === 'walk') return;
      if (a.at !== HALL) { a.p = last(STOPS.hall.stops)[0]; a.at = HALL; mask(a); emit('enter', { who: 'sheep', cam: HALL }); }
      Object.assign(a, { from: HALL, route: [HALL], leg: 0, stops: [{ p: a.p, hold: 0 }], stage: 0, move: null, leaving: false, halt: 0, stare: 0, big: 0, mask: 0, ice: null, iced: false, stun: 0, bare: true });
      set(a, 'mop'); k.step = 'lift'; S.mend = null;
      S.props.boxes = 'lifting'; S.lift = { prop: 'boxes', t: 0, dur: mix(...E.haul, hands()) };
    } else if (S.mend !== null && (S.mend -= dt) <= 0 && !(a.at > HALL && S.facing(a.at)) && a.state !== 'walk') {
      if (a.at !== HALL) { if (pack) trek(a, wayTo(a.space, 'hall'), last(STOPS.hall.stops)[0], 'lift'); else leaveTo(a, 'gap', 1.4); }
      Object.assign(a, { route: [HALL], leg: 0, task: { step: 'come', t: 0 } }); if (!pack) a.move = null;
    }
  }

  function step(a, dt) {
    if (a.task && a.state !== 'walk') return;
    const dark = a.at >= 0 && S.cams[a.at].dark > 0;
    if (dark && a.state !== 'kicked' && (S.wrong < R.patience || (a.last && a.state === 'cross' && a.stage >= a.stops.length - 1))) { a.blinded = a.shut = true; a.dimmed = a.at; if (a.ice) chill(a, dt); return; }
    a.rest = Math.max(0, a.rest - dt);
    if (a.state === 'walk') { ride(a, dt); return; }
    if (a.stun > 0) { a.stun = Math.max(0, a.stun - dt); if (['cross', 'back', 'mop'].includes(a.state)) { if (a.last && S.blind(a.at)) a.blinded = true; return; } }
    if (a.spur > 0) { a.spur = Math.max(0, a.spur - dt); if (!a.leaving && ['hint', 'gap', 'cross'].includes(a.state)) dt *= R.senses.speed; }
    if (a.state === 'cross' || a.state === 'back') {
      if (R.ice && chill(a, dt)) return;
      if (a.ice && !(a.leaving && (a.halt > 0 || a.pauses))) dt *= R.ice.speed;
      const watched = S.watched(a.at), blind = S.blind(a.at);
      if (watched && a.state === 'cross') { a.here += dt; if (a.guise) a.mask += dt; else a.big += dt; }
      const busy = S.away() ? S.job.kind : S.view !== null && S.broken(S.view) ? 'screen' : '';
      if (busy) a.chore[busy] = (a.chore[busy] || 0) + dt;
      a.lid = a.guise ? a.lid + dt : 0;
      if (a.last) {
        if (!blind && !a.flip && (!a.guise || watched) && S.shown(a) && S.cams[a.at].crackle <= 0) a.seen += dt;
        if (a.blinded && !blind && a.leaving && a.pauses++ < R.pauses) a.halt = Math.max(a.halt, R.after - remains(a));
        a.blinded = !!blind;
      }
      if (a.flip) {
        a.flip.t += dt;
        if (!watched) a.t += dt;
        if (a.flip.t >= R.blip / 2) a.guise = a.flip.to;
        if (a.flip.t >= R.blip) a.flip = null;
        return;
      }
      if (a.move) { glide(a, dt); return; }
      if (a.leaving) { walkOut(a, dt, blind); return; }
      if (watched) a.stare += dt;
      a.t += dt * (watched && !bored(a) ? (a.stare < R.still ? 0 : R.slow) : 1);
      if (a.state === 'back') {
        if (a.t < R.turned) return;
        if (a.stage > 0) moveTo(a, a.stops[--a.stage].p); else if (pack) leaveBy(a, 'home'); else leaveTo(a, 'home', 1.2);
        return;
      }
      const left = a.stops[a.stage].hold + (a.last && S.failing(a.at) ? 2 : 0) - a.t;
      if (left > 0) {
        if (!a.guise && !S.facing(a.at) && a.t > R.settle && left > R.worth && fits(a, a.p)) change(a, true);
        return;
      }
      const held = blind === 'forced' && S.sheltered();
      const goes = a.turn === a.stage || (a.stage < a.stops.length - 1 || (pack && !a.last) ? watched : a.last && !held);
      if (a.guise && goes) { change(a, false); return; }
      if (a.turn === a.stage) { a.turn = -1; a.t = 0; a.state = 'back'; a.stare = 0; S.turns++; emit('turn', { who: a.who, cam: a.at }); }
      else if (a.stage < a.stops.length - 1) moveTo(a, a.stops[++a.stage].p);
      else if (!a.last && pack) leaveBy(a, 'on');
      else if (!a.last) { a.leg++; leaveTo(a, 'gap', between()); }
      else if (!held) { a.leaving = true; emit('creak', { who: a.who, cam: a.at }); }
      return;
    }
    if (a.state === 'mop' && R.wool) { dust(a, dt); return; }
    a.t += dt;
    if (a.state === 'idle') {
      a.actLeft -= dt;
      if (a.actLeft <= 0) { a.act = 1 - a.act; a.actLeft = 4 + roll(a.who) * 5; }
      if (a.who === 'sheep' && R.wool) graze(a, dt);
      else if (a.who === 'sheep') {
        S.chore -= dt;
        if (S.chore <= 0) {
          a.route = [1 + Math.floor(rnd() * (S.count - 1))];
          leaveTo(a, 'gap', 1.4);
        }
      }
    } else if (a.state === 'hint' && a.t >= a.dur) {
      if (a.kind === 'peek') { blip(0); a.route = null; a.rest = 2; set(a, 'idle'); emit('turn', { who: a.who, cam: 0 }); } else if (R.hidden) depart(a); else leaveTo(a, 'gap', pack ? hop('room', CAMS[a.route[0]]) / pacing(a) : between());
    } else if (a.state === 'gap' && a.part) {
      if (a.part === 'cross') a.p = mix(a.span.from, a.span.to, Math.min(1, a.t / Math.max(a.span.dur, 0.001)));
      if (a.t >= a.dur) through(a);
    } else if (a.state === 'gap' && a.t >= a.dur) {
      if (a.who === 'sheep' && R.wool) fold(a);
      else if (a.who === 'sheep') { a.at = a.route[0]; a.p = 0; set(a, 'mop', R.mop + rnd() * 4); emit('enter', { who: 'sheep', cam: a.at }); } else enter(a);
    } else if (a.state === 'home' && a.t >= a.dur) { a.at = 0; a.route = null; set(a, 'idle'); a.rest = Math.max(a.rest, 1.5); blip(0); }
    else if (a.state === 'mop') {
      const inn = Math.min(1, a.t / 2.4);
      const out = Math.max(0, (a.t - a.dur + 2.4) / 2.4);
      a.p = 0.5 * (inn - out);
      if (a.t >= a.dur) { leaveTo(a, 'home', 1.4); S.chore = 24 + rnd() * 12; }
    } else if (pack && a.state === 'kicked' && a.t >= R.kickHit) homeward(a, 'landed');
    else if (a.state === 'kicked' && a.t >= a.dur) { a.at = 0; a.guise = false; a.route = null; set(a, 'idle'); a.rest = a.dizzy ? R.ice.rest : R.rest; a.dizzy = false; emit('landed', { who: a.who }); }
  }

  S.clue = () => {
    const goal = (e) => last(e.route), reals = S.plan.filter((e) => e.kind === 'real');
    const out = S.crew.filter((a) => a.kind === 'real' && ['hint', 'gap', 'cross'].includes(a.state));
    const used = [...reals, ...out].map(goal);
    const all = [];
    if (reals.length) all.push({ type: 'next', who: reals[0].who, cam: goal(reals[0]) });
    const spare = [];
    [...new Set(routes.map(last))].filter((c) => !used.includes(c)).forEach((cam) => spare.push({ type: 'free', cam }));
    team.filter((w) => S.plan.some((e) => e.who === w && e.kind === 'feint') && !reals.some((e) => e.who === w) && !out.some((a) => a.who === w)).forEach((who) => spare.push({ type: 'fake', who }));
    if (all.length && (!spare.length || rnd() < 0.6)) return all[0];
    if (!spare.length && out.length) return { type: 'next', who: out[0].who, cam: goal(out[0]) };
    return spare.length ? spare[Math.floor(rnd() * spare.length)] : { type: 'quiet' };
  };

  S.still = () => !S.hear && !S.scanning() && S.view === null && S.want === null && S.lock <= 0 && settled();

  S.look = (i) => {
    if (S.over || S.chance || !screens[i] || S.away() || !S.still()) return false;
    S.want = i;
    S.wait = R.lean;
    emit('look', { cam: screens[i].place, screen: i });
    return true;
  };

  S.sit = () => {
    if (S.over || S.chance || S.away() || !S.still()) return false;
    S.side = -S.side;
    S.moves++;
    emit('sit', { side: S.side });
    return true;
  };

  const dark = () => { if (!S.lamp) return; S.lamp = false; S.spare = 0; emit('lampoff'); };
  S.lampable = () => !!R.lamp && !S.scanning() && !S.over && !S.chance && !S.away() && !S.tripped && S.view !== null && S.zoomLeft <= 0 && !S.leaving && S.cams[screens[S.view].place].dark <= 0;
  S.shine = (on) => {
    if (!on) { dark(); return false; }
    if (S.lamp || !S.lampable()) return false;
    S.lamp = true; S.beamed = true; S.used.lamp++;
    emit('lampon', { cam: screens[S.view].place });
    return true;
  };

  S.hearable = () => !!R.hear && !S.over && !S.chance && !S.job && !S.tripped && S.view === null && S.want === null && S.lock <= 0 && settled();
  S.listen = (on) => {
    if (!on) { if (S.hear) { S.hear = false; S.spare = 0; emit('deaf'); } return false; }
    if (S.hear || !S.hearable()) return false;
    S.hear = true; S.heard = 0; S.used.hear++;
    emit('hear');
    return true;
  };

  S.scanable = () => !!R.senses?.ear && !S.over && !S.chance && !S.job && !S.tripped && !S.lamp && !S.scanning() && S.power >= R.senses.cost && S.want === null && S.lock <= 0 && S.zoomLeft <= 0 && !S.leaving && (S.view === null ? settled() : S.cams[screens[S.view].place].dark <= 0);
  const voices = (cam) => S.crew.filter((a) => a.at > 0 && (cam === null || a.at === cam) && ['cross', 'back', 'mop', 'walk'].includes(a.state)).map((a) => ({ cam: a.at, who: a.who, way: 0 }));
  S.listenIn = () => {
    if (S.scanning()) { S.scan = null; S.spare = 0; emit('unscan'); return false; }
    if (!S.scanable()) return false;
    const cam = S.view === null ? null : screens[S.view].place;
    S.scan = { t: 0, dur: R.senses.dur, done: false, cam, hear: voices(cam) }; S.used.scan++;
    emit('scan', { cam });
    return true;
  };

  const stirUp = (cam) => {
    const near = S.crew.filter((a) => a.who !== 'sheep' && a.at !== cam && ['hint', 'gap', 'cross'].includes(a.state)).sort((a, b) => b.leg - a.leg || b.p - a.p)[0];
    if (near) near.spur = R.senses.spur; else if (S.plan[0]) S.plan[0].at = Math.max(S.time, S.plan[0].at - R.senses.early);
  };
  S.prodable = (prop) => !!R.senses?.prop && !S.over && !S.chance && !S.away() && !S.tripped && !S.lamp && !S.scanning() && S.view !== null && S.zoomLeft <= 0 && S.lock <= 0 && !S.leaving && !S.broken(S.view) && S.cams[screens[S.view].place].dark <= 0 && !!KNOCKS[CAMS[screens[S.view].place]]?.includes(prop) && !(prop === 'bucket' && [CAMS.indexOf('door'), 'store'].includes(S.marks[HALL]?.raccoon?.to)) && !S.rests[prop] && !(S.nudge && S.nudge.t < R.senses.busy);
  S.prod = (prop) => {
    if (!S.prodable(prop)) return false;
    const cam = screens[S.view].place, acts = {}, E = R.senses, state = S.props?.[prop];
    if (state && state !== 'up') { S.nudge = { cam, prop, t: 0, acts }; emit('prod', { cam, prop, acts }); return true; }
    for (const a of S.on(cam)) {
      if (a.task) continue;
      const act = { cross: 'out', mop: 'sneeze', back: 'duck' }[a.state];
      if (!act) continue;
      acts[a.who] = act; a.stun = E.lag + E[act]; a.ice = null;
      if (act === 'out') { a.guise = false; a.flip = null; }
    }
    S.nudge = { cam, prop, t: 0, acts, ...(state ? { fell: true } : {}) }; S.used.prod++;
    if (state) { S.props[prop] = 'down'; if (E.restack && helper) S.mend = mix(...E.mend, hands()); } else S.rests[prop] = { t: 0, dur: E.rest };
    stirUp(cam);
    emit('prod', { cam, prop, acts });
    return true;
  };

  S.hangable = () => !!R.alarm && !S.over && !S.chance && !S.away() && !S.tripped && !S.lamp && !S.scanning() && S.view !== null && S.zoomLeft <= 0 && S.lock <= 0 && !S.leaving && !S.broken(S.view) && S.cams[screens[S.view].place].dark <= 0 && R.alarm.rooms.includes(screens[S.view].place) && S.bell?.cam !== screens[S.view].place;
  S.hang = () => { // one string of cans: hangs in one room at a time, falls when a runner goes past
    if (!S.hangable()) return false;
    S.bell = { cam: screens[S.view].place, t: S.time }; S.lock = R.alarm.tie; S.busy = true; S.used.hang = (S.used.hang || 0) + 1;
    emit('hang', { cam: S.bell.cam });
    return true;
  };
  function ring(a, was) {
    if (!S.bell || a.who === 'sheep' || a.at !== S.bell.cam || a.state !== 'cross' || !(was < R.alarm.at && a.p >= R.alarm.at)) return;
    S.rung = { cam: a.at, t: S.time }; S.bell = null; emit('clatter', { cam: a.at });
  }

  function sense(dt) {
    const E = R.senses, c = S.scan, n = S.nudge;
    if (c) {
      c.t += dt;
      if (!c.done) {
        S.power = Math.max(0, S.power - E.cost / E.dur * Math.min(dt, Math.max(0, E.dur - c.t + dt))); S.spare = 0;
        c.hear = voices(c.cam);
        if (c.t >= c.dur) { c.done = true; emit('heard', { cam: c.cam, hear: c.hear }); }
      } else if (c.t >= c.dur + E.keep) S.scan = null;
    }
    if (n && (n.t += dt) >= E.hold) S.nudge = null;
    for (const [k, v] of Object.entries(S.rests)) if ((v.t += dt) >= v.dur) delete S.rests[k];
    if (E.restack && S.props && helper) tidy(dt);
  }

  function burn(dt) {
    const { regen, rest, low, crit } = R.lamp, was = S.power;
    if (S.lamp && !S.lampable()) dark();
    if (S.hear && !S.hearable()) S.listen(false);
    if (S.lamp || S.hear) {
      S.power = Math.max(0, S.power - (S.lamp ? R.lamp.drain : R.hear.drain) * dt); if (S.lamp) S.burned += dt; else { S.listened += dt; S.heard += dt; }
      if (was > low && S.power <= low) emit('low'); else if (was > crit && S.power <= crit) emit('crit');
      if (S.power <= 0) { dark(); S.listen(false); S.tripped = true; }
    } else if (S.job?.kind === 'power') { S.dim += dt; S.dusk += dt; }
    else if (!S.tripped && !S.scanning()) { S.spare += dt; if (S.spare > rest) S.power = Math.min(100, S.power + regen * dt); }
  }

  S.back = () => {
    if (S.over || S.view === null || S.scanning()) return false;
    dark();
    if (S.lock > 0) { S.leaving = true; return true; }
    emit('back', { screen: S.view });
    if (S.beamed) S.used[S.crew.some((a) => a.who === 'sheep' && a.at === screens[S.view].place && a.iced) ? 'spared' : 'pass']++;
    S.beamed = false;
    S.scan = null; S.view = null; S.zoomLeft = 0; S.lock = R.leave; S.leaving = false;
    return true;
  };

  S.kick = (aim = null) => {
    if (S.over || S.lock > 0 || S.view === null || S.zoomLeft > 0 || S.away() || S.lamp || S.scanning()) return null;
    const screen = S.view, i = screens[screen].place;
    if (S.cams[i].dark > 0) return null;
    if (S.broken(screen)) {
      S.job.knocks++;
      S.lock = R.knock;
      S.busy = true;
      const fixed = S.job.knocks >= R.knocks;
      emit('knock', { cam: i, screen, n: S.job.knocks, fixed });
      if (fixed) finishJob();
      return 'knock';
    }
    const here = S.on(i);
    const only = aim && helper?.who === aim && helper.task && helper.at === i && helper.state === 'mop' ? helper : null;
    const runner = !only && here.filter((a) => a.state === 'cross').sort((a, b) => b.p - a.p)[0];
    if (runner) {
      runner.hitAt = runner.p; runner.move = null; runner.leaving = false; runner.kind = null; runner.exit = '';
      runner.dizzy = !!runner.ice; runner.flip = null; runner.ice = null; runner.stun = 0;
      if (S.beamed) S.used.kick++;
      S.beamed = false;
      set(runner, 'kicked', R.kickHit + 1.6);
      S.lock = R.kickHit; S.kicks++;
      emit('kick', { cam: i, screen, who: runner.who, guise: runner.guise });
      return 'hit';
    }
    if (here.some((a) => a.state === 'kicked')) return null;
    const victim = only || here.find((a) => a.state === 'back') || here.find((a) => a.state === 'mop') || here.find((a) => a.state === 'walk') || (i === 0 ? here.find((a) => a.state === 'hint') || here[0] : null);
    S.lock = R.kickWrong; S.wrong++; if (victim?.who === 'sheep') S.used.sheep++;
    if (S.lift && victim === helper) { S.props[S.lift.prop] = 'down'; S.lift = null; helper.task = { step: 'stay', t: 0 }; S.mend = mix(...R.senses.mend, hands()); }
    if (S.beamed) S.used.kick++;
    S.beamed = false;
    S.cams[i].dark = R.dark + R.kickWrong;
    emit('wrong', { cam: i, screen, who: victim?.who || null, why: !victim ? (S.echo(i) ? 'echo' : 'empty') : i === 0 ? 'room' : victim.state });
    return 'wrong';
  };

  function finishJob() {
    const kind = S.job.kind;
    S.job = null; S.done++;
    if (kind === 'power' && R.lamp) { S.power = R.lamp.after; S.spare = 0; S.dim = 0; }
    emit('done', { kind });
  }

  S.start = (kind) => {
    if (S.job || S.over) return false;
    if (kind === 'screen') {
      const calm = screens.map((_, i) => i).filter((i) => { const { place } = screens[i]; return place > 0 && i !== S.view && i !== S.want && S.cams[place].dark <= 0 && !S.crew.some((a) => a.at === place); });
      if (!calm.length) return false;
      const screen = calm[Math.floor(rnd() * calm.length)];
      S.job = { kind, screen, cam: screens[screen].place, knocks: 0, t: 0 };
    } else if (kind === 'power') {
      S.job = { kind, step: 'off', t: 0, grip: false, held: 0 };
      S.lit = 0; S.beamed = false; S.view = null; S.want = null; S.zoomLeft = 0; S.lock = 0; S.leaving = false;
    } else {
      S.job = { kind, step: 'ring', t: 0 };
    }
    emit('job', { kind, cam: S.job.cam, screen: S.job.screen });
    return true;
  };

  S.act = () => {
    const j = S.job;
    if (S.over || S.chance || !j) return false;
    if (j.kind === 'power' && j.step === 'off') { j.step = 'turn'; j.t = 0; emit('turnaway', { kind: j.kind }); return true; }
    if (j.kind === 'phone' && j.step === 'ring' && S.still()) { j.step = 'pick'; j.t = 0; j.from = S.side; S.side = 0.5; emit('pick'); return true; }
    return false;
  };

  S.grip = (on) => {
    const j = S.job;
    if (j?.kind !== 'power' || j.step !== 'at' || j.grip === on) return;
    j.grip = on;
    emit(on ? 'grip' : 'slip');
  };

  function relight() {
    const j = S.job;
    if (j.step === 'off') Object.assign(j, { step: 'light', t: 0 });
    else if (j.step === 'turn' || j.step === 'at') { j.t = j.step === 'turn' ? Math.max(0, R.turnAway - j.t) : 0; j.step = 'back'; j.grip = false; emit('power'); }
  }

  function work(dt) {
    const j = S.job;
    if (S.tripped) {
      if (j) S.job = null;
      S.tripped = false; S.trips++; S.dim = 0; S.busy = false;
      emit('overload');
      S.start('power');
      return;
    }
    if (!j) {
      const next = S.jobs[0];
      if (!next || S.time < next.at) return;
      if (S.time > R.jobsUntil) { S.jobs = []; return; }
      if (S.lock > 0 || S.zoomLeft > 0 || S.want !== null || S.cams.some((c) => c.dark > 0) || S.crew.some((a) => a.last && a.state === 'cross')) return;
      if (S.crew.some((a) => a.who !== 'sheep' && a.state === 'gap' && a.kind === 'real' && a.leg === a.route.length - 1)) return;
      if (S.start(next.kind)) S.jobs.shift();
      return;
    }
    j.t += dt;
    if (j.kind === 'power') {
      if (j.step === 'turn' && j.t >= R.turnAway) { j.step = 'at'; j.t = 0; emit('arrive'); }
      else if (j.step === 'at') {
        j.held = j.grip ? j.held + dt : Math.max(0, j.held - dt * 2.5);
        if (j.held >= R.lever) { j.step = 'back'; j.t = 0; emit('power'); }
      } else if (j.step === 'back' && j.t >= R.turnAway) { j.step = 'light'; j.t = 0; }
      else if (j.step === 'light') {
        const n = Math.min(screens.length, 1 + Math.floor(j.t / R.relight));
        while (S.lit < n) emit('lit', { screen: S.lit++ });
        if (j.t >= screens.length * R.relight) { S.lit = 99; finishJob(); }
      }
    } else if (j.kind === 'phone') {
      if (j.step === 'pick' && j.t >= R.pick) { j.step = 'talk'; j.t = 0; j.clue = S.clue(); emit('talk', { clue: j.clue }); }
      else if (j.step === 'talk' && j.t >= R.talk) { j.step = 'down'; j.t = 0; S.side = j.from; emit('hang'); }
      else if (j.step === 'down' && j.t >= R.pick) finishJob();
    }
  }

  S.update = (dt) => {
    if (S.over) return;
    S.wall += dt;
    if (S.chair !== S.side) {
      const d = S.side - S.chair;
      S.chair = Math.abs(d) <= dt * 2 / R.slide ? S.side : S.chair + Math.sign(d) * dt * 2 / R.slide;
    }
    if (S.chance) { pursue(dt); return; }
    if (S.want !== null) {
      S.wait -= dt;
      if (S.wait <= 0) { S.view = S.want; S.want = null; S.scan = null; S.zoomLeft = R.zoom; S.looked[screens[S.view].place]++; emit('zoom', { cam: screens[S.view].place, screen: S.view }); }
    }
    S.stayed = S.view === null ? 0 : S.stayed + dt;
    if (R.choose && S.view !== null) { const cam = screens[S.view].place, x = sights[sights.length - 1]; if (x && x.cam === cam && S.time - x.to < 0.1) x.to = S.time; else sights.push({ cam, from: S.time, to: S.time }); }
    if (S.zoomLeft > 0) S.zoomLeft = Math.max(0, S.zoomLeft - dt);
    if (S.lock > 0) {
      S.lock = Math.max(0, S.lock - dt);
      if (!S.lock) S.busy = false;
      if (!S.lock && S.leaving) S.back();
    }
    S.cams.forEach((c, i) => { c.blip = Math.max(0, c.blip - dt); c.crackle = Math.max(0, c.crackle - dt); if (c.dark > 0) { c.dark = Math.max(0, c.dark - dt); if (!c.dark) emit('signal', { cam: i }); } });
    if (R.marks) S.trace = S.trace.filter((m) => { if (S.facing(m.cam)) return true; (S.marks[m.cam] ||= { raccoon: null, rabbit: null })[m.who] = { to: m.to, t: m.t }; emit('mark', m); return false; });
    if (R.senses) sense(dt);
    if (R.lamp) burn(dt);
    work(dt);
    if (S.time >= R.length) { if (S.job?.kind !== 'power') { S.over = 'clear'; emit('clear'); } return; }
    for (const a of S.crew) { const was = a.p; step(a, dt); if (R.alarm) ring(a, was); if (S.over || S.chance) return; }
    if (S.cams.every((c) => c.dark <= 0)) S.time = Math.min(R.length, S.time + dt);
    for (const n of S.night) { const k = S.time >= n.to ? 3 : S.time >= n.from ? 2 : S.time >= n.from - R.gloom.warn ? 1 : 0; if (k !== n.told) { n.told = k; emit(['', 'flicker', 'gloom', 'bright'][k], { cam: n.cam }); } }
    direct(dt);
    if (S.time >= R.length) { if (S.job?.kind === 'power') relight(); else { S.over = 'clear'; emit('clear'); } }
  };

  S.take = () => S.events.splice(0);
  return S;
}

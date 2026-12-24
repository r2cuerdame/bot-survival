import { arrange } from './layout.js';
import { PLAN } from './plan.js';
import { spotAt } from './disguise.js';
import { seatAt, lidAt } from './lurk.js';
import { blendAt } from './blend.js';
import { WALK, WAYS } from './walk.js';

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
  fuzz: [6, 11],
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
  walk: WALK,
  haste: 0.2,
  chance: { warn: 1.2, pass: 1.1, grip: 0.4, quiet: 0.45, scene: 3.2, gone: 0.2, skip: 0.35 }
};

export const CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry', 'stairs', 'storage', 'fence'];
export const RUNNERS = ['rabbit', 'raccoon', 'giraffe', 'leopard', 'chameleon'];
export const TEAMS = [['rabbit', 'raccoon', 'giraffe'], ['rabbit', 'raccoon', 'giraffe', 'leopard'], ['raccoon', 'giraffe', 'leopard', 'chameleon']];
export const STARS = [null, 'leopard', 'chameleon'];
export const teamFor = (stage) => (stage === 'all' ? { team: RUNNERS, star: null } : { team: TEAMS[Math.min(stage, TEAMS.length - 1)], star: STARS[Math.min(stage, STARS.length - 1)], ease: stage ? { dwellFrom: 3.0, dwellTo: 2.7 } : {} });
export const LAST_DAY = 3;
export const NIGHTS = {
  1: { team: ['rabbit'], star: 'rabbit', kinds: [], sheep: false, ease: { solo: true, reals: [4, 4], feints: [1, 1], first: 8, lastReal: 50, tail: [72, 76], noise: [1e9, 1e9], stir: [8, 13], fuzz: null, jobs: [], dark: 5, patience: 1, dwellFrom: 2.4, dwellTo: 2.2, after: 4.6, pauses: 2 } },
  2: { team: ['rabbit', 'raccoon'], star: 'raccoon', kinds: ['screen'], sheep: false, ease: { solo: true, reals: [4, 4], feints: [2, 2], first: 8, lastReal: 56, tail: [72, 76], jobs: [[24, 32], [54, 62]], dwellFrom: 2.6, dwellTo: 2.3, after: 3.4, pauses: 1 } },
  3: { team: ['rabbit', 'raccoon'], star: null, kinds: ['phone'], sheep: true, ease: { solo: true, reals: [4, 4], feints: [2, 2], first: 8, lastReal: 52, tail: [72, 76], jobs: [[24, 32], [54, 62]], dwellFrom: 2.0, dwellTo: 1.8, open: 2.6, absorbed: 7, pauses: 1 } }
};
export const nightFor = (n) => ({ shift: n, twice: false, ...NIGHTS[n] });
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
export const monitorsFor = (shift) => Math.min(9, shift + 3);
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

export function createShift({ seed = 1, shift = 1, rules = {}, cover, team = RUNNERS, star = null, ease = {}, twice = true, kinds = null, sheep = true } = {}) {
  const R = { ...RULES, ...ease, ...rules };
  const rnd = random(seed), stray = random(seed ^ 0x5f3759df), feet = random(seed ^ 0x2545f491);
  const count = monitorsFor(shift);
  const routes = PATHS[count];
  const screens = screensFor(shift, twice);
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
    plan: [], chore: 26 + rnd() * 8, noise: mix(...(R.walk && R.stir || R.noise), rnd()), fuzz: R.walk && R.fuzz ? mix(...R.fuzz, stray()) : Infinity,
    job: null, jobs: [], lit: 99, chance: null, chanced: !R.chance, saved: 0,
    events: [],
    cams: Array.from({ length: count }, () => ({ dark: 0, blip: 0, crackle: 0 })),
    crew: crew.map((who, i) => ({ who, slot: i, state: 'idle', at: 0, p: 0, t: 0, dur: 0, route: null, leg: 0, last: false, kind: null, turn: -1, rest: 0, act: rnd() < 0.5 ? 0 : 1, actLeft: 3 + rnd() * 5, trail: [], stops: [], stage: 0, move: null, leaving: false, stare: 0, guise: false, flip: null, came: 99, peek: null, trip: 2.4, lid: 0, big: 0, mask: 0, shut: false, dimmed: -1, here: 0, chore: {} }))
  };
  const order = kinds || ['screen', 'power', 'phone'].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  S.jobs = R.jobs.map(([from, to], i) => ({ kind: order[i % order.length], at: mix(from, to, rnd()) }));
  S.chair = S.side;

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
  S.veil = (a, eye = 'A') => { let best = 0, near = 9; for (const [i, [p, v]] of (STOPS[CAMS[a.at]]?.stops || []).entries()) if (Math.abs(p - a.p) < near) { near = Math.abs(p - a.p); best = eye === 'B' ? STOPS[CAMS[a.at]].far[i] : v; } return near < 0.06 ? best : 0; };
  S.echo = (i) => S.crew.find((a) => a.at > 0 && a.state === 'cross' && STOPS[CAMS[a.at]].pair?.cam === CAMS[i] && S.veil(a) >= 0.5);
  S.blind = (p) => {
    if (S.away() || S.lit <= eyes[p][0]) return 'forced';
    if ((S.want !== null && screens[S.want].place === p) || (S.facing(p) && S.zoomLeft > 0)) return 'forced';
    if (S.cams[p].dark > 0 || (S.view !== null && !S.facing(p))) return 'other';
    if (S.view === null && (eyes[p].every((i) => S.hides(i)) || S.lock > R.leave - R.leaveStatic)) return 'other';
    return '';
  };
  const blip = (i) => { if (!R.walk) S.cams[i].blip = R.blip; };
  const way = (a) => WAYS[CAMS[a.at]];
  const stride = (a, from, to) => Math.abs(to - from) * way(a).len / (R.walk.speed[a.who] ?? 1.2);
  const flips = R.walk ? R.walk.change : R.blip;
  S.inFrame = (a) => !R.walk || a.at <= 0 || (a.p > way(a).seen[0] && a.p < way(a).seen[1]);
  const fits = (a, p) => R.disguise && a.state === 'cross' && !!HIDE[a.who]?.(CAMS[a.at], p);
  S.shown = (a) => a.who !== 'leopard' || !a.guise || lidAt(a.lid) > 0.5;
  const mask = (a) => { if (R.walk) return; blip(a.at); S.cams[a.at].crackle = R.blip; };
  const change = (a, to) => { a.flip = { to, t: 0 }; mask(a); emit('guise', { who: a.who, cam: a.at, to, near: S.watched(a.at) }); };
  const dwell = () => mix(R.dwellFrom, R.dwellTo, pace()) * (0.85 + rnd() * 0.3);
  const between = () => mix(...R.gap, rnd());

  function draft() {
    const some = ([a, b]) => a + Math.floor(rnd() * (b - a + 1));
    const n = some(R.reals), m = some(R.feints), list = [];
    let prev = 0;
    for (let i = 0; i < n; i++) {
      const open = routes.filter((r) => last(r) !== prev), route = i ? open[Math.floor(rnd() * open.length)] : routes[0];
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
    S.fuzz -= dt;
    if (S.fuzz <= 0) { S.fuzz = mix(...R.fuzz, stray()); S.cams[Math.floor(stray() * count)].blip = R.blip; }
    S.noise -= dt;
    if (S.noise <= 0) {
      S.noise = mix(...(R.walk && R.stir || R.noise), rnd());
      const calm = S.cams.map((_, i) => i).filter((i) => i > 0 && !S.facing(i) && S.cams[i].dark <= 0 && !S.failing(i) && !S.on(i).length);
      if (calm.length && !S.away()) { const cam = calm[Math.floor(rnd() * calm.length)]; blip(cam); emit('noise', { cam, who: R.walk && feet() < 0.5 ? team[Math.floor(feet() * team.length)] : null }); }
    }
    const e = S.plan[0];
    if (!e || S.time < e.at || S.cams[0].dark > 0) return;
    const a = S.crew.find((x) => x.who === e.who);
    if (a.state !== 'idle' || a.rest > 0) return;
    if (R.solo && S.crew.some((x) => x.who !== 'sheep' && x.state !== 'idle')) return;
    S.plan.shift();
    Object.assign(a, { kind: e.kind, route: e.route, turn: e.turn ?? -1, leg: 0, trail: [], move: null, leaving: false, big: 0, mask: 0, shut: false, dimmed: -1, here: 0, chore: {} });
    set(a, 'hint', R.hint);
    blip(0);
    emit('hint', { who: a.who, to: a.route[0] });
    if (e.kind === 'real') S.sent++;
  }

  function enter(a) {
    const to = a.route[a.leg];
    if (S.crew.some((b) => b !== a && b.at === to && b.who !== 'sheep')) { a.t = a.dur - 0.4; return; }
    a.at = to;
    a.last = a.kind === 'real' && a.leg === a.route.length - 1;
    const here = STOPS[CAMS[to]];
    a.stops = here.stops.map(([p]) => ({ p, hold: dwell() }));
    if (a.last) a.stops.push({ p: here.open, hold: R.open });
    Object.assign(a, { p: a.stops[0].p, stage: 0, move: null, leaving: false, stare: 0, seen: 0, held: 0, halt: 0, mercy: R.mercy, wait: 0, pauses: 0, blinded: false, flip: null, here: 0, chore: {} });
    if (R.walk) {
      a.stops.forEach((x, i) => { if (i) x.hold = Math.max(R.walk.least, x.hold + R.blip - stride(a, a.stops[i - 1].p, x.p)); if (x.p !== here.open || !a.last) x.hold = Math.max(R.walk.least, x.hold - R.haste); });
      a.p = way(a).in; walkTo(a, a.stops[0].p);
    }
    set(a, 'cross', a.stops.reduce((k, x) => k + x.hold, 0));
    a.guise = !R.walk && !S.facing(to) && fits(a, a.p);
    a.trail.push({ cam: to, time: S.time });
    mask(a);
    emit('enter', { who: a.who, cam: to });
  }

  function leaveTo(a, state, dur) { a.from = a.at; if (a.at >= 0) mask(a); a.at = -1; a.move = null; a.guise = false; a.flip = null; set(a, state, dur); }

  function walkTo(a, to, then = null) { a.move = { from: a.p, to, k: 0, dur: Math.max(0.2, stride(a, a.p, to)), then }; a.stare = 0; }
  const goHome = (a, rest, quiet) => { a.at = 0; a.route = null; set(a, 'idle'); a.rest = Math.max(a.rest, rest); a.peek = null; if (R.walk) { a.came = 0; a.rest = Math.max(a.rest, R.walk.indoors + 0.3); } if (!quiet) blip(0); };

  function moveTo(a, to) {
    if (R.walk) { walkTo(a, to); emit('move', { who: a.who, cam: a.at, near: S.watched(a.at) }); return; }
    const jump = !S.watched(a.at);
    a.move = { from: a.p, to, t: 0, dur: jump ? R.blip : R.creep, jump };
    a.stare = 0;
    if (jump) mask(a);
    emit('move', { who: a.who, cam: a.at, near: !jump });
  }

  function glide(a, dt) {
    const m = a.move;
    if (R.walk) {
      m.k += dt / (S.watched(a.at) && S.inFrame(a) && !bored(a) ? Math.max(R.creep, m.dur) : m.dur);
      a.p = mix(m.from, m.to, Math.min(1, m.k));
      if (m.k < 1) return;
      if (m.then) { a.p = m.to; a.move = null; a.t = 0; m.then(); return; }
    } else {
      m.t += dt;
      a.p = m.jump ? (m.t >= m.dur / 2 ? m.to : m.from) : mix(m.from, m.to, Math.min(1, m.t / m.dur));
      if (m.jump && a.p === m.to) a.guise = fits(a, m.to);
      if (m.t < m.dur) return;
    }
    a.p = m.to; a.move = null; a.t = 0;
    if (a.state === 'cross' && a.last && a.stage === a.stops.length - 1) { if (HIDE[a.who] && R.disguise) a.seen = 0; emit('latch', { who: a.who, cam: a.at }); }
  }

  const note = (a) => { S.loss ||= { who: a.who, cam: a.at, trail: a.trail.map((x) => x.cam), facing: S.view === null ? null : screens[S.view].place, big: a.big, mask: a.mask, shut: a.shut, dimmed: a.dimmed, here: a.here, chore: { ...a.chore }, looked: S.looked.slice(), tried: false, chance: false }; };

  const bored = (a) => a.big + a.mask > R.gazed;
  const remains = (a) => a.leaving ? (1 - a.p) / (1 - STOPS[CAMS[a.at]].open) * R.walkOut : 99;

  function walkOut(a, dt, blind) {
    if (blind === 'forced') return;
    if (a.halt > 0) { a.halt -= dt; return; }
    const left = remains(a);
    if (blind === 'other' && S.view !== null) a.wait += dt;
    if (left <= 0.4 && a.wait < R.linger && a.held < R.shade && (a.seen < R.glimpse || (blind && a.mercy > 0))) {
      a.mercy -= dt;
      if (S.view === null && eyes[a.at].every((i) => S.hides(i))) a.held += dt;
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
    Object.assign(S, { view: null, want: null, zoomLeft: 0, lock: 0, busy: false, leaving: false, side: 0 });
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
    Object.assign(a, { at: 0, p: 0, route: null, kind: null, move: null, leaving: false, guise: false, flip: null, last: false, rest: R.rest });
    set(a, 'idle');
    blip(0);
    S.crew.forEach((b) => { if (b.leaving) b.halt = Math.max(b.halt, R.after - remains(b)); });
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

  function step(a, dt) {
    const dark = a.at >= 0 && S.cams[a.at].dark > 0;
    if (dark && a.state !== 'kicked' && (S.wrong < R.patience || (a.last && a.state === 'cross' && a.stage >= a.stops.length - 1))) { a.blinded = a.shut = true; a.dimmed = a.at; return; }
    a.rest = Math.max(0, a.rest - dt);
    if (a.state === 'cross' || a.state === 'back') {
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
        if (a.flip.t >= flips / 2) a.guise = a.flip.to;
        if (a.flip.t >= flips) a.flip = null;
        return;
      }
      if (a.move) { glide(a, dt); return; }
      if (a.leaving) { walkOut(a, dt, blind); return; }
      if (watched) a.stare += dt;
      a.t += dt * (watched && !bored(a) ? (a.stare < R.still ? 0 : R.slow) : 1);
      if (a.state === 'back') {
        if (a.t < R.turned) return;
        if (a.stage > 0) moveTo(a, a.stops[--a.stage].p); else if (R.walk) walkTo(a, way(a).in, () => leaveTo(a, 'home', R.walk.home)); else leaveTo(a, 'home', 1.2);
        return;
      }
      const left = a.stops[a.stage].hold + (a.last && S.failing(a.at) ? 2 : 0) - a.t;
      if (left > 0) {
        if (!a.guise && !S.facing(a.at) && a.t > R.settle && left > R.worth && fits(a, a.p)) change(a, true);
        return;
      }
      const goes = a.turn === a.stage || (a.stage < a.stops.length - 1 ? watched || !!R.walk : a.last ? blind !== 'forced' : !!R.walk);
      if (a.guise && goes) { change(a, false); return; }
      if (a.turn === a.stage) { a.turn = -1; a.t = 0; a.state = 'back'; a.stare = 0; S.turns++; emit('turn', { who: a.who, cam: a.at }); }
      else if (a.stage < a.stops.length - 1) moveTo(a, a.stops[++a.stage].p);
      else if (!a.last) {
        if (R.walk) { const spent = stride(a, a.p, way(a).out); walkTo(a, way(a).out, () => { a.leg++; const next = WAYS[CAMS[a.route[a.leg]]]; leaveTo(a, 'gap', Math.max(R.walk.unseen, between() - spent - (PLAN[CAMS[a.route[a.leg]]].stops[0][0] - next.in) * next.len / (R.walk.speed[a.who] ?? 1.2))); }); }
        else { a.leg++; leaveTo(a, 'gap', between()); }
      }
      else if (blind !== 'forced') { a.leaving = true; emit('creak', { who: a.who, cam: a.at }); }
      return;
    }
    a.t += dt;
    if (a.state === 'idle') {
      a.came += dt;
      a.actLeft -= dt;
      if (a.actLeft <= 0) { a.act = 1 - a.act; a.actLeft = 4 + rnd() * 5; }
      if (a.who === 'sheep') {
        S.chore -= dt;
        if (S.chore <= 0) {
          a.route = [1 + Math.floor(rnd() * (S.count - 1))];
          leaveTo(a, 'gap', R.walk ? R.walk.sheepGap : 1.4);
        }
      }
    } else if (a.state === 'hint' && a.t >= a.dur) {
      if (a.kind === 'peek') { const peek = CAMS[a.route[0]] === 'vent' ? 'duct' : 'door'; goHome(a, 0); a.peek = peek; a.rest = R.walk ? Math.max(2, a.rest) : 2; emit('turn', { who: a.who, cam: 0 }); } else leaveTo(a, 'gap', between());
    } else if (a.state === 'gap' && a.t >= a.dur) {
      if (a.who === 'sheep') { a.at = a.route[0]; a.p = R.walk ? way(a).in : 0; a.trip = R.walk ? stride(a, a.p, 0.5) : 2.4; set(a, 'mop', R.mop + rnd() * 4); emit('enter', { who: 'sheep', cam: a.at }); } else enter(a);
    } else if (a.state === 'home' && a.t >= a.dur) goHome(a, 1.5);
    else if (a.state === 'mop') {
      const inn = Math.min(1, a.t / a.trip);
      const out = Math.max(0, (a.t - a.dur + a.trip) / a.trip);
      a.p = R.walk ? mix(way(a).in, 0.5, inn - out) : 0.5 * (inn - out);
      if (a.t >= a.dur) { leaveTo(a, 'home', R.walk ? R.walk.home + (CAMS[a.at] === 'vent' ? R.walk.round : 0) : 1.4); S.chore = 24 + rnd() * 12; }
    } else if (a.state === 'kicked' && a.t >= a.dur) { a.guise = false; a.rest = 0; goHome(a, R.rest, true); emit('landed', { who: a.who }); }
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

  S.still = () => S.view === null && S.want === null && S.lock <= 0 && settled();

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

  S.back = () => {
    if (S.over || S.view === null) return false;
    if (S.lock > 0) { S.leaving = true; return true; }
    emit('back', { screen: S.view });
    S.view = null; S.zoomLeft = 0; S.lock = R.leave; S.leaving = false;
    return true;
  };

  S.kick = () => {
    if (S.over || S.lock > 0 || S.view === null || S.zoomLeft > 0 || S.away()) return null;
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
    const runner = here.filter((a) => a.state === 'cross' && S.inFrame(a)).sort((a, b) => b.p - a.p)[0];
    if (runner) {
      runner.hitAt = runner.p; runner.move = null; runner.leaving = false; runner.kind = null;
      runner.flip = null;
      set(runner, 'kicked', R.kickHit + 1.6);
      S.lock = R.kickHit; S.kicks++;
      emit('kick', { cam: i, screen, who: runner.who, guise: runner.guise });
      return 'hit';
    }
    if (here.some((a) => a.state === 'kicked')) return null;
    const victim = here.find((a) => a.state === 'back') || here.find((a) => a.state === 'mop') || (i === 0 ? here.find((a) => a.state === 'hint') || here[0] : null);
    S.lock = R.kickWrong; S.wrong++;
    S.cams[i].dark = R.dark + R.kickWrong;
    emit('wrong', { cam: i, screen, who: victim?.who || null, why: !victim ? (S.echo(i) ? 'echo' : 'empty') : i === 0 ? 'room' : victim.state });
    return 'wrong';
  };

  function finishJob() {
    const kind = S.job.kind;
    S.job = null; S.done++;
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
      S.lit = 0; S.view = null; S.want = null; S.zoomLeft = 0; S.lock = 0; S.leaving = false;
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
      if (S.wait <= 0) { S.view = S.want; S.want = null; S.zoomLeft = R.zoom; S.looked[screens[S.view].place]++; emit('zoom', { cam: screens[S.view].place, screen: S.view }); }
    }
    S.stayed = S.view === null ? 0 : S.stayed + dt;
    if (S.zoomLeft > 0) S.zoomLeft = Math.max(0, S.zoomLeft - dt);
    if (S.lock > 0) {
      S.lock = Math.max(0, S.lock - dt);
      if (!S.lock) S.busy = false;
      if (!S.lock && S.leaving) S.back();
    }
    S.cams.forEach((c, i) => { c.blip = Math.max(0, c.blip - dt); c.crackle = Math.max(0, c.crackle - dt); if (c.dark > 0) { c.dark = Math.max(0, c.dark - dt); if (!c.dark) emit('signal', { cam: i }); } });
    work(dt);
    if (S.time >= R.length) { if (S.job?.kind !== 'power') { S.over = 'clear'; emit('clear'); } return; }
    for (const a of S.crew) { step(a, dt); if (S.over || S.chance) return; }
    if (S.cams.every((c) => c.dark <= 0)) S.time = Math.min(R.length, S.time + dt);
    direct(dt);
    if (S.time >= R.length) { if (S.job?.kind === 'power') relight(); else { S.over = 'clear'; emit('clear'); } }
  };

  S.take = () => S.events.splice(0);
  return S;
}

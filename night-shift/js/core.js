import { arrange } from './layout.js';
import { PLAN } from './plan.js';
import { spotAt } from './disguise.js';
import { seatAt, lidAt } from './lurk.js';
import { blendAt } from './blend.js';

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
  hours: null,
  chance: { warn: 1.2, pass: 1.1, grip: 0.4, quiet: 0.45, scene: 3.2, gone: 0.2, skip: 0.35 }
};

export const CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry', 'stairs', 'storage', 'fence'];
export const RUNNERS = ['rabbit', 'raccoon', 'giraffe', 'leopard', 'chameleon'];
export const TEAMS = [['rabbit', 'raccoon', 'giraffe'], ['rabbit', 'raccoon', 'giraffe', 'leopard'], ['raccoon', 'giraffe', 'leopard', 'chameleon']];
export const STARS = [null, 'leopard', 'chameleon'];
export const teamFor = (stage) => (stage === 'all' ? { team: RUNNERS, star: null } : { team: TEAMS[Math.min(stage, TEAMS.length - 1)], star: STARS[Math.min(stage, STARS.length - 1)], ease: stage ? { dwellFrom: 3.0, dwellTo: 2.7 } : {} });
export const LAST_DAY = 3;
export const NIGHTS = {
  1: { team: ['rabbit'], star: 'rabbit', kinds: [], sheep: false, ease: { solo: true, reals: [3, 3], feints: [1, 1], first: 8, lastReal: 50, tail: [72, 76], noise: [1e9, 1e9], jobs: [], dwellFrom: 3.0, dwellTo: 2.8, after: 4.6, pauses: 2 } },
  2: { team: ['rabbit', 'raccoon'], star: 'raccoon', kinds: ['screen'], sheep: false, ease: { solo: true, reals: [4, 4], feints: [2, 2], first: 8, lastReal: 56, tail: [72, 76], jobs: [[24, 32], [54, 62]], dwellFrom: 2.6, dwellTo: 2.3, after: 3.4, pauses: 1 } },
  3: { team: ['rabbit', 'raccoon'], star: null, kinds: ['phone'], sheep: true, ease: { solo: true, reals: [4, 4], feints: [2, 2], first: 8, lastReal: 52, tail: [72, 76], jobs: [[24, 32], [54, 62]], dwellFrom: 1.6, dwellTo: 1.4, open: 2.6, absorbed: 10, pauses: 1 } }
};
export const TRIAL = 5;
export const LAMP = { drain: 18, regen: 2, rest: 1, low: 35, crit: 15, after: 40, cover: 12, total: 20 };
const FIVE = { shift: TRIAL, twice: false, team: ['rabbit', 'raccoon', 'giraffe', 'leopard'], star: 'leopard', kinds: [], sheep: true, ease: { jobs: [], dwellFrom: 3.2, dwellTo: 2.9, absorbed: 10, pauses: 1 } };
export const HOURS = [
  { dwell: 4.3, rest: [18, 24], ways: [[['real', 20, 25], ['feint', 62, 70]]] },
  { dwell: 4.8, rest: [18, 24], ways: [[['real', 14, 22], ['phone', 48, 54], ['feint', 62, 70]], [['feint', 12, 20], ['phone', 42, 48], ['real', 58, 66]]] },
  { dwell: 6.0, rest: [15, 21], ways: [[['real', 8, 14], ['screen', 40, 46], ['feint', 42, 50], ['real', 72, 78]], [['real', 8, 14], ['real', 42, 50], ['screen', 66, 72], ['feint', 72, 78]]] },
  { dwell: 4.2, rest: [12, 18], ways: [[['phone', 2, 6], ['real', 18, 24], ['feint', 5, 8, true], ['real', 72, 78]], [['phone', 2, 6], ['feint', 18, 24], ['real', 5, 8, true], ['real', 72, 78]]] },
  { dwell: 4.1, rest: [11, 16], ways: [[['feint', 14, 20], ['screen', 44, 50], ['real', 50, 56], ['real', 9, 13, true]], [['real', 18, 24], ['real', 9, 13, true], ['screen', 54, 60], ['peek', 62, 68]]] },
  { dwell: 4.6, rest: [6, 10], ways: [[['real', 2, 5], ['real', 21, 24], ['peek', 7, 10, true], ['last', 0, 0]], [['real', 2, 5], ['real', 13, 17, true], ['peek', 34, 37], ['last', 0, 0]]] }
];
export const NINE = { length: 540, hours: HOURS, last: { 1: [46, 49], 2: [31, 34] }, brisk: 0.85, miss: 34, dawn: 522, pull: 45, late: [16, 16, 16, 16, 12, 11], idle: 27, ahead: 90, jobs: [], jobsUntil: 520, patience: 12, again: null, after: 8, open: 6.2, absorbed: 10, pauses: 1 };
export const LAMP9 = { ...LAMP, regen: 2.2, regenTo: 0.6, after: 60, usual: [100, 76, 75, 54, 53, 38] };
export const nightFor = (n, lamp = true, long = true) => (n === TRIAL ? { ...FIVE, ease: { ...(long ? NINE : FIVE.ease), lamp: lamp ? (long ? LAMP9 : LAMP) : null } } : { shift: n, twice: false, ...NIGHTS[n] });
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

export function createShift({ seed = 1, shift = 1, rules = {}, cover, team = RUNNERS, star = null, ease = {}, twice = true, kinds = null, sheep = true } = {}) {
  const R = { ...RULES, ...ease, ...rules };
  const rnd = random(seed);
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
    kicks: 0, wrong: 0, looked: Array(count).fill(0), loss: null, turns: 0, sways: 0, sent: 0, stayed: 0,
    calm: 0, plan: [], chore: 26 + rnd() * 8, noise: mix(...R.noise, rnd()),
    job: null, jobs: [], lit: 99, chance: null, chanced: !R.chance, saved: 0,
    lamp: false, power: 100, spare: 99, tripped: false, trips: 0, burned: 0, dim: 0, dusk: 0,
    events: [],
    cams: Array.from({ length: count }, () => ({ dark: 0, blip: 0, crackle: 0 })),
    crew: crew.map((who, i) => ({ who, slot: i, state: 'idle', at: 0, p: 0, t: 0, dur: 0, route: null, leg: 0, last: false, kind: null, turn: -1, rest: 0, act: rnd() < 0.5 ? 0 : 1, actLeft: 3 + rnd() * 5, trail: [], stops: [], stage: 0, move: null, leaving: false, stare: 0, guise: false, flip: null, lid: 0, big: 0, mask: 0, shut: false }))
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
  const blip = (i) => { S.cams[i].blip = R.blip; };
  const fits = (a, p) => R.disguise && a.state === 'cross' && !!HIDE[a.who]?.(CAMS[a.at], p);
  S.lampOn = (p) => S.lamp && S.facing(p);
  S.shown = (a) => a.who !== 'leopard' || !a.guise || lidAt(a.lid) > 0.5 || S.lampOn(a.at);
  S.sheltered = () => S.job?.kind !== 'power' || !R.lamp || (S.dusk < R.lamp.total && (S.dim < R.lamp.cover || !['off', 'turn', 'at'].includes(S.job.step)));
  const mask = (a) => { blip(a.at); S.cams[a.at].crackle = R.blip; };
  const change = (a, to) => { a.flip = { to, t: 0 }; mask(a); emit('guise', { who: a.who, cam: a.at, to, near: S.watched(a.at) }); };
  const slow = () => (R.hours ? R.hours[Math.min(R.hours.length - 1, Math.floor(pace() * R.hours.length))].dwell : mix(R.dwellFrom, R.dwellTo, pace()));
  const dwell = () => slow() * (0.85 + rnd() * 0.3);
  const between = () => mix(...R.gap, rnd());

  function rota() {
    const list = [], count = Object.fromEntries(team.map((w) => [w, 0])), span = R.length / R.hours.length;
    let prev = 0, met = false;
    S.jobs = [];
    const cast = (kind, h) => {
      let pool = team.filter((w) => (met || w !== star) && !list.slice(-2).some((e) => e.who === w));
      if (h >= 2 && !met && (kind === 'real' || kind === 'last')) { met = true; pool = [star]; }
      const least = Math.min(...pool.map((w) => count[w]));
      const some = pool.filter((w) => count[w] <= least + 1), who = some[Math.floor(rnd() * some.length)];
      count[who]++;
      return who;
    };
    R.hours.forEach(({ rest, ways }, h) => {
      const way = ways[Math.floor(rnd() * ways.length)];
      way.forEach(([kind, from, to, join]) => {
        if (kind === 'phone' || kind === 'screen') { S.jobs.push({ kind, at: h * span + mix(from, to, rnd()) }); return; }
        const real = kind === 'real' || kind === 'last', who = cast(kind, h), e = { kind: real ? 'real' : kind, who, hour: h, rest: mix(...rest, rnd()), join: !!join };
        if (real) {
          const open = routes.filter((r) => last(r) !== prev);
          e.route = list.length ? open[Math.floor(rnd() * open.length)] : routes[0];
          prev = last(e.route);
        } else Object.assign(e, { route: [routes[Math.floor(rnd() * routes.length)][0]], turn: rnd() < 0.5 ? 0 : 1 });
        if (kind === 'last') { e.fixed = true; e.at = h * span + mix(...R.last[e.route.length], rnd()); }
        else e.at = (join ? list[list.length - 1].at : h * span) + mix(from, to, rnd());
        if (join) e.lag = e.at - list[list.length - 1].at;
        list.push(e);
      });
    });
    return list;
  }

  function due(e) {
    const busy = S.crew.filter((x) => x.who !== 'sheep' && !['idle', 'kicked', 'home'].includes(x.state)).length;
    if (busy > 1) return false;
    if (e.fixed) return S.time >= e.at;
    if (e.join && S.begun) return S.time >= S.begun + e.lag;
    if (S.time >= e.at) return S.calm >= e.rest || S.time >= e.at + R.late[e.hour];
    return S.calm >= R.idle && !S.job && e.at - S.time < R.pull;
  }

  function draft() {
    if (R.hours) return rota();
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
    S.noise -= dt;
    if (S.noise <= 0) {
      S.noise = mix(...R.noise, rnd());
      const calm = S.cams.map((_, i) => i).filter((i) => i > 0 && !S.facing(i) && S.cams[i].dark <= 0 && !S.failing(i) && !S.on(i).length);
      if (calm.length && !S.away()) { const cam = calm[Math.floor(rnd() * calm.length)]; blip(cam); emit('noise', { cam }); }
    }
    const final = R.hours ? S.plan.findIndex((x) => x.fixed && S.time >= x.at) : -1;
    if (final > 0) S.plan.splice(0, final);
    const e = S.plan[0];
    if (e?.fixed && S.time >= e.at) {
      if (S.time > R.length - R.miss) { S.plan.shift(); S.missed = true; return; }
      if (S.time > e.at + 6 && e.route.length > 1) e.route = routes.find((x) => x.length === 1);
      const fit = (w) => { const x = S.crew.find((c) => c.who === w); return x.state === 'idle' && x.rest <= 0; };
      if (!fit(e.who)) e.who = team.find(fit) || e.who;
    }
    if (!e || (R.hours ? !due(e) : S.time < e.at) || S.cams[0].dark > 0) return;
    const a = S.crew.find((x) => x.who === e.who);
    if (a.state !== 'idle' || a.rest > 0) return;
    if (R.solo && S.crew.some((x) => x.who !== 'sheep' && x.state !== 'idle')) return;
    S.plan.shift();
    S.begun = S.time;
    Object.assign(a, { kind: e.kind, route: e.route, turn: e.turn ?? -1, brisk: e.fixed ? R.brisk : 1, leg: 0, trail: [], move: null, leaving: false, big: 0, mask: 0, shut: false });
    set(a, 'hint', R.hint);
    blip(0);
    emit('hint', { who: a.who, to: a.route[0] });
    if (e.kind === 'real') S.sent++;
  }

  function dawn() {
    for (const a of S.crew) {
      if (a.kind !== 'real' || (a.last && (a.leaving || S.time < R.length - 12))) continue;
      if (a.state === 'hint') { a.kind = 'peek'; a.t = a.dur; } else if (a.state === 'gap') { a.kind = null; set(a, 'home', 1.2); } else if (a.state === 'cross' && a.turn < 0 && !a.move) { a.kind = 'feint'; a.turn = a.stage; a.last = false; a.stops[a.stage].hold = Math.min(a.stops[a.stage].hold, a.t + 0.5); }
    }
  }

  function enter(a) {
    const to = a.route[a.leg];
    if (S.crew.some((b) => b !== a && b.at === to && b.who !== 'sheep')) { a.t = a.dur - 0.4; return; }
    a.at = to;
    a.last = a.kind === 'real' && a.leg === a.route.length - 1;
    const here = STOPS[CAMS[to]];
    a.stops = here.stops.map(([p]) => ({ p, hold: dwell() * (a.brisk || 1) }));
    if (a.last) a.stops.push({ p: here.open, hold: R.open });
    Object.assign(a, { p: a.stops[0].p, stage: 0, move: null, leaving: false, stare: 0, seen: 0, held: 0, halt: 0, mercy: R.mercy, wait: 0, pauses: 0, blinded: false, flip: null });
    set(a, 'cross', a.stops.reduce((k, x) => k + x.hold, 0));
    a.guise = !S.facing(to) && fits(a, a.p);
    a.trail.push({ cam: to, time: S.time });
    mask(a);
    emit('enter', { who: a.who, cam: to });
  }

  function leaveTo(a, state, dur) { a.from = a.at; if (a.at >= 0) mask(a); a.at = -1; a.move = null; a.guise = false; a.flip = null; set(a, state, dur); }

  function moveTo(a, to) {
    const jump = !S.watched(a.at);
    a.move = { from: a.p, to, t: 0, dur: jump ? R.blip : R.creep, jump };
    a.stare = 0;
    if (jump) mask(a);
    emit('move', { who: a.who, cam: a.at, near: !jump });
  }

  function glide(a, dt) {
    const m = a.move;
    m.t += dt;
    a.p = m.jump ? (m.t >= m.dur / 2 ? m.to : m.from) : mix(m.from, m.to, Math.min(1, m.t / m.dur));
    if (m.jump && a.p === m.to) a.guise = fits(a, m.to);
    if (m.t < m.dur) return;
    a.p = m.to; a.move = null; a.t = 0;
    if (a.state === 'cross' && a.last && a.stage === a.stops.length - 1) { if (HIDE[a.who] && R.disguise) a.seen = 0; emit('latch', { who: a.who, cam: a.at }); }
  }

  const note = (a) => { S.loss ||= { who: a.who, cam: a.at, trail: a.trail.map((x) => x.cam), facing: S.view === null ? null : screens[S.view].place, big: a.big, mask: a.mask, shut: a.shut, looked: S.looked.slice(), tried: false, chance: false }; };

  const bored = (a) => a.big + a.mask > R.gazed;
  const remains = (a) => a.leaving ? (1 - a.p) / (1 - STOPS[CAMS[a.at]].open) * R.walkOut : 99;

  function walkOut(a, dt, blind) {
    if (blind === 'forced') {
      if (S.sheltered()) return;
      a.p += dt * (1 - STOPS[CAMS[a.at]].open) / R.walkOut;
      if (a.p < 1) return;
      a.p = 1; note(a); S.loss.dark = true; set(a, 'gone'); S.over = 'out'; S.out = a; emit('gone', { who: a.who, cam: a.at });
      return;
    }
    if (a.halt > 0) { a.halt -= dt; return; }
    const left = remains(a);
    if (blind === 'other' && S.view !== null) a.wait += dt;
    if (left <= 0.4 && a.wait < R.linger && (a.seen < R.glimpse || (blind && a.mercy > 0))) {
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
    dark();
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
    if (dark && a.state !== 'kicked' && (S.wrong < R.patience || (a.last && a.state === 'cross' && a.stage >= a.stops.length - 1))) { a.blinded = a.shut = true; return; }
    a.rest = Math.max(0, a.rest - dt);
    if (a.state === 'cross' || a.state === 'back') {
      const watched = S.watched(a.at), blind = S.blind(a.at);
      if (watched && a.state === 'cross') { if (a.guise) a.mask += dt; else a.big += dt; }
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
        if (a.stage > 0) moveTo(a, a.stops[--a.stage].p); else leaveTo(a, 'home', 1.2);
        return;
      }
      const left = a.stops[a.stage].hold + (a.last && S.failing(a.at) ? 2 : 0) - a.t;
      if (left > 0) {
        if (!a.guise && !S.facing(a.at) && a.t > R.settle && left > R.worth && fits(a, a.p)) change(a, true);
        return;
      }
      const held = blind === 'forced' && S.sheltered();
      const goes = a.turn === a.stage || (a.stage < a.stops.length - 1 ? watched : a.last && !held);
      if (a.guise && goes) { change(a, false); return; }
      if (a.turn === a.stage) { a.turn = -1; a.t = 0; a.state = 'back'; a.stare = 0; S.turns++; emit('turn', { who: a.who, cam: a.at }); }
      else if (a.stage < a.stops.length - 1) moveTo(a, a.stops[++a.stage].p);
      else if (!a.last) { a.leg++; leaveTo(a, 'gap', between()); }
      else if (!held) { a.leaving = true; emit('creak', { who: a.who, cam: a.at }); }
      return;
    }
    a.t += dt;
    if (a.state === 'idle') {
      a.actLeft -= dt;
      if (a.actLeft <= 0) { a.act = 1 - a.act; a.actLeft = 4 + rnd() * 5; }
      if (a.who === 'sheep') {
        S.chore -= dt;
        if (S.chore <= 0) {
          a.route = [1 + Math.floor(rnd() * (S.count - 1))];
          leaveTo(a, 'gap', 1.4);
        }
      }
    } else if (a.state === 'hint' && a.t >= a.dur) {
      if (a.kind === 'peek') { blip(0); a.route = null; a.rest = 2; set(a, 'idle'); emit('turn', { who: a.who, cam: 0 }); } else leaveTo(a, 'gap', between());
    } else if (a.state === 'gap' && a.t >= a.dur) {
      if (a.who === 'sheep') { a.at = a.route[0]; a.p = 0; set(a, 'mop', R.mop + rnd() * 4); emit('enter', { who: 'sheep', cam: a.at }); } else enter(a);
    } else if (a.state === 'home' && a.t >= a.dur) { a.at = 0; a.route = null; set(a, 'idle'); a.rest = Math.max(a.rest, 1.5); blip(0); }
    else if (a.state === 'mop') {
      const inn = Math.min(1, a.t / 2.4);
      const out = Math.max(0, (a.t - a.dur + 2.4) / 2.4);
      a.p = 0.5 * (inn - out);
      if (a.t >= a.dur) { leaveTo(a, 'home', 1.4); S.chore = 24 + rnd() * 12; }
    } else if (a.state === 'kicked' && a.t >= a.dur) { a.at = 0; a.guise = false; a.route = null; set(a, 'idle'); a.rest = R.rest; emit('landed', { who: a.who }); }
  }

  S.clue = () => {
    const until = S.time + (R.ahead || 1e9), ahead = S.plan.filter((e) => e.at <= until + (R.ahead ? R.pull : 0));
    const goal = (e) => last(e.route), reals = ahead.filter((e) => e.kind === 'real'), soon = reals.filter((e) => e.at <= until - (R.ahead ? 20 : 0));
    const out = S.crew.filter((a) => a.kind === 'real' && ['hint', 'gap', 'cross'].includes(a.state));
    const used = [...reals, ...out].map(goal);
    const all = [];
    if (soon.length) all.push({ type: 'next', who: soon[0].who, cam: goal(soon[0]) });
    const spare = [];
    [...new Set(routes.map(last))].filter((c) => !used.includes(c)).forEach((cam) => spare.push({ type: 'free', cam }));
    team.filter((w) => ahead.some((e) => e.at <= until && e.who === w && e.kind === 'feint') && !reals.some((e) => e.who === w) && !out.some((a) => a.who === w)).forEach((who) => spare.push({ type: 'fake', who }));
    if (all.length && (!spare.length || rnd() < 0.6)) return all[0];
    if (!spare.length && out.length) return { type: 'next', who: out[0].who, cam: goal(out[0]) };
    return spare.length ? spare[Math.floor(rnd() * spare.length)] : { type: 'quiet' };
  };

  S.jump = (h) => {
    S.time = h * R.length / 6; S.calm = 0;
    S.plan = S.plan.filter((e) => e.at >= S.time && !(e.join && e.at - e.lag < S.time));
    S.jobs = S.jobs.filter((j) => j.at >= S.time);
    if (R.lamp?.usual) S.power = R.lamp.usual[h];
  };

  const steer = (i) => {
    const heading = S.hides(i, S.side) ? -S.side : S.side;
    const need = heading !== S.side || !settled();
    S.side = heading;
    S.want = i;
    S.wait = Math.max(R.lean, Math.abs(S.chair - heading) / 2 * R.slide);
    return need;
  };

  S.look = (i) => {
    if (S.over || S.chance || S.lock > 0 || S.view !== null || !screens[i] || S.away()) return false;
    if (S.want === i) return false;
    const swapped = S.want !== null;
    const slid = steer(i);
    emit('look', { cam: screens[i].place, screen: i, slid, swapped });
    return true;
  };

  const dark = () => { if (!S.lamp) return; S.lamp = false; S.spare = 0; emit('lampoff'); };
  S.lampable = () => !!R.lamp && !S.over && !S.chance && !S.away() && !S.tripped && S.view !== null && S.zoomLeft <= 0 && !S.leaving && S.cams[screens[S.view].place].dark <= 0;
  S.shine = (on) => {
    if (!on) { dark(); return false; }
    if (S.lamp || !S.lampable()) return false;
    S.lamp = true;
    emit('lampon', { cam: screens[S.view].place });
    return true;
  };

  function burn(dt) {
    const { drain, rest, low, crit } = R.lamp, was = S.power, regen = mix(R.lamp.regen, R.lamp.regenTo ?? R.lamp.regen, pace());
    if (S.lamp && !S.lampable()) dark();
    if (S.lamp) {
      S.power = Math.max(0, S.power - drain * dt); S.burned += dt;
      if (was > low && S.power <= low) emit('low'); else if (was > crit && S.power <= crit) emit('crit');
      if (S.power <= 0) { dark(); S.tripped = true; }
    } else if (S.job?.kind === 'power') { S.dim += dt; S.dusk += dt; }
    else if (!S.tripped) { S.spare += dt; if (S.spare > rest) S.power = Math.min(100, S.power + regen * dt); }
  }

  S.back = () => {
    if (S.over || S.view === null) return false;
    dark();
    if (S.lock > 0) { S.leaving = true; return true; }
    emit('back', { screen: S.view });
    S.view = null; S.zoomLeft = 0; S.lock = R.leave; S.leaving = false;
    return true;
  };

  S.kick = () => {
    if (S.over || S.lock > 0 || S.view === null || S.zoomLeft > 0 || S.away() || S.lamp) return null;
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
    const runner = here.filter((a) => a.state === 'cross').sort((a, b) => b.p - a.p)[0];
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
      S.lit = 0; S.view = null; S.want = null; S.zoomLeft = 0; S.lock = 0; S.leaving = false;
    } else {
      S.job = { kind, step: 'ring', t: 0 };
    }
    emit('job', { kind, cam: S.job.cam, screen: S.job.screen });
    return true;
  };

  S.act = () => {
    const j = S.job;
    if (S.over || S.chance || !j || S.lock > 0 || S.view !== null || S.want !== null) return false;
    if (j.kind === 'power' && j.step === 'off') { j.step = 'turn'; j.t = 0; emit('turnaway', { kind: j.kind }); return true; }
    if (j.kind === 'phone' && j.step === 'ring') { j.step = 'pick'; j.t = 0; j.from = S.side; S.side = 0.5; emit('pick'); return true; }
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
      if (j.step === 'ring' && S.side > 0 && S.view === null && S.want === null && S.lock <= 0) { S.side = -1; emit('sway', {}); }
      else if (j.step === 'pick' && j.t >= R.pick) { j.step = 'talk'; j.t = 0; j.clue = S.clue(); emit('talk', { clue: j.clue }); }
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
      if (S.wait <= 0 && settled()) { S.view = S.want; S.want = null; S.zoomLeft = R.zoom; S.looked[screens[S.view].place]++; emit('zoom', { cam: screens[S.view].place, screen: S.view }); }
    }
    S.stayed = S.view === null ? 0 : S.stayed + dt;
    if (S.zoomLeft > 0) S.zoomLeft = Math.max(0, S.zoomLeft - dt);
    if (S.lock > 0) {
      S.lock = Math.max(0, S.lock - dt);
      if (!S.lock) S.busy = false;
      if (!S.lock && S.leaving) S.back();
    }
    S.cams.forEach((c, i) => { c.blip = Math.max(0, c.blip - dt); c.crackle = Math.max(0, c.crackle - dt); if (c.dark > 0) { c.dark = Math.max(0, c.dark - dt); if (!c.dark) emit('signal', { cam: i }); } });
    if (R.lamp) burn(dt);
    work(dt);
    if (S.time >= R.length) { if (S.job?.kind !== 'power') { S.over = 'clear'; emit('clear'); } return; }
    for (const a of S.crew) { step(a, dt); if (S.over || S.chance) return; }
    const stuck = S.crew.find((a) => a.held > 0.35 && a.state === 'cross');
    if (stuck && !S.away() && settled() && S.want === null && S.view === null && S.lock <= 0) { stuck.held = -1; S.side = -S.side; S.sways++; emit('sway', { cam: stuck.at }); }
    if (S.cams.every((c) => c.dark <= 0)) S.time = Math.min(R.length, S.time + dt);
    S.calm = S.crew.some((x) => x.who !== 'sheep' && x.state !== 'idle') ? 0 : S.calm + dt;
    if (R.again !== null && R.again !== undefined && S.time >= R.again && !S.renewed) { S.renewed = true; S.chanced = false; }
    direct(dt);
    if (R.dawn && S.time >= R.dawn) dawn();
    if (S.time >= R.length) { if (S.job?.kind === 'power') relight(); else { S.over = 'clear'; emit('clear'); } }
  };

  S.take = () => S.events.splice(0);
  return S;
}

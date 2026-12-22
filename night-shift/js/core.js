import { arrange } from './layout.js';

export const RULES = {
  length: 60,
  slide: 0.6,
  lean: 0.28,
  zoom: 0.34,
  leave: 0.32,
  kickHit: 1.0,
  kickWrong: 1.3,
  dark: 3,
  rest: 3.4,
  first: 3.2,
  together: 2,
  gapFrom: 4.6,
  gapTo: 2.5,
  hint: 2.2,
  blindFrom: 1.7,
  blindTo: 1.1,
  crossFrom: 5.2,
  crossTo: 3.6,
  lastExtra: 0.9,
  turn: 0.3,
  chores: 7,
  bold: 1.7,
  late: 2.4,
  hold: 0.5,
  glimpse: 1.5,
  stir: 0.14
};

export const CAMS = ['room', 'hall', 'vent', 'door', 'kitchen', 'laundry', 'stairs', 'storage', 'fence'];
export const RUNNERS = ['rabbit', 'raccoon', 'giraffe'];

const PATHS = {
  4: [[1, 3], [2]],
  5: [[1, 3], [2], [4, 3]],
  6: [[1, 3], [2], [4, 3], [1, 5]],
  7: [[1, 3], [2], [4, 3], [1, 5], [6, 2]],
  8: [[1, 3], [7, 2], [4, 3], [1, 5], [6, 2], [4, 7, 5]],
  9: [[1, 3, 8], [7, 2], [4, 3, 8], [1, 5], [6, 2], [4, 7, 5], [6, 8]]
};
export const HASTE = { 2: 0.04, 3: 0.08, 4: 0.04, 5: 0.17, 6: 0.24 };
export const LAST = 7;
export const monitorsFor = (shift) => Math.min(9, shift + 3);

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createShift({ seed = 1, shift = 1, rules = {}, cover } = {}) {
  const haste = HASTE[shift] || 0;
  const gap = 1 - haste;
  const walk = 1 - haste * 0.6;
  const R = { ...RULES, gapFrom: RULES.gapFrom * gap, gapTo: RULES.gapTo * gap, crossFrom: RULES.crossFrom * walk, crossTo: RULES.crossTo * walk, ...rules };
  const rnd = random(seed);
  const count = monitorsFor(shift);
  const routes = PATHS[count];
  const hides = cover || arrange(count).cover;
  const mix = (a, b, k) => a + (b - a) * k;
  const crew = [...RUNNERS, 'sheep'];

  const S = {
    R, shift, count, routes,
    time: 0, wall: 0,
    view: null, want: null, wait: 0, zoomLeft: 0, lock: 0,
    side: rnd() < 0.5 ? -1 : 1, chair: 0,
    bold: false, over: null, out: null,
    kicks: 0, wrong: 0, turns: 0, sways: 0, sent: 0,
    next: R.first, chore: 8 + rnd() * 4,
    events: [],
    cams: Array.from({ length: count }, () => ({ dark: 0 })),
    crew: crew.map((who, i) => ({ who, slot: i, state: 'idle', at: 0, p: 0, t: 0, dur: 0, route: null, leg: 0, last: false, turnAt: 0, rest: 0, act: rnd() < 0.5 ? 0 : 1, actLeft: 3 + rnd() * 5, trail: [] }))
  };
  S.chair = S.side;

  const emit = (type, extra) => S.events.push({ type, ...extra });
  const set = (a, state, dur = 0) => { a.state = state; a.t = 0; a.dur = dur; };
  const pace = () => Math.min(R.late, Math.max(S.time, S.wall * 0.8) / R.length);
  const outside = (a) => a.who !== 'sheep' && ['hint', 'gap', 'cross', 'back', 'home'].includes(a.state);
  const settled = () => Math.abs(S.chair - S.side) < 0.001;
  S.hides = (i, side = S.chair) => (side < -0.35 && hides[-1].includes(i)) || (side > 0.35 && hides[1].includes(i));
  S.on = (i) => S.crew.filter((a) => a.at === i && a.state !== 'gap' && a.state !== 'home');
  S.moving = (i) => i > 0 && S.crew.some((a) => a.at === i && ['cross', 'back', 'mop'].includes(a.state));

  function direct(dt) {
    S.next -= dt;
    if (S.next > 0) return;
    const k = pace();
    const limit = S.sent < 2 ? 1 : R.together + (S.count >= 7 || S.wrong >= 2 ? 1 : 0);
    const free = S.crew.filter((a) => a.who !== 'sheep' && a.state === 'idle' && a.rest <= 0);
    if (!free.length || S.crew.filter(outside).length >= limit || S.cams[0].dark > 0) { S.next = 0.3; return; }
    const a = free[Math.floor(rnd() * free.length)];
    const taken = S.crew.filter(outside).map((x) => x.route);
    const open = routes.filter((r) => !taken.includes(r));
    if (!open.length) { S.next = 0.3; return; }
    a.route = S.sent === 0 ? routes[0] : open[Math.floor(rnd() * open.length)];
    a.leg = 0;
    a.trail = [];
    a.turnAt = S.sent >= 2 && rnd() < R.turn ? 0.4 + rnd() * 0.25 : 0;
    set(a, 'hint', R.hint);
    emit('hint', { who: a.who, to: a.route[0] });
    S.sent++;
    S.next = Math.max(1.4, mix(R.gapFrom, R.gapTo, k)) * (0.8 + rnd() * 0.4);
  }

  function enter(a) {
    a.at = a.route[a.leg];
    a.last = a.leg === a.route.length - 1;
    a.p = 0;
    a.held = 0;
    a.seen = 0;
    set(a, 'cross', mix(R.crossFrom, R.crossTo, Math.min(1.4, pace())) + (a.last ? R.lastExtra : 0));
    a.trail.push({ cam: a.at, time: S.time });
    emit('enter', { who: a.who, cam: a.at });
  }

  function leaveTo(a, state, dur) { a.from = a.at; a.at = -1; set(a, state, dur); }

  function step(a, raw) {
    let dt = raw;
    const dark = a.at >= 0 && S.cams[a.at].dark > 0;
    if (dark && a.state !== 'kicked') return;
    a.rest = Math.max(0, a.rest - dt);
    if (a.state === 'cross') dt *= (S.bold ? R.bold : 1) * (1 + Math.min(4, S.wrong) * R.stir);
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
    } else if (a.state === 'hint' && a.t >= a.dur) leaveTo(a, 'gap', mix(R.blindFrom, R.blindTo, Math.min(1, pace())) * (0.85 + rnd() * 0.3));
    else if (a.state === 'gap' && a.t >= a.dur) {
      if (a.who === 'sheep') { a.at = a.route[0]; a.p = 0; set(a, 'mop', R.chores + rnd() * 3); emit('enter', { who: 'sheep', cam: a.at }); } else enter(a);
    } else if (a.state === 'home' && a.t >= a.dur) { a.at = 0; a.route = null; set(a, 'idle'); a.rest = Math.max(a.rest, 1.5); }
    else if (a.state === 'mop') {
      const inn = Math.min(1, a.t / 2.4);
      const out = Math.max(0, (a.t - a.dur + 2.4) / 2.4);
      a.p = 0.5 * (inn - out);
      if (a.t >= a.dur) { leaveTo(a, 'home', 1.4); S.chore = 6 + rnd() * 5; }
    } else if (a.state === 'cross') {
      const goal = a.p + dt / a.dur;
      const veiled = S.view === null && S.hides(a.at);
      if (!veiled) a.seen += raw;
      if (a.last && veiled && goal > R.hold) { a.held += raw; return; }
      if (a.last && goal >= 1 && a.seen < R.glimpse) return;
      a.p = goal;
      if (a.turnAt && a.p >= a.turnAt) { a.turnAt = 0; S.turns++; set(a, 'back', a.dur * 0.62); emit('turn', { who: a.who, cam: a.at }); }
      else if (a.p >= 1) {
        a.p = 1;
        if (!a.last) { a.leg++; leaveTo(a, 'gap', mix(R.blindFrom, R.blindTo, Math.min(1, pace())) * (0.85 + rnd() * 0.3)); return; }
        set(a, 'gone'); S.over = 'out'; S.out = a; emit('gone', { who: a.who, cam: a.at });
      }
    } else if (a.state === 'back') { a.p -= dt / a.dur; if (a.p <= 0) { a.p = 0; leaveTo(a, 'home', 1.2); } }
    else if (a.state === 'kicked' && a.t >= a.dur) { a.at = 0; a.route = null; set(a, 'idle'); a.rest = R.rest; emit('landed', { who: a.who }); }
  }

  const steer = (i) => {
    const heading = S.hides(i, S.side) ? -S.side : S.side;
    const need = heading !== S.side || !settled();
    S.side = heading;
    S.want = i;
    S.wait = Math.max(R.lean, Math.abs(S.chair - heading) / 2 * R.slide);
    return need;
  };

  S.look = (i) => {
    if (S.over || S.lock > 0 || S.view !== null || !S.cams[i]) return false;
    if (S.want === i) return false;
    const swapped = S.want !== null;
    const slid = steer(i);
    emit('look', { cam: i, slid, swapped });
    return true;
  };

  S.back = () => {
    if (S.over || S.lock > 0 || S.view === null) return false;
    emit('back', { cam: S.view });
    S.view = null; S.zoomLeft = 0; S.lock = R.leave;
    return true;
  };

  S.kick = () => {
    if (S.over || S.lock > 0 || S.view === null || S.zoomLeft > 0) return null;
    const i = S.view;
    if (S.cams[i].dark > 0) return null;
    const here = S.on(i);
    const runner = here.filter((a) => a.state === 'cross').sort((a, b) => b.p - a.p)[0];
    if (runner) {
      const left = (1 - runner.p) * runner.dur;
      runner.hitAt = runner.p;
      set(runner, 'kicked', R.kickHit + 1.6);
      S.lock = R.kickHit; S.kicks++;
      emit('kick', { cam: i, who: runner.who, left });
      return 'hit';
    }
    if (here.some((a) => a.state === 'kicked')) return null;
    const victim = here.find((a) => a.state === 'back') || here.find((a) => a.state === 'mop') || (i === 0 ? here.find((a) => a.state === 'hint') || here[0] : null);
    S.lock = R.kickWrong; S.wrong++;
    S.next = Math.min(S.next, R.kickWrong + 0.4);
    S.cams[i].dark = R.dark + R.kickWrong;
    emit('wrong', { cam: i, who: victim?.who || null, why: !victim ? 'empty' : i === 0 ? 'room' : victim.state });
    return 'wrong';
  };

  S.update = (dt) => {
    if (S.over) return;
    S.wall += dt;
    if (S.chair !== S.side) {
      const d = S.side - S.chair;
      S.chair = Math.abs(d) <= dt * 2 / R.slide ? S.side : S.chair + Math.sign(d) * dt * 2 / R.slide;
    }
    if (S.want !== null) {
      S.wait -= dt;
      if (S.wait <= 0 && settled()) { S.view = S.want; S.want = null; S.zoomLeft = R.zoom; emit('zoom', { cam: S.view }); }
    }
    if (S.zoomLeft > 0) S.zoomLeft = Math.max(0, S.zoomLeft - dt);
    if (S.lock > 0) {
      S.lock = Math.max(0, S.lock - dt);
      if (!S.lock && S.view !== null) { emit('back', { cam: S.view }); S.view = null; }
    }
    S.cams.forEach((c, i) => { if (c.dark > 0) { c.dark = Math.max(0, c.dark - dt); if (!c.dark) emit('signal', { cam: i }); } });
    S.bold = S.cams.filter((c) => c.dark > 0).length >= 2;
    for (const a of S.crew) { step(a, dt); if (S.over) return; }
    const stuck = S.crew.find((a) => a.held > 0.35 && a.state === 'cross');
    if (stuck && settled() && S.want === null && S.view === null && S.lock <= 0) { stuck.held = -1; S.side = -S.side; S.sways++; emit('sway', { cam: stuck.at }); }
    if (S.cams.every((c) => c.dark <= 0)) S.time += dt;
    direct(dt);
    if (S.time >= R.length) { S.time = R.length; S.over = 'clear'; emit('clear'); }
  };

  S.take = () => S.events.splice(0);
  return S;
}

import { arrange } from './layout.js';

export const RULES = {
  length: 90,
  slide: 1.0,
  lean: 0.7,
  zoom: 0.9,
  static: 0.6,
  leave: 0.8,
  leaveStatic: 0.4,
  kickHit: 1.0,
  kickWrong: 1.3,
  dark: 3,
  rest: 6,
  first: 10,
  together: 1,
  crowd: 2,
  crowdFrom: 60,
  gapFrom: 14,
  gapTo: 11,
  hint: 3.4,
  blindFrom: 2.6,
  blindTo: 1.9,
  crossFrom: 12,
  crossTo: 10.5,
  lastExtra: 3.6,
  pauseFrom: 1.1,
  pauseTo: 2.3,
  turn: 0.3,
  mop: 11,
  hold: 0.5,
  glimpse: 1.5,
  after: 3,
  patience: 4,
  knocks: 3,
  knock: 0.42,
  turnAway: 0.9,
  lever: 2,
  relight: 0.35,
  talk: 3,
  jobs: [[20, 27], [44, 52], [66, 73]],
  jobsUntil: 82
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
export const SPOTS = { hall: [0.22, 0.6], vent: [0.44], door: [0.3, 0.48], kitchen: [0.32, 0.72], laundry: [0.17, 0.34], stairs: [0.4], storage: [0.35, 0.6], fence: [0.35] };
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
  const R = { ...RULES, ...rules };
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
    busy: false, over: null, out: null, done: 0, exit: 0,
    kicks: 0, wrong: 0, turns: 0, sways: 0, sent: 0,
    next: R.first, chore: 26 + rnd() * 8,
    job: null, jobs: [], lit: 99,
    events: [],
    cams: Array.from({ length: count }, () => ({ dark: 0 })),
    crew: crew.map((who, i) => ({ who, slot: i, state: 'idle', at: 0, p: 0, t: 0, dur: 0, route: null, leg: 0, last: false, turnAt: 0, rest: 0, act: rnd() < 0.5 ? 0 : 1, actLeft: 3 + rnd() * 5, trail: [], stops: [], pause: 0 }))
  };
  const kinds = ['screen', 'power', 'phone'].map((k) => [rnd(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  S.jobs = R.jobs.map(([from, to], i) => ({ kind: kinds[i % 3], at: mix(from, to, rnd()) }));
  S.chair = S.side;

  const emit = (type, extra) => S.events.push({ type, ...extra });
  const set = (a, state, dur = 0) => { a.state = state; a.t = 0; a.dur = dur; };
  const pace = () => Math.min(1, S.time / R.length);
  const outside = (a) => a.who !== 'sheep' && ['hint', 'gap', 'cross', 'back', 'home'].includes(a.state);
  const settled = () => Math.abs(S.chair - S.side) < 0.001;
  S.hides = (i, side = S.chair) => (side < -0.35 && hides[-1].includes(i)) || (side > 0.35 && hides[1].includes(i));
  S.on = (i) => S.crew.filter((a) => a.at === i && a.state !== 'gap' && a.state !== 'home');
  S.away = () => !!S.job && (S.job.kind === 'power' || (S.job.kind === 'phone' && S.job.step !== 'ring'));
  S.broken = (i) => S.job?.kind === 'screen' && S.job.cam === i;
  S.moving = (i) => i > 0 && S.crew.some((a) => a.at === i && ['cross', 'back', 'mop'].includes(a.state));

  function direct(dt) {
    S.next -= dt;
    if (S.next > 0) return;
    const k = pace();
    const limit = S.time >= R.crowdFrom ? R.crowd : R.together;
    const free = S.crew.filter((a) => a.who !== 'sheep' && a.state === 'idle' && a.rest <= 0);
    if (!free.length || S.crew.filter(outside).length >= limit || S.cams[0].dark > 0) { S.next = 0.3; return; }
    const a = free[Math.floor(rnd() * free.length)];
    const taken = S.crew.filter(outside).map((x) => x.route);
    const open = routes.filter((r) => !taken.includes(r));
    if (!open.length) { S.next = 0.3; return; }
    const fresh = open.filter((r) => r[r.length - 1] !== S.exit);
    const pick = fresh.length ? fresh : open;
    a.route = S.sent === 0 ? routes[0] : pick[Math.floor(rnd() * pick.length)];
    S.exit = a.route[a.route.length - 1];
    a.leg = 0;
    a.trail = [];
    a.turnAt = S.sent >= 2 && rnd() < R.turn ? 0.4 + rnd() * 0.25 : 0;
    set(a, 'hint', R.hint);
    emit('hint', { who: a.who, to: a.route[0] });
    S.sent++;
    S.next = mix(R.gapFrom, R.gapTo, k) * (0.85 + rnd() * 0.3);
  }

  function enter(a) {
    a.at = a.route[a.leg];
    a.last = a.leg === a.route.length - 1;
    a.p = 0;
    a.held = 0;
    a.seen = 0;
    const spots = (SPOTS[CAMS[a.at]] || []).slice();
    while (spots.length > 1 && rnd() < 0.3) spots.splice(Math.floor(rnd() * spots.length), 1);
    a.stops = spots.map((p) => ({ p, hold: mix(R.pauseFrom, R.pauseTo, rnd()) }));
    a.pause = 0;
    const whole = mix(R.crossFrom, R.crossTo, pace()) + (a.last ? R.lastExtra : 0);
    set(a, 'cross', whole - a.stops.reduce((n, x) => n + x.hold, 0));
    a.trail.push({ cam: a.at, time: S.time });
    emit('enter', { who: a.who, cam: a.at });
  }

  function leaveTo(a, state, dur) { a.from = a.at; a.at = -1; set(a, state, dur); }

  function step(a, raw) {
    let dt = raw;
    const dark = a.at >= 0 && S.cams[a.at].dark > 0;
    const away = S.away();
    if (dark && a.state !== 'kicked' && (S.wrong < R.patience || (a.last && a.state === 'cross' && a.p >= R.hold))) return;
    a.rest = Math.max(0, a.rest - dt);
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
      if (a.who === 'sheep') { a.at = a.route[0]; a.p = 0; set(a, 'mop', R.mop + rnd() * 4); emit('enter', { who: 'sheep', cam: a.at }); } else enter(a);
    } else if (a.state === 'home' && a.t >= a.dur) { a.at = 0; a.route = null; set(a, 'idle'); a.rest = Math.max(a.rest, 1.5); }
    else if (a.state === 'mop') {
      const inn = Math.min(1, a.t / 2.4);
      const out = Math.max(0, (a.t - a.dur + 2.4) / 2.4);
      a.p = 0.5 * (inn - out);
      if (a.t >= a.dur) { leaveTo(a, 'home', 1.4); S.chore = 24 + rnd() * 12; }
    } else if (a.state === 'cross') {
      if (a.pause > 0) { a.pause -= raw; if (a.pause <= 0) emit('peek', { who: a.who, cam: a.at }); return; }
      const goal = a.p + dt / a.dur;
      const veiled = S.view === null && S.hides(a.at);
      if (a.stops.length && goal >= a.stops[0].p) { const x = a.stops.shift(); a.p = x.p; a.pause = x.hold; emit('hide', { who: a.who, cam: a.at }); return; }
      if (!veiled && !away) a.seen += raw;
      if (a.last && away && goal > R.hold) return;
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
    if (S.over || S.lock > 0 || S.view !== null || !S.cams[i] || S.away()) return false;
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
    if (S.over || S.lock > 0 || S.view === null || S.zoomLeft > 0 || S.away()) return null;
    const i = S.view;
    if (S.cams[i].dark > 0) return null;
    if (S.broken(i)) {
      S.job.knocks++;
      S.lock = R.knock;
      S.busy = true;
      const fixed = S.job.knocks >= R.knocks;
      emit('knock', { cam: i, n: S.job.knocks, fixed });
      if (fixed) finishJob();
      return 'knock';
    }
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
    S.cams[i].dark = R.dark + R.kickWrong;
    emit('wrong', { cam: i, who: victim?.who || null, why: !victim ? 'empty' : i === 0 ? 'room' : victim.state });
    return 'wrong';
  };

  function finishJob() {
    const kind = S.job.kind;
    if (kind !== 'screen') for (const a of S.crew) if (a.state === 'cross' && a.last) a.pause = Math.max(a.pause, R.after - (1 - a.p) * a.dur);
    S.job = null; S.done++;
    emit('done', { kind });
  }

  S.start = (kind) => {
    if (S.job || S.over) return false;
    if (kind === 'screen') {
      const calm = S.cams.map((_, i) => i).filter((i) => i > 0 && i !== S.view && i !== S.want && S.cams[i].dark <= 0 && !S.crew.some((a) => a.at === i));
      if (!calm.length) return false;
      S.job = { kind, cam: calm[Math.floor(rnd() * calm.length)], knocks: 0, t: 0 };
    } else if (kind === 'power') {
      S.job = { kind, step: 'off', t: 0, grip: false, held: 0 };
      S.lit = 0; S.view = null; S.want = null; S.zoomLeft = 0; S.lock = 0;
    } else {
      S.job = { kind, step: 'ring', t: 0 };
      if (S.view === null && S.side > 0) { S.side = -1; emit('sway', {}); }
    }
    emit('job', { kind, cam: S.job.cam });
    return true;
  };

  S.act = () => {
    const j = S.job;
    if (S.over || !j || S.lock > 0 || S.view !== null || S.want !== null) return false;
    if (j.kind === 'power' && j.step === 'off') { j.step = 'turn'; j.t = 0; emit('turnaway', { kind: j.kind }); return true; }
    if (j.kind === 'phone' && j.step === 'ring') { j.step = 'turn'; j.t = 0; S.side = 1; emit('turnaway', { kind: j.kind }); return true; }
    return false;
  };

  S.grip = (on) => {
    const j = S.job;
    if (j?.kind !== 'power' || j.step !== 'at' || j.grip === on) return;
    j.grip = on;
    emit(on ? 'grip' : 'slip');
  };

  function work(dt) {
    const j = S.job;
    if (!j) {
      const next = S.jobs[0];
      if (!next || S.time < next.at) return;
      if (S.time > R.jobsUntil) { S.jobs = []; return; }
      if (S.lock > 0 || S.zoomLeft > 0 || S.want !== null || S.cams.some((c) => c.dark > 0) || S.crew.some((a) => a.last && a.state === 'cross')) return;
      if (S.crew.some((a) => a.who !== 'sheep' && a.state === 'gap' && a.leg === a.route.length - 1)) return;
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
        const n = Math.min(S.count, 1 + Math.floor(j.t / R.relight));
        while (S.lit < n) emit('lit', { cam: S.lit++ });
        if (j.t >= S.count * R.relight) { S.lit = 99; finishJob(); }
      }
    } else if (j.kind === 'phone') {
      if (j.step === 'turn' && j.t >= R.turnAway) { j.step = 'talk'; j.t = 0; emit('talk'); }
      else if (j.step === 'talk' && j.t >= R.talk) { j.step = 'back'; j.t = 0; emit('hang'); }
      else if (j.step === 'back' && j.t >= R.turnAway) finishJob();
    }
  }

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
      if (!S.lock && S.busy) S.busy = false;
      else if (!S.lock && S.view !== null) { emit('back', { cam: S.view }); S.view = null; S.lock = R.leave; }
    }
    S.cams.forEach((c, i) => { if (c.dark > 0) { c.dark = Math.max(0, c.dark - dt); if (!c.dark) emit('signal', { cam: i }); } });
    work(dt);
    for (const a of S.crew) { step(a, dt); if (S.over) return; }
    const stuck = S.crew.find((a) => a.held > 0.35 && a.state === 'cross');
    if (stuck && !S.away() && settled() && S.want === null && S.view === null && S.lock <= 0) { stuck.held = -1; S.side = -S.side; S.sways++; emit('sway', { cam: stuck.at }); }
    if (S.cams.every((c) => c.dark <= 0) && S.job?.kind !== 'power') S.time += dt;
    direct(dt);
    if (S.time >= R.length) { S.time = R.length; S.over = 'clear'; emit('clear'); }
  };

  S.take = () => S.events.splice(0);
  return S;
}

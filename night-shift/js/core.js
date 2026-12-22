export const RULES = {
  length: 60,
  zoom: 0.32,
  leave: 0.2,
  kickHit: 1.05,
  kickWrong: 1.35,
  dark: 3,
  rest: 3.2,
  first: 4.5,
  together: 2,
  gapFrom: 5.6,
  gapTo: 3.1,
  hintFrom: 3.4,
  hintTo: 2.2,
  hintSpread: 1.4,
  escapeFrom: 5.2,
  escapeTo: 4.1,
  feint: 0.28,
  bold: 1.7,
  late: 2.4
};

export const RUNNERS = ['rabbit', 'raccoon', 'giraffe'];

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createShift({ seed = 1, rules = {} } = {}) {
  const R = { ...RULES, ...rules };
  const rnd = random(seed);
  const mix = (a, b, k) => a + (b - a) * k;
  const order = [...RUNNERS, 'innocent'];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const S = {
    R,
    time: 0,
    wall: 0,
    view: null,
    zoomLeft: 0,
    lock: 0,
    bold: false,
    over: null,
    out: null,
    kicks: 0,
    wrong: 0,
    feints: 0,
    next: R.first,
    count: 0,
    events: [],
    rooms: order.map((who) => ({ who, state: 'idle', t: 0, dur: 0, act: rnd() < 0.5 ? 0 : 1, actLeft: 3 + rnd() * 5, dark: 0, rest: 0, feint: false }))
  };

  const emit = (type, room, extra) => S.events.push({ type, room, who: S.rooms[room]?.who, ...extra });
  const set = (room, state, dur = 0) => { room.state = state; room.t = 0; room.dur = dur; };
  const pace = () => Math.min(R.late, Math.max(S.time, S.wall * 0.8) / R.length);
  const busy = () => S.rooms.filter((r) => r.state === 'suspicious' || r.state === 'escape').length;

  function direct(dt) {
    S.next -= dt;
    if (S.next > 0) return;
    const k = pace();
    const limit = S.count < 2 ? 1 : R.together;
    const free = S.rooms.map((r, i) => i).filter((i) => {
      const r = S.rooms[i];
      return r.who !== 'innocent' && r.state === 'idle' && r.dark <= 0 && r.rest <= 0 && !(S.count < 2 && S.view === i);
    });
    if (!free.length || busy() >= limit) { S.next = 0.3; return; }
    const i = free[Math.floor(rnd() * free.length)];
    const room = S.rooms[i];
    room.feint = S.count >= 2 && rnd() < R.feint;
    set(room, 'suspicious', Math.max(1, mix(R.hintFrom, R.hintTo, k)) + rnd() * R.hintSpread);
    emit('suspicious', i);
    S.count++;
    S.next = Math.max(1.4, mix(R.gapFrom, R.gapTo, k)) * (0.8 + rnd() * 0.4);
  }

  function stepRoom(room, i, dt) {
    if (room.dark > 0) {
      room.dark = Math.max(0, room.dark - dt);
      if (!room.dark) emit('signal', i);
      if (room.state === 'suspicious') room.t = Math.min(room.dur, room.t + dt);
      return;
    }
    room.t += dt;
    room.rest = Math.max(0, room.rest - dt);
    if (room.state === 'idle') {
      room.actLeft -= dt;
      if (room.actLeft <= 0) { room.act = 1 - room.act; room.actLeft = 4 + rnd() * 5; }
    } else if (room.state === 'suspicious' && room.t >= room.dur) {
      if (room.feint) {
        set(room, 'idle');
        room.rest = 1.5;
        S.feints++;
        emit('feint', i);
      } else {
        set(room, 'escape', mix(R.escapeFrom, R.escapeTo, pace()));
        emit('escape', i);
      }
    } else if (room.state === 'escape' && room.t >= room.dur) {
      set(room, 'gone');
      S.over = 'out';
      S.out = i;
      emit('gone', i);
    } else if (room.state === 'kicked' && room.t >= room.dur) {
      set(room, 'idle');
    }
  }

  S.look = (i) => {
    if (S.over || S.lock > 0 || S.view !== null || !S.rooms[i]) return false;
    S.view = i;
    S.zoomLeft = R.zoom;
    emit('look', i);
    return true;
  };

  S.back = () => {
    if (S.over || S.lock > 0 || S.view === null) return false;
    emit('back', S.view);
    S.view = null;
    S.zoomLeft = 0;
    S.lock = R.leave;
    return true;
  };

  S.kick = () => {
    if (S.over || S.lock > 0 || S.view === null || S.zoomLeft > 0) return null;
    const i = S.view;
    const room = S.rooms[i];
    if (room.dark > 0 || room.state === 'kicked') return null;
    if (room.state === 'escape') {
      const left = room.dur - room.t;
      set(room, 'kicked', R.kickHit + 1.2);
      room.rest = R.kickHit + R.rest;
      S.lock = R.kickHit;
      S.kicks++;
      emit('kick', i, { left });
      return 'hit';
    }
    S.lock = R.kickWrong;
    S.wrong++;
    room.hurt = R.kickWrong;
    room.dark = R.dark + R.kickWrong;
    emit('wrong', i, { was: room.state });
    return 'wrong';
  };

  S.update = (dt) => {
    if (S.over) return;
    S.wall += dt;
    if (S.zoomLeft > 0) S.zoomLeft = Math.max(0, S.zoomLeft - dt);
    if (S.lock > 0) {
      S.lock = Math.max(0, S.lock - dt);
      if (!S.lock && S.view !== null) { emit('back', S.view); S.view = null; }
    }
    S.bold = S.rooms.filter((r) => r.dark > 0).length >= 2;
    for (let i = 0; i < S.rooms.length; i++) {
      stepRoom(S.rooms[i], i, S.bold && S.rooms[i].state === 'escape' ? dt * R.bold : dt);
      if (S.over) return;
    }
    if (S.rooms.every((r) => r.dark <= 0)) S.time += dt;
    direct(dt);
    if (S.time >= R.length) { S.time = R.length; S.over = 'clear'; emit('clear', -1); }
  };

  S.take = () => S.events.splice(0);
  return S;
}

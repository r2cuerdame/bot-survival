export const W = 360;
export const SHELL_HP = 6;
export const CORE_HP = 9;
export const STRIKES = 5;
export const HERO_HP = 3;
export const SLAM_R = 54;

const REACH = 60;
const WIND = 1.05;
const STUCK = 1.7;
const HITS_PER_CYCLE = 3;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function layout(H) {
  const wall = Math.round(H * 0.27);
  const forge = { x: 276, y: wall + 82 };
  return {
    H,
    wall,
    gate: { x: 180, y: wall, w: 92, h: Math.round(wall * 0.68) },
    gateSpot: { x: 180, y: wall + 36 },
    lock: { x: 180, y: wall - 44 },
    forge,
    forgeSpot: { x: 250, y: forge.y + 84 },
    forgeBox: { x0: 208, x1: 350, y0: 0, y1: forge.y + 62 },
    emberSocket: { x: forge.x - 27, y: forge.y },
    ironSocket: { x: forge.x + 27, y: forge.y },
    heroStart: { x: 180, y: Math.round(H * 0.73) },
    enemyStart: { x: 132, y: Math.round(H * 0.52) },
    ironRest: { x: 76, y: Math.round(H * 0.68) },
    emberRest: { x: 196, y: Math.round(H * 0.7) },
    bounds: { x0: 32, x1: 328, y0: wall + 30, y1: H - 84 },
  };
}

export function createGame(H, emit = () => {}) {
  const g = { L: layout(H) };

  g.reset = () => {
    const L = g.L;
    g.phase = 'ready';
    g.clock = 0;
    g.idle = 0;
    g.hero = {
      ...L.heroStart, hp: HERO_HP, held: [], intent: null, face: -1, walk: 0,
      swing: 0, swingKind: null, cool: 0, safeFor: 0, kx: 0, ky: 0, gone: 0,
    };
    g.enemy = {
      ...L.enemyStart, alive: true, shell: SHELL_HP, core: CORE_HP, state: 'idle', t: 0,
      cycle: 0, flash: 0, slam: null, from: null, safe: null,
    };
    g.iron = { state: 'inside', x: 0, y: 0, z: 0, t: 0 };
    g.ember = { state: 'inside', x: 0, y: 0, z: 0, t: 0 };
    g.fuse = { strikes: 0, join: 0, shape: 0, cool: 0 };
    g.key = { state: 'none', x: 0, y: 0, t: 0 };
    g.gate = { state: 'locked', t: 0, rattle: 0, turn: 0, rise: 0 };
    g.need = 0;
    g.outT = 0;
  };

  g.resize = (H2) => {
    const from = g.L;
    const to = layout(H2);
    const move = (p) => {
      p.x = clamp(p.x, 0, W);
      p.y = to.wall + ((p.y - from.wall) * (to.H - to.wall)) / (from.H - from.wall);
    };
    g.L = to;
    if (g.phase === 'ready') return g.reset();
    [g.hero, g.enemy, g.iron, g.ember, g.key].forEach(move);
    if (g.enemy.slam) move(g.enemy.slam);
    if (g.iron.state === 'socket') Object.assign(g.iron, to.ironSocket);
    if (g.ember.state === 'socket') Object.assign(g.ember, to.emberSocket);
    if (g.key.state === 'ready') Object.assign(g.key, to.forge);
    if (g.key.state === 'used') Object.assign(g.key, to.lock);
    g.hero.intent = null;
  };

  const inForge = (p) => {
    const b = g.L.forgeBox;
    return p.x > b.x0 && p.y < b.y1;
  };

  const keepOut = (p) => {
    const { bounds: b, forgeBox: f } = g.L;
    p.x = clamp(p.x, b.x0, b.x1);
    p.y = clamp(p.y, b.y0, b.y1);
    if (inForge(p)) {
      if (p.x - f.x0 < f.y1 - p.y) p.x = f.x0;
      else p.y = f.y1;
    }
    return p;
  };

  const updatePhase = () => {
    if (g.phase === 'ready' || g.phase === 'out' || g.phase === 'clear') return;
    let next = 'fight';
    if (g.gate.state === 'open') next = 'leave';
    else if (g.gate.state !== 'locked') next = 'unlock';
    else if (g.key.state === 'ready' || g.key.state === 'held') next = 'key';
    else if (g.key.state === 'forming' || (g.iron.state === 'socket' && g.ember.state === 'socket')) next = 'fuse';
    else if (!g.enemy.alive) next = 'gather';
    if (next !== g.phase) {
      g.phase = next;
      g.idle = 0;
      emit('phase', { phase: next });
    }
  };

  g.pick = (x, y) => {
    const L = g.L;
    const c = [];
    const add = (type, p, r) => c.push({ type, d: Math.hypot(p.x - x, p.y - y) / r });
    if (g.enemy.alive) add('enemy', { x: g.enemy.x, y: g.enemy.y - 14 }, 48);
    if (g.iron.state === 'floor') add('iron', g.iron, 36);
    if (g.ember.state === 'floor') add('ember', g.ember, 36);
    add('forge', { x: L.forge.x, y: L.forge.y + 8 }, 66);
    add('gate', { x: L.gate.x, y: L.gate.y - L.gate.h * 0.45 }, 70);
    c.sort((a, b) => a.d - b.d);
    return c[0].d < 1 ? c[0].type : 'floor';
  };

  g.press = (x, y) => {
    if (g.phase === 'clear' || g.phase === 'out') return null;
    if (g.gate.state === 'turning' || g.gate.state === 'rising' || g.hero.gone) return null;
    if (g.phase === 'ready') {
      g.phase = 'fight';
      emit('begin');
    }
    g.idle = 0;
    const type = g.pick(x, y);
    g.hero.intent = type === 'floor' ? { type, ...keepOut({ x, y }) } : { type };
    emit('press', { type, x, y });
    return type;
  };

  g.drag = (x, y) => {
    if (g.hero.intent && g.hero.intent.type === 'floor') Object.assign(g.hero.intent, keepOut({ x, y }));
  };

  const walkTo = (p, speed, dt, stop = 3) => {
    const h = g.hero;
    const d = dist(h, p);
    if (d <= stop) return true;
    const k = Math.min(1, (speed * dt) / d);
    const dx = p.x - h.x;
    if (Math.abs(dx) > 2) h.face = Math.sign(dx);
    h.x += dx * k;
    h.y += (p.y - h.y) * k;
    h.walk += dt * 11;
    return false;
  };

  const swing = (kind) => {
    const h = g.hero;
    h.swing = 0.0001;
    h.swingKind = kind;
    h.cool = 0.3;
    h.intent = null;
    emit('swing', { kind });
  };

  const throwItem = (item, rest) => {
    item.state = 'flying';
    item.t = 0;
    item.fx = g.enemy.x;
    item.fy = g.enemy.y - 16;
    item.tx = rest.x;
    item.ty = rest.y;
    item.x = item.fx;
    item.y = item.fy;
  };

  const strikeEnemy = () => {
    const e = g.enemy;
    if (!e.alive || dist(g.hero, e) > REACH + 24) return emit('whiff');
    if (e.state === 'wind' || e.state === 'slam') {
      e.flash = 0.12;
      return emit('block', { x: e.x, y: e.y - 20 });
    }
    e.flash = 0.16;
    e.cycle += 1;
    if (e.shell > 0) {
      e.shell -= 1;
      emit('hit', { x: e.x, y: e.y - 18, part: 'shell', left: e.shell });
      if (e.shell === 0) {
        throwItem(g.iron, g.L.ironRest);
        Object.assign(e, { state: 'stagger', t: 1.5, cycle: 0 });
        emit('shell', { x: e.x, y: e.y - 18 });
        return;
      }
    } else {
      e.core -= 1;
      emit('hit', { x: e.x, y: e.y - 18, part: 'core', left: e.core });
      if (e.core === 0) {
        e.alive = false;
        e.state = 'dead';
        throwItem(g.ember, g.L.emberRest);
        emit('defeat', { x: e.x, y: e.y - 14 });
        return;
      }
    }
    if (e.cycle >= HITS_PER_CYCLE) startWind();
  };

  const startWind = () => {
    const e = g.enemy;
    const h = g.hero;
    e.state = 'wind';
    e.t = WIND;
    e.cycle = 0;
    e.slam = { x: h.x, y: h.y };
    let best = null;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const raw = { x: h.x + Math.cos(a) * 92, y: h.y + Math.sin(a) * 92 };
      const p = keepOut({ ...raw });
      const score = dist(p, e.slam) * 3 + Math.min(120, dist(p, e));
      if (dist(p, e.slam) > SLAM_R + 16 && g.pick(p.x, p.y) === 'floor' && (!best || score > best.score)) best = { ...p, score };
    }
    e.safe = best ? { x: best.x, y: best.y } : { ...keepOut({ x: W - h.x, y: h.y + 80 }) };
    emit('wind', { x: h.x, y: h.y });
  };

  const hurt = () => {
    const h = g.hero;
    const e = g.enemy;
    if (h.safeFor > 0) return;
    h.hp -= 1;
    h.safeFor = 1.2;
    h.intent = null;
    h.swing = 0;
    const a = Math.atan2(h.y - e.slam.y || 1, h.x - e.slam.x);
    h.kx = Math.cos(a) * 260;
    h.ky = Math.sin(a) * 260;
    emit('hurt', { x: h.x, y: h.y, hp: h.hp });
    if (h.hp <= 0) {
      g.phase = 'out';
      g.outT = 0;
      emit('out');
    }
  };

  const tickEnemy = (dt) => {
    const e = g.enemy;
    if (!e.alive || g.phase === 'ready' || g.phase === 'out') return;
    e.t -= dt;
    if (e.state === 'idle') {
      const d = dist(e, g.hero);
      if (d > 74) {
        const s = (e.shell > 0 ? 24 : 40) * dt;
        e.x += ((g.hero.x - e.x) / d) * s;
        e.y += ((g.hero.y - e.y) / d) * s;
        e.x = clamp(e.x, 54, 306);
        keepOut(e);
      }
      if (e.t < -3.4) startWind();
    } else if (e.state === 'wind' && e.t <= 0) {
      e.state = 'slam';
      e.t = 0.2;
      e.from = { x: e.x, y: e.y };
    } else if (e.state === 'slam') {
      const d = Math.max(1, dist(e.from, e.slam));
      const k = clamp(1 - e.t / 0.2, 0, 1) * clamp((d - 30) / d, 0, 1);
      e.x = e.from.x + (e.slam.x - e.from.x) * k;
      e.y = e.from.y + (e.slam.y - e.from.y) * k;
      if (e.t <= 0) {
        emit('slam', { x: e.slam.x, y: e.slam.y });
        if (dist(g.hero, e.slam) < SLAM_R + 4) hurt();
        keepOut(e);
        e.state = 'stuck';
        e.t = STUCK;
        e.cycle = 0;
      }
    } else if ((e.state === 'stuck' || e.state === 'stagger') && e.t <= 0) {
      e.state = 'idle';
      e.t = 1.2;
    }
  };

  const tickItem = (item, name, dt) => {
    if (item.state === 'flying') {
      item.t += dt / 0.75;
      const k = Math.min(1, item.t);
      item.x = item.fx + (item.tx - item.fx) * k;
      item.y = item.fy + (item.ty - item.fy) * k;
      item.z = k < 0.72 ? Math.sin((k / 0.72) * Math.PI) * 70 : Math.sin(((k - 0.72) / 0.28) * Math.PI) * 14;
      if (k === 1) {
        item.state = 'floor';
        item.z = 0;
        emit('land', { name, x: item.x, y: item.y });
      }
    } else if (item.state === 'placing') {
      item.t += dt / 0.34;
      const k = Math.min(1, item.t);
      const to = name === 'iron' ? g.L.ironSocket : g.L.emberSocket;
      item.x = item.fx + (to.x - item.fx) * k;
      item.y = item.fy + (to.y - item.fy) * k;
      item.z = Math.sin(k * Math.PI) * 26;
      if (k === 1) {
        item.state = 'socket';
        item.z = 0;
        emit('place', { name, x: item.x, y: item.y });
      }
    } else if (item.state === 'floor' && dist(g.hero, item) < 20 && g.phase !== 'out') {
      item.state = 'held';
      g.hero.held.push(name);
      if (g.hero.intent && g.hero.intent.type === name) g.hero.intent = null;
      g.idle = 0;
      emit('take', { name, x: item.x, y: item.y });
    }
  };

  const useForge = () => {
    const h = g.hero;
    h.face = 1;
    if (h.held.length && h.held[0] !== 'key') {
      const name = h.held.shift();
      const item = g[name];
      Object.assign(item, { state: 'placing', t: 0, fx: h.x, fy: h.y - 52 });
      h.intent = null;
      h.cool = 0.25;
      return;
    }
    if (g.key.state === 'ready') {
      g.key.state = 'held';
      h.held.push('key');
      h.intent = null;
      emit('take', { name: 'key', x: g.key.x, y: g.key.y });
      return;
    }
    const placing = g.iron.state === 'placing' || g.ember.state === 'placing';
    const both = g.iron.state === 'socket' && g.ember.state === 'socket';
    if (both && g.fuse.strikes < STRIKES) {
      if (g.fuse.join >= 1 && h.cool <= 0) swing('forge');
      return;
    }
    if (placing || g.key.state === 'forming') {
      if (g.key.state === 'forming') h.intent = null;
      return;
    }
    h.intent = null;
    if (h.held[0] !== 'key') {
      g.need = 1;
      emit('need', { at: 'forge' });
    }
  };

  const strikeForge = () => {
    const f = g.fuse;
    f.strikes += 1;
    emit('forge', { strikes: f.strikes, x: g.L.forge.x, y: g.L.forge.y });
    if (f.strikes === STRIKES) {
      g.iron.state = 'fused';
      g.ember.state = 'fused';
      Object.assign(g.key, { state: 'forming', t: 0, x: g.L.forge.x, y: g.L.forge.y });
      emit('keyborn', { x: g.L.forge.x, y: g.L.forge.y });
    }
  };

  const useGate = () => {
    const h = g.hero;
    h.intent = null;
    if (g.gate.state === 'open') {
      h.gone = 0.0001;
      emit('leave');
    } else if (h.held[0] === 'key') {
      h.held.shift();
      Object.assign(g.key, { state: 'used', t: 0, fx: h.x, fy: h.y - 54 });
      g.gate.state = 'turning';
      g.gate.t = 0;
      emit('insert', g.L.lock);
    } else {
      g.gate.rattle = 0.5;
      g.need = 1;
      emit('need', { at: 'gate' });
    }
  };

  const tickHero = (dt) => {
    const h = g.hero;
    h.cool = Math.max(0, h.cool - dt);
    h.safeFor = Math.max(0, h.safeFor - dt);
    if (h.kx || h.ky) {
      h.x += h.kx * dt;
      h.y += h.ky * dt;
      const f = Math.exp(-9 * dt);
      h.kx = Math.abs(h.kx) < 6 ? 0 : h.kx * f;
      h.ky = Math.abs(h.ky) < 6 ? 0 : h.ky * f;
      keepOut(h);
    }
    if (g.phase === 'out') return;
    if (h.gone) {
      h.gone += dt / 0.95;
      h.y -= 62 * dt;
      h.walk += dt * 9;
      if (h.gone >= 1 && g.phase !== 'clear') {
        g.phase = 'clear';
        emit('clear', { clock: g.clock, hp: h.hp });
      }
      return;
    }
    if (h.swing) {
      const before = h.swing;
      h.swing += dt / 0.24;
      if (before < 0.42 && h.swing >= 0.42) (h.swingKind === 'forge' ? strikeForge : strikeEnemy)();
      if (h.swing >= 1) h.swing = 0;
    }
    const it = h.intent;
    if (!it) return;
    if (it.type === 'floor') {
      if (walkTo(it, 250, dt)) h.intent = null;
    } else if (it.type === 'enemy') {
      if (!g.enemy.alive) h.intent = null;
      else if (dist(h, g.enemy) <= REACH || walkTo(g.enemy, 430, dt, REACH)) {
        if (Math.abs(g.enemy.x - h.x) > 2) h.face = Math.sign(g.enemy.x - h.x);
        if (h.cool <= 0) swing('enemy');
      }
    } else if (it.type === 'iron' || it.type === 'ember') {
      if (g[it.type].state !== 'floor') h.intent = null;
      else walkTo(g[it.type], 230, dt, 6);
    } else if (it.type === 'forge') {
      if (walkTo(g.L.forgeSpot, 230, dt)) useForge();
    } else if (it.type === 'gate') {
      if (walkTo(g.L.gateSpot, 230, dt)) useGate();
    }
    if (!h.gone) keepOut(h);
  };

  const tickWorld = (dt) => {
    const f = g.fuse;
    if (g.iron.state === 'socket' && g.ember.state === 'socket') f.join = Math.min(1, f.join + dt / 0.6);
    f.shape += (f.strikes / STRIKES - f.shape) * (1 - Math.exp(-16 * dt));
    g.need = Math.max(0, g.need - dt / 1.6);
    g.enemy.flash = Math.max(0, g.enemy.flash - dt);
    const k = g.key;
    if (k.state === 'forming') {
      k.t += dt;
      if (k.t >= 1.1) {
        k.state = 'ready';
        k.t = 0;
        emit('keyready', { x: k.x, y: k.y });
      }
    }
    if (k.state !== 'none') f.cool = Math.min(1, f.cool + dt / 2.2);
    const G = g.gate;
    G.rattle = Math.max(0, G.rattle - dt);
    if (G.state === 'turning') {
      G.t += dt;
      const s = clamp(G.t / 0.4, 0, 1);
      k.x = k.fx + (g.L.lock.x - k.fx) * s;
      k.y = k.fy + (g.L.lock.y - k.fy) * s;
      const turned = clamp((G.t - 0.55) / 0.3, 0, 1);
      if (turned > 0 && !G.turn) emit('turn', g.L.lock);
      G.turn = turned;
      if (G.t >= 1.05) {
        G.state = 'rising';
        G.t = 0;
        emit('rise', g.L.gate);
      }
    } else if (G.state === 'rising') {
      G.t += dt;
      const r = clamp(G.t / 1.15, 0, 1);
      G.rise = r * r * (3 - 2 * r);
      if (r === 1) {
        G.state = 'open';
        emit('open', g.L.gate);
      }
    }
  };

  g.update = (dt) => {
    if (g.phase !== 'ready' && g.phase !== 'clear' && g.phase !== 'out') g.clock += dt;
    if (g.phase === 'out') g.outT += dt;
    g.idle += dt;
    tickHero(dt);
    tickEnemy(dt);
    tickItem(g.iron, 'iron', dt);
    tickItem(g.ember, 'ember', dt);
    tickWorld(dt);
    updatePhase();
  };

  g.guide = () => {
    const L = g.L;
    const e = g.enemy;
    const h = g.hero;
    if (g.phase === 'clear' || g.phase === 'out' || h.gone) return null;
    if (e.alive) {
      if (e.state === 'wind') return dist(h, e.slam) < SLAM_R + 6 ? { ...e.safe, r: 24, say: '피해요', urgent: true } : null;
      return { x: e.x, y: e.y - 14, r: 46, say: '눌러서 때려요' };
    }
    if (g.phase === 'unlock') return null;
    if (g.phase === 'leave') return { x: L.gate.x, y: L.gate.y - 40, r: 40, say: '나가요' };
    if (h.held[0] === 'key') return { ...L.lock, r: 34, say: '열쇠로 열어요' };
    if (g.key.state === 'ready') return { x: L.forge.x, y: L.forge.y - 4, r: 42, say: '열쇠를 집어요', above: true };
    if (g.phase === 'fuse') return g.fuse.join >= 1 && g.key.state === 'none' ? { x: L.forge.x, y: L.forge.y, r: 44, say: '두드려요', above: true } : null;
    if (h.held.length) return { ...(h.held[0] === 'iron' ? L.ironSocket : L.emberSocket), r: 28, say: '올려요' };
    if (g.iron.state === 'floor') return { x: g.iron.x, y: g.iron.y, r: 32, say: '주워요' };
    if (g.ember.state === 'floor') return { x: g.ember.x, y: g.ember.y, r: 32, say: '주워요' };
    return null;
  };

  g.reset();
  return g;
}

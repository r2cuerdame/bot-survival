export const BPM = 134;
export const SPB = 60 / BPM;
export const CYCLE = 8;
export const MUSIC = [[0, 4.5]];
export const LOOT = ['clock', 'glasses', 'cage', 'musicbox'];
export const MAP = [
  '###########',
  '#....M....#',
  '#.........#',
  '#..o...o..#',
  '#h........#',
  '#........B#',
  '###.###.###',
  '#.........#',
  '#..o...o.h#',
  '#P........#',
  '#.........#',
  '##.##.##.##',
  '#...#.#...#',
  '#C..#.#..G#',
  '#..h#.#h..#',
  '##.##.##.##',
  '#.........#',
  '#..o...o..#',
  '#h........#',
  '#####E#####',
];
export const W = MAP[0].length;
export const H = MAP.length;
export const EXIT = { x: 5.5, z: H - 0.5 };
export const START = { x: 5.5, z: H - 2.3 };
export const HALL = { x0: 1, x1: 10, z0: 1, z1: 6 };
export const PLAYER_PIECE = { x: 5.5, z: 1.5 };
const spot = (mark, fx, fz) => {
  const z = MAP.findIndex((r) => r.includes(mark));
  const x = MAP[z].indexOf(mark);
  return { x: x + 0.5, z: z + 0.5, fx: x + 0.5 + fx, fz: z + 0.5 + fz };
};
export const PLACES = {
  clock: spot('C', 1, 0),
  glasses: spot('G', -1, 0),
  cage: spot('P', 1, 0),
  musicbox: spot('B', -1, 0),
};
export const HIDES = MAP.flatMap((r, z) => [...r].flatMap((c, x) => (c === 'h' ? [[x, z]] : [])));
const GUARDS = [
  { route: [[1, 7], [9, 7], [8, 10], [2, 10]], at: 1 },
  { route: [[2, 2], [8, 2], [8, 4], [2, 4]], at: 0 },
  { route: [[9, 16]], at: 0, asleep: true },
];
export const NOISE = {
  self: { still: 0.35, soft: 0.85, fast: 2.6 },
  clock: { still: 0.55, soft: 0.55, fast: 0.55 },
  glasses: { still: 0.1, soft: 0.45, fast: 1.5 },
  cage: { still: 0.5, soft: 0.65, fast: 1.1 },
  musicbox: { still: 0.35, soft: 0.35, fast: 0.35 },
};
export const BOX = { rest: 7, wind: 1.5, ring: 3, loud: 2 };
export const TUNE = {
  soft: 1.6,
  fast: 3.05,
  radius: 0.27,
  hideMuffle: 0.65,
  hideAfter: 0.25,
  masked: 0.3,
  echo: 2.6,
  earBase: 0.9,
  earNear: 1.8,
  earDecay: 0.45,
  sleepEar: 0.45,
  stealTime: 1.3,
  stealRange: 1.4,
  viewRange: 4.1,
  viewHalf: 0.47,
  patrol: 1.15,
  chase: 2.3,
};

const cell = (cx, cz) => (cx < 0 || cz < 0 || cx >= W || cz >= H ? '#' : MAP[cz][cx]);
export const solid = (cx, cz) => !'.h'.includes(cell(cx, cz));
export const hideCell = (cx, cz) => cell(cx, cz) === 'h';
export const inHall = (x, z) => x >= HALL.x0 && x < HALL.x1 && z >= HALL.z0 && z < HALL.z1;

export function musicAt(beat) {
  const b = ((beat % CYCLE) + CYCLE) % CYCLE;
  for (const [a, e] of MUSIC) if (b >= a && b < e) return { loud: true, left: e - b, span: e - a };
  let left = Infinity;
  let prev = MUSIC[MUSIC.length - 1][1] - CYCLE;
  for (const [a, e] of MUSIC) {
    left = Math.min(left, a > b ? a - b : a + CYCLE - b);
    if (e <= b) prev = Math.max(prev, e);
  }
  return { loud: false, left, span: left + (b - prev) };
}

export function boxAt(age) {
  if (age < 0) return { phase: 'rest', left: BOX.rest };
  const t = age % (BOX.rest + BOX.wind + BOX.ring);
  if (t < BOX.rest) return { phase: 'rest', left: BOX.rest - t };
  if (t < BOX.rest + BOX.wind) return { phase: 'wind', left: BOX.rest + BOX.wind - t };
  return { phase: 'ring', left: BOX.rest + BOX.wind + BOX.ring - t };
}

export function sees(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.ceil(d / 0.09);
  for (let i = 1; i < n; i += 1) {
    const t = i / n;
    if (solid(Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t))) return false;
  }
  return true;
}

export function rayLength(x, z, angle, max) {
  const dx = Math.sin(angle);
  const dz = Math.cos(angle);
  for (let d = 0.1; d < max; d += 0.08) {
    if (solid(Math.floor(x + dx * d), Math.floor(z + dz * d))) return d;
  }
  return max;
}

export function findPath(sx, sz, tx, tz) {
  const key = (x, z) => z * W + x;
  const from = new Int16Array(W * H).fill(-2);
  from[key(sx, sz)] = -1;
  const queue = [key(sx, sz)];
  for (let i = 0; i < queue.length; i += 1) {
    const at = queue[i];
    const x = at % W;
    const z = (at - x) / W;
    if (x === tx && z === tz) {
      const path = [];
      for (let k = at; k !== -1; k = from[k]) path.push([(k % W) + 0.5, Math.floor(k / W) + 0.5]);
      return path.reverse();
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (solid(nx, nz) || from[key(nx, nz)] !== -2) continue;
      if (hideCell(nx, nz) && (nx !== tx || nz !== tz)) continue;
      from[key(nx, nz)] = at;
      queue.push(key(nx, nz));
    }
  }
  return [];
}

export function openCellNear(x, z) {
  const cx = Math.floor(x);
  const cz = Math.floor(z);
  if (!solid(cx, cz)) return [cx, cz];
  let best = null;
  for (let dz = -2; dz <= 2; dz += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      if (solid(cx + dx, cz + dz)) continue;
      const d = Math.hypot(cx + dx + 0.5 - x, cz + dz + 0.5 - z);
      if (!best || d < best.d) best = { d, c: [cx + dx, cz + dz] };
    }
  }
  return best.c;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (a, b, max) => a + Math.max(-max, Math.min(max, wrap(b - a)));

export class Sim {
  constructor() {
    this.reset();
  }

  reset() {
    this.time = 0;
    this.beat = 0;
    this.state = 'play';
    this.stolen = [];
    this.boxFrom = 0;
    this.box = 'rest';
    this.pull = { item: null, t: 0 };
    this.player = { x: START.x, z: START.z, angle: Math.PI, gait: 'still', moving: false, walk: 0, still: 0, hidden: false, noise: NOISE.self.still };
    this.music = musicAt(0);
    this.stepClock = 0;
    this.heardCount = 0;
    this.heardInHall = 0;
    this.caughtBy = -1;
    this.caughtHow = '';
    this.guards = GUARDS.map((g, i) => {
      const [x, z] = g.route[g.at];
      return {
        id: i,
        route: g.route,
        leg: g.at,
        x: x + 0.5,
        z: z + 0.5,
        angle: g.asleep ? 0 : -Math.PI / 2,
        mode: g.asleep ? 'asleep' : 'patrol',
        path: [],
        wait: 0,
        ear: 0,
        eye: 0,
        hears: false,
        again: 0,
        look: 0,
      };
    });
    this.events = [];
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  take() {
    const e = this.events;
    this.events = [];
    return e;
  }

  step(dt, input) {
    if (this.state !== 'play') return;
    this.time += dt;
    this.beat += dt / SPB;
    this.music = musicAt(this.beat);
    this.movePlayer(dt, input);
    this.tickBox();
    this.sound(dt);
    this.steal(dt);
    for (const g of this.guards) this.guard(g, dt);
    const p = this.player;
    if (this.state === 'play' && this.stolen.length && p.z > EXIT.z - 0.75 && Math.abs(p.x - EXIT.x) < 0.5) {
      this.state = 'escaped';
      this.emit('escaped');
    }
  }

  tickBox() {
    if (!this.stolen.includes('musicbox')) return;
    const { phase } = boxAt(this.time - this.boxFrom);
    if (phase !== this.box) {
      this.box = phase;
      this.emit('box', { phase });
    }
  }

  carried(gait) {
    let n = 0;
    for (const s of this.stolen) n += NOISE[s][gait];
    if (this.box === 'ring') n += BOX.loud;
    return n;
  }

  radiusFor(gait) {
    const p = this.player;
    let r = NOISE.self[gait] + this.carried(gait);
    if (p.hidden) r *= TUNE.hideMuffle;
    else if (inHall(p.x, p.z) && !this.plainHall) r *= this.music.loud ? TUNE.masked : gait === 'still' ? 1 : TUNE.echo;
    return r;
  }

  sound(dt) {
    const p = this.player;
    const want = this.radiusFor(p.gait);
    const k = want > p.noise ? 14 : 9;
    p.noise += (want - p.noise) * Math.min(1, dt * k);
  }

  blocked(x, z) {
    const r = TUNE.radius;
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const cx = Math.floor(x + ox);
      const cz = Math.floor(z + oz);
      if (this.stolen.length && cell(cx, cz) === 'E') continue;
      if (solid(cx, cz)) return true;
    }
    return false;
  }

  movePlayer(dt, input) {
    const p = this.player;
    const mag = Math.min(1, Math.hypot(input.x, input.y));
    p.moving = mag > 0.12;
    if (!p.moving) {
      p.gait = 'still';
      p.still += dt;
      this.stepClock = 0.2;
      if (!p.hidden && p.still > TUNE.hideAfter && hideCell(Math.floor(p.x), Math.floor(p.z)) && !this.guards.some((g) => g.eye > 0.3)) {
        p.hidden = true;
        this.emit('hide');
      }
      return;
    }
    p.still = 0;
    p.hidden = false;
    p.gait = input.fast ? 'fast' : 'soft';
    const v = TUNE[p.gait];
    const dx = (input.x / mag) * v * dt;
    const dz = (input.y / mag) * v * dt;
    const nudge = v * dt * 0.7;
    if (!this.blocked(p.x + dx, p.z)) p.x += dx;
    else if (Math.abs(input.x) > Math.abs(input.y) * 1.6) this.slide('z', nudge, Math.sign(dx));
    if (!this.blocked(p.x, p.z + dz)) p.z += dz;
    else if (Math.abs(input.y) > Math.abs(input.x) * 1.6) this.slide('x', nudge, Math.sign(dz));
    p.angle = turn(p.angle, Math.atan2(input.x, input.y), dt * 14);
    p.walk += v * dt;
    this.stepClock += dt;
    if (this.stepClock >= (p.gait === 'fast' ? 0.26 : 0.42)) {
      this.stepClock = 0;
      this.emit('step', { gait: p.gait });
    }
  }

  slide(axis, amount, sign) {
    const p = this.player;
    for (const s of [-1, 1]) {
      const x = axis === 'x' ? p.x + s * 0.45 : p.x + sign * 0.2;
      const z = axis === 'z' ? p.z + s * 0.45 : p.z + sign * 0.2;
      const nx = axis === 'x' ? p.x + s * amount : p.x;
      const nz = axis === 'z' ? p.z + s * amount : p.z;
      if (!this.blocked(x, z) && !this.blocked(nx, nz)) {
        p.x = nx;
        p.z = nz;
        return;
      }
    }
  }

  sendTo(g, x, z) {
    const [tx, tz] = openCellNear(x, z);
    g.mode = 'search';
    g.path = findPath(Math.floor(g.x), Math.floor(g.z), tx, tz).slice(1);
    g.look = 0;
    g.lookAt = Math.atan2(x - g.x, z - g.z);
  }

  steal(dt) {
    const p = this.player;
    let near = null;
    for (const s of LOOT) {
      if (this.stolen.includes(s)) continue;
      const m = PLACES[s];
      if (Math.hypot(m.x - p.x, m.z - p.z) < TUNE.stealRange && sees(p.x, p.z, m.fx, m.fz)) near = s;
    }
    if (!near) {
      this.pull.t = Math.max(0, this.pull.t - dt * 2);
      if (!this.pull.t) this.pull.item = null;
      return;
    }
    if (near !== this.pull.item) {
      this.pull = { item: near, t: 0 };
      this.emit('pull', { item: near });
    }
    this.pull.t += dt;
    if (this.pull.t < TUNE.stealTime) return;
    this.pull = { item: null, t: 0 };
    this.stolen.push(near);
    if (near === 'musicbox') this.boxFrom = this.time;
    this.emit('stolen', { item: near, count: this.stolen.length });
  }

  listen(g, d, dt) {
    const p = this.player;
    g.hears = !this.deaf && d < p.noise;
    if (!g.hears) {
      g.ear = Math.max(0, g.ear - dt * TUNE.earDecay);
      return;
    }
    const before = g.ear;
    const rate = (TUNE.earBase + TUNE.earNear * (1 - d / p.noise)) * (g.mode === 'asleep' ? TUNE.sleepEar : 1);
    g.ear = Math.min(1.2, g.ear + dt * rate);
    if (before < 0.35 && g.ear >= 0.35) {
      this.emit('perk', { guard: g.id });
      if (g.mode === 'patrol') {
        g.wait = Math.max(g.wait, 0.6);
        g.lookAt = Math.atan2(p.x - g.x, p.z - g.z);
      }
    }
    if (g.ear < 1) return;
    g.again -= dt;
    if (g.mode !== 'search') {
      const woke = g.mode === 'asleep';
      this.heardCount += 1;
      if (inHall(p.x, p.z)) this.heardInHall += 1;
      this.sendTo(g, p.x, p.z);
      g.wait = woke ? 0.9 : 0.4;
      g.again = 0.4;
      this.emit(woke ? 'wake' : 'heard', { guard: g.id });
    } else if (g.again <= 0) {
      g.again = 0.4;
      this.sendTo(g, p.x, p.z);
    }
  }

  guard(g, dt) {
    if (this.state !== 'play') return;
    const p = this.player;
    const dx = p.x - g.x;
    const dz = p.z - g.z;
    const d = Math.hypot(dx, dz);
    this.listen(g, d, dt);
    if (g.mode === 'asleep') return;
    const range = TUNE.viewRange;
    const off = Math.abs(wrap(Math.atan2(dx, dz) - g.angle));
    const visible = !p.hidden && d < range && off < TUNE.viewHalf && sees(g.x, g.z, p.x, p.z);
    g.visible = visible;
    if (visible) {
      const before = g.eye;
      g.eye += dt / (0.3 + 0.62 * (d / range));
      if (before < 0.3 && g.eye >= 0.3) this.emit('glimpse', { guard: g.id });
      if (g.eye > 0.3) {
        g.angle = turn(g.angle, Math.atan2(dx, dz), dt * 2.2);
        g.wait = Math.max(g.wait, 0.3);
        g.seen = { x: p.x, z: p.z };
      }
    } else {
      g.eye = Math.max(0, g.eye - dt * 0.75);
      if (g.seen && g.eye < 0.85) {
        this.sendTo(g, g.seen.x, g.seen.z);
        g.wait = 0.3;
        g.seen = null;
      }
    }
    if (g.eye >= 1 || d < 0.52) {
      this.state = 'caught';
      this.caughtBy = g.id;
      this.caughtHow = p.hidden ? 'found' : g.ear > 0.6 ? 'sound' : 'light';
      this.emit('caught', { guard: g.id });
      return;
    }
    if (g.wait > 0) {
      g.wait -= dt;
      if (g.lookAt !== undefined && !visible) g.angle = turn(g.angle, g.lookAt, dt * 4.2);
      return;
    }
    g.lookAt = undefined;
    if (!g.path.length) {
      this.arrive(g, dt);
      return;
    }
    const [tx, tz] = g.path[0];
    const ex = tx - g.x;
    const ez = tz - g.z;
    const e = Math.hypot(ex, ez);
    const want = Math.atan2(ex, ez);
    if (e > 0.02) g.angle = turn(g.angle, want, dt * (g.mode === 'search' ? 6 : 4.6));
    const facing = Math.abs(wrap(want - g.angle));
    const v = (g.mode === 'search' ? TUNE.chase : TUNE.patrol) * (facing > 0.8 ? 0.15 : 1);
    if (e <= v * dt) {
      g.x = tx;
      g.z = tz;
      g.path.shift();
    } else {
      g.x += (ex / e) * v * dt;
      g.z += (ez / e) * v * dt;
    }
  }

  arrive(g, dt) {
    if (g.mode === 'search') {
      const a = Math.floor(g.look / 0.7);
      g.look += dt;
      const b = Math.floor(g.look / 0.7);
      if (a !== b || g.look === dt) g.sweep = g.angle + (b % 2 ? 1.5 : -1.1);
      if (g.sweep !== undefined) g.angle = turn(g.angle, g.sweep, dt * 2.6);
      if (g.look < 2.6) return;
      g.mode = 'patrol';
      g.sweep = undefined;
      g.leg = 0;
      const away = ([x, z]) => Math.hypot(x + 0.5 - g.x, z + 0.5 - g.z);
      g.route.forEach((q, i) => {
        if (away(q) < away(g.route[g.leg])) g.leg = i;
      });
      this.emit('calm', { guard: g.id });
    } else {
      if (g.route.length === 1) {
        g.look += dt;
        g.angle = Math.sin(g.look * 0.8) * 1.1 - 0.9;
        const [x, z] = g.route[0];
        if (Math.floor(g.x) === x && Math.floor(g.z) === z) return;
      }
      g.leg = (g.leg + 1) % g.route.length;
    }
    const [x, z] = g.route[g.leg];
    g.path = findPath(Math.floor(g.x), Math.floor(g.z), x, z).slice(1);
  }
}

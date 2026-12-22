export const BPM = 134;
export const SPB = 60 / BPM;
export const CYCLE = 8;
export const STRIKES = 3;

export const STEP = { still: 0.3, walk: 0.85, run: 2.6 };
export const ITEMS = {
  candlestick: { value: 1, still: 0, walk: 0, run: 0.6, ring: 0, voice: null },
  glasses: { value: 2, still: 0, walk: 0.15, run: 1.8, ring: 0, voice: 'bass' },
  clock: { value: 3, still: 1.1, walk: 1.1, run: 1.1, ring: 0, voice: 'drums' },
  musicbox: { value: 4, still: 0, walk: 0, run: 0, ring: 4, voice: 'lead' },
};
export const LOOT = Object.keys(ITEMS);
export const TOTAL = LOOT.reduce((a, k) => a + ITEMS[k].value, 0);
export const BOX = { rest: 6, wind: 0, ring: 0 };
export const CLOCK = { seconds: 0, beats: 0 };
export function useItems({ files }) {
  BOX.wind = files['musicbox_wind.wav'].seconds;
  BOX.ring = files['musicbox_ring.wav'].seconds;
  CLOCK.seconds = files['clock_tick.wav'].intervalSeconds;
  CLOCK.beats = files['clock_tick.wav'].beats;
}
export const VOICES = {
  drums: [[0, 2.5], [4, 5.5]],
  bass: [[2, 4]],
  lead: [[5, 6.5]],
};
export const LEFTOVER = [[1, 3]];

export const TUNE = {
  walk: 1.6,
  run: 3.05,
  radius: 0.27,
  noiseWall: 0.8,
  earBase: 0.9,
  earNear: 1.8,
  earDecay: 0.45,
  sleepEar: 0.45,
  stealTime: 1.3,
  stealRange: 1.45,
  viewRange: 4.1,
  viewHalf: 0.47,
  patrol: 1.15,
  chase: 2.2,
};

export const STAGES = [
  {
    name: '저택',
    music: false,
    load: 1,
    viewLoss: 0,
    map: [
      '###########',
      '#.........#',
      '#.........#',
      '#..o...o..#',
      '#.........#',
      '#........B#',
      '###.###.###',
      '#.........#',
      '#..o...o..#',
      '#C........#',
      '#.........#',
      '##.##.##.##',
      '#...#.#...#',
      '#S..#.#..G#',
      '#...#.#...#',
      '##.##.##.##',
      '#.........#',
      '#..o...o..#',
      '#.........#',
      '#####E#####',
    ],
    guards: [
      { route: [[1, 7], [9, 7], [8, 10], [2, 10]], at: 1 },
      { route: [[2, 2], [8, 2], [8, 4], [2, 4]], at: 0 },
      { route: [[9, 16]], at: 0, asleep: true },
    ],
  },
  {
    name: '음악 홀',
    music: true,
    load: 0.6,
    mask: 0.2,
    echo: 2.4,
    viewLoss: 0.35,
    map: [
      '###########',
      '#....B....#',
      '#.........#',
      '#..o...o..#',
      '#.........#',
      '###..#..###',
      '#.........#',
      '#G..o.o..C#',
      '#.........#',
      '#..o...o..#',
      '#.........#',
      '####...####',
      '#.........#',
      '#S.o...o..#',
      '#.........#',
      '#.........#',
      '#####E#####',
    ],
    guards: [
      { route: [[2, 6], [8, 6], [8, 10], [2, 10]], at: 3 },
      { route: [[8, 4], [8, 2], [2, 2], [2, 4]], at: 1 },
      { route: [[8, 12], [8, 14], [2, 14], [2, 12]], at: 0, asleep: true },
    ],
  },
];

const MARKS = { S: 'candlestick', G: 'glasses', C: 'clock', B: 'musicbox' };

export class Level {
  constructor(index) {
    Object.assign(this, STAGES[index]);
    this.index = index;
    this.W = this.map[0].length;
    this.H = this.map.length;
    this.exit = { x: 5.5, z: this.H - 0.5 };
    this.start = { x: 5.5, z: this.H - 2.3 };
    this.places = {};
    this.map.forEach((row, z) => [...row].forEach((c, x) => {
      const kind = MARKS[c];
      if (!kind) return;
      const fx = x === 1 ? 1 : x === this.W - 2 ? -1 : 0;
      this.places[kind] = { x: x + 0.5, z: z + 0.5, fx: x + 0.5 + fx, fz: z + 0.5 + (fx ? 0 : 1) };
    }));
  }

  cell(cx, cz) {
    return cx < 0 || cz < 0 || cx >= this.W || cz >= this.H ? '#' : this.map[cz][cx];
  }

  solid(cx, cz) {
    return this.cell(cx, cz) !== '.';
  }

  sees(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(d / 0.09);
    for (let i = 1; i < n; i += 1) {
      const t = i / n;
      if (this.solid(Math.floor(ax + (bx - ax) * t), Math.floor(az + (bz - az) * t))) return false;
    }
    return true;
  }

  rayLength(x, z, angle, max) {
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    for (let d = 0.1; d < max; d += 0.08) {
      if (this.solid(Math.floor(x + dx * d), Math.floor(z + dz * d))) return d;
    }
    return max;
  }

  findPath(sx, sz, tx, tz) {
    const key = (x, z) => z * this.W + x;
    const from = new Int16Array(this.W * this.H).fill(-2);
    from[key(sx, sz)] = -1;
    const queue = [key(sx, sz)];
    for (let i = 0; i < queue.length; i += 1) {
      const at = queue[i];
      const x = at % this.W;
      const z = (at - x) / this.W;
      if (x === tx && z === tz) {
        const path = [];
        for (let k = at; k !== -1; k = from[k]) path.push([(k % this.W) + 0.5, Math.floor(k / this.W) + 0.5]);
        return path.reverse();
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (this.solid(nx, nz) || from[key(nx, nz)] !== -2) continue;
        from[key(nx, nz)] = at;
        queue.push(key(nx, nz));
      }
    }
    return [];
  }

  openCellNear(x, z) {
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    if (!this.solid(cx, cz)) return [cx, cz];
    let best = null;
    for (let dz = -2; dz <= 2; dz += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (this.solid(cx + dx, cz + dz)) continue;
        const d = Math.hypot(cx + dx + 0.5 - x, cz + dz + 0.5 - z);
        if (!best || d < best.d) best = { d, c: [cx + dx, cz + dz] };
      }
    }
    return best.c;
  }
}

export function windowsFor(stolen) {
  const voices = LOOT.filter((k) => ITEMS[k].voice && !stolen.includes(k)).map((k) => VOICES[ITEMS[k].voice]);
  const all = (voices.length ? voices.flat() : LEFTOVER).slice().sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of all) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1e-6) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function musicAt(stolen, beat) {
  const b = ((beat % CYCLE) + CYCLE) % CYCLE;
  const w = windowsFor(stolen);
  for (const [a, e] of w) if (b >= a && b < e) return { loud: true, left: e - b, span: e - a };
  let left = Infinity;
  let prev = w[w.length - 1][1] - CYCLE;
  for (const [a, e] of w) {
    left = Math.min(left, a > b ? a - b : a + CYCLE - b);
    if (e <= b) prev = Math.max(prev, e);
  }
  return { loud: false, left, span: left + (b - prev) };
}

export function boxAt(age) {
  const t = Math.max(0, age) % (BOX.rest + BOX.wind + BOX.ring);
  if (t < BOX.rest) return { phase: 'rest', left: BOX.rest - t };
  if (t < BOX.rest + BOX.wind) return { phase: 'wind', left: BOX.rest + BOX.wind - t };
  return { phase: 'ring', left: BOX.rest + BOX.wind + BOX.ring - t };
}

export function noiseRadius({ level, gait, stolen, ringing, loud }) {
  const steps = STEP[gait] * (!level.music || gait === 'still' ? 1 : loud ? level.mask : level.echo);
  let goods = 0;
  for (const k of stolen) goods += ITEMS[k][gait] + (ringing ? ITEMS[k].ring : 0);
  return steps + goods * level.load;
}

export const loudness = (radius) => radius ** 0.7;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (a, b, max) => a + Math.max(-max, Math.min(max, wrap(b - a)));

export class Sim {
  constructor(stage = 0) {
    this.reset(stage);
  }

  reset(stage = this.level.index) {
    if (!this.level || this.level.index !== stage) this.level = new Level(stage);
    const { start, guards } = this.level;
    this.time = 0;
    this.beat = 0;
    this.state = 'play';
    this.stolen = [];
    this.boxFrom = 0;
    this.box = 'rest';
    this.pull = { item: null, t: 0 };
    this.player = { x: start.x, z: start.z, angle: Math.PI, gait: 'still', moving: false, walk: 0, still: 0, noise: STEP.still };
    this.music = musicAt([], 0);
    this.stepClock = 0;
    this.heardCount = 0;
    this.lastStrike = -9;
    this.value = 0;
    this.caughtBy = -1;
    this.caughtHow = '';
    this.guards = guards.map((g, i) => {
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
    this.music = musicAt(this.stolen, this.beat);
    this.movePlayer(dt, input);
    this.tickBox();
    this.sound(dt);
    this.steal(dt);
    for (const g of this.guards) this.guard(g, dt);
    const p = this.player;
    if (this.state === 'play' && this.stolen.length && p.z > this.level.exit.z - 0.75 && Math.abs(p.x - this.level.exit.x) < 0.5) {
      this.state = 'escaped';
      this.emit('escaped');
    }
  }

  tickBox() {
    if (this.deafToBox || !this.stolen.includes('musicbox')) return;
    const { phase } = boxAt(this.time - this.boxFrom);
    if (phase !== this.box) {
      this.box = phase;
      this.emit('box', { phase });
    }
  }

  radiusFor(gait, ringing = this.box === 'ring') {
    return noiseRadius({ level: this.level, gait, stolen: this.stolen, ringing, loud: this.deafToMusic ? false : this.music.loud });
  }

  boxLeft() {
    return boxAt(this.time - this.boxFrom).left;
  }

  soon() {
    return this.radiusFor(this.player.gait, true);
  }

  viewRange() {
    return TUNE.viewRange - this.stolen.length * this.level.viewLoss;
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
      if (this.stolen.length && this.level.cell(cx, cz) === 'E') continue;
      if (this.level.solid(cx, cz)) return true;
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
      return;
    }
    p.still = 0;
    p.gait = input.fast ? 'run' : 'walk';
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
    if (this.stepClock >= (p.gait === 'run' ? 0.26 : 0.42)) {
      this.stepClock = 0;
      this.emit('step', { gait: p.gait, masked: this.level.music && this.music.loud });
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

  sendTo(g, x, z, mode = 'search') {
    const [tx, tz] = this.level.openCellNear(x, z);
    g.mode = mode;
    g.path = this.level.findPath(Math.floor(g.x), Math.floor(g.z), tx, tz).slice(1);
    g.look = 0;
    g.lookAt = Math.atan2(x - g.x, z - g.z);
  }

  steal(dt) {
    const p = this.player;
    let near = null;
    for (const s of LOOT) {
      if (this.stolen.includes(s)) continue;
      const m = this.level.places[s];
      if (Math.hypot(m.x - p.x, m.z - p.z) < TUNE.stealRange && this.level.sees(p.x, p.z, m.fx, m.fz)) near = s;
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
    this.value += ITEMS[near].value;
    if (near === 'musicbox') this.boxFrom = this.time;
    this.music = musicAt(this.stolen, this.beat);
    this.emit('stolen', { item: near, count: this.stolen.length });
    if (this.level.music) this.inspect(near);
  }

  inspect(item) {
    const m = this.level.places[item];
    let best = null;
    for (const g of this.guards) {
      if (g.mode === 'asleep') {
        g.mode = 'patrol';
        g.wait = 1.4;
        this.emit('wake', { guard: g.id });
        continue;
      }
      const d = Math.hypot(g.x - m.x, g.z - m.z);
      if (!best || d < best.d) best = { d, g };
    }
    if (!best || !ITEMS[item].voice) return;
    this.sendTo(best.g, m.fx, m.fz, 'check');
    best.g.wait = 1.5;
  }

  listen(g, d, dt) {
    const p = this.player;
    const reach = p.noise * (this.level.sees(g.x, g.z, p.x, p.z) ? 1 : TUNE.noiseWall);
    g.hears = !this.deaf && d < reach;
    if (!g.hears) {
      g.ear = Math.max(0, g.ear - dt * TUNE.earDecay);
      return;
    }
    const before = g.ear;
    const rate = (TUNE.earBase + TUNE.earNear * (1 - d / reach)) * (g.mode === 'asleep' ? TUNE.sleepEar : 1);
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
      this.sendTo(g, p.x, p.z);
      g.wait = woke ? 0.9 : 0.4;
      g.again = 0.4;
      this.emit(woke ? 'wake' : 'heard', { guard: g.id });
      this.strike(g);
    } else if (g.again <= 0) {
      g.again = 0.4;
      this.sendTo(g, p.x, p.z);
    }
  }

  strike(g) {
    if (this.time - this.lastStrike < 1) return;
    this.lastStrike = this.time;
    this.heardCount += 1;
    this.emit('strike', { count: this.heardCount });
    if (this.heardCount >= STRIKES) this.catch(g, 'strikes');
  }

  catch(g, how) {
    this.state = 'caught';
    this.caughtBy = g.id;
    this.caughtHow = how;
    this.emit('caught', { guard: g.id });
  }

  guard(g, dt) {
    if (this.state !== 'play') return;
    const p = this.player;
    const dx = p.x - g.x;
    const dz = p.z - g.z;
    const d = Math.hypot(dx, dz);
    this.listen(g, d, dt);
    if (g.mode === 'asleep' || this.state !== 'play') return;
    const range = this.viewRange();
    const off = Math.abs(wrap(Math.atan2(dx, dz) - g.angle));
    const visible = d < range && off < TUNE.viewHalf && this.level.sees(g.x, g.z, p.x, p.z);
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
      this.catch(g, g.ear > 0.6 ? 'sound' : 'light');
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
    const v = (g.mode === 'search' ? TUNE.chase : g.mode === 'check' ? TUNE.chase * 0.85 : TUNE.patrol) * (facing > 0.8 ? 0.15 : 1);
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
    if (g.mode === 'search' || g.mode === 'check') {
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
    g.path = this.level.findPath(Math.floor(g.x), Math.floor(g.z), x, z).slice(1);
  }
}

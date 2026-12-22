export const BPM = 134;
export const SPB = 60 / BPM;
export const CYCLE = 8;
export const STEMS = ['drums', 'bass', 'lead'];
export const LOOT = ['clock', 'glasses', 'parrot'];
export const WINDOWS = {
  drums: [[0, 2.5], [4, 5.5]],
  bass: [[2, 4]],
  lead: [[5, 6.5]],
};
export const MAP = [
  '###########',
  '#....C....#',
  '#.........#',
  '#..o...o..#',
  '#.........#',
  '###..#..###',
  '#.........#',
  '#G..o.o..P#',
  '#.........#',
  '#..o...o..#',
  '#.........#',
  '####...####',
  '#.........#',
  '#..o...o..#',
  '#.........#',
  '#.........#',
  '#####E#####',
];
export const W = MAP[0].length;
export const H = MAP.length;
export const START = { x: 5.5, z: 14.7 };
export const SPOTS = {
  clock: { x: 5.5, z: 1.5, fx: 5.5, fz: 2.6 },
  glasses: { x: 1.5, z: 7.5, fx: 2.6, fz: 7.5 },
  parrot: { x: 9.5, z: 7.5, fx: 8.4, fz: 7.5 },
};
export const BAND = {
  lead: { x: 7.5, z: 3.5 },
  bass: { x: 4.5, z: 7.5 },
  drums: { x: 7.5, z: 9.5 },
};
const GUARDS = [
  { route: [[2, 6], [8, 6], [8, 10], [2, 10]], at: 3 },
  { route: [[8, 4], [8, 2], [2, 2], [2, 4]], at: 1 },
  { route: [[8, 12], [8, 14], [2, 14], [2, 12]], at: 0, asleep: true },
];
export const STRIKES = 3;
export const TUNE = {
  speed: 3.05,
  radius: 0.27,
  noiseRadius: 5.6,
  noiseWall: 0.8,
  noiseGrow: 0.25,
  leak: 1.25,
  earStep: 0.7,
  earDecay: 0.32,
  stepEvery: 0.26,
  grace: 0.26,
  stealTime: SPB * 3,
  stealRange: 1.45,
  viewRange: 4.3,
  viewLoss: 0.35,
  viewHalf: 0.47,
  patrol: 1.15,
  chase: 2.05,
};

export function solid(cx, cz) {
  if (cx < 0 || cz < 0 || cx >= W || cz >= H) return true;
  return MAP[cz][cx] !== '.';
}

export function windowsFor(music) {
  const all = STEMS.filter((s) => music[s]).flatMap((n) => WINDOWS[n]).slice().sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of all) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1e-6) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function coverAt(music, beat) {
  const b = ((beat % CYCLE) + CYCLE) % CYCLE;
  const w = windowsFor(music);
  for (const [a, e] of w) {
    if (b >= a && b < e) {
      let left = e - b;
      if (e >= CYCLE && w[0][0] === 0) left += w[0][1];
      return { loud: true, left, span: e - a };
    }
  }
  let next = Infinity;
  let prev = 0;
  for (const [a, e] of w) {
    const d = a > b ? a - b : a + CYCLE - b;
    if (d < next) next = d;
    if (e <= b) prev = Math.max(prev, e);
  }
  return { loud: false, left: next, span: next + (b - prev) };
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
  const from = new Map([[key(sx, sz), -1]]);
  const queue = [[sx, sz]];
  while (queue.length) {
    const [x, z] = queue.shift();
    if (x === tx && z === tz) {
      const path = [];
      let k = key(x, z);
      while (k !== -1) {
        path.push([(k % W) + 0.5, Math.floor(k / W) + 0.5]);
        k = from.get(k);
      }
      return path.reverse();
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (solid(nx, nz) || from.has(key(nx, nz))) continue;
      from.set(key(nx, nz), key(x, z));
      queue.push([nx, nz]);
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
const turn = (a, b, max) => {
  const d = wrap(b - a);
  return a + Math.max(-max, Math.min(max, d));
};

export class Sim {
  constructor() {
    this.reset();
  }

  reset() {
    this.time = 0;
    this.beat = 0;
    this.state = 'play';
    this.music = { drums: true, bass: true, lead: true };
    this.stolen = [];
    this.pull = { item: null, t: 0 };
    this.player = { x: START.x, z: START.z, angle: Math.PI, moving: false, walk: 0, noise: 0, noiseSize: 0, leak: 0 };
    this.quietMove = 0;
    this.stepClock = 0;
    this.heardCount = 0;
    this.lastStrike = -9;
    this.lastLeak = false;
    this.alarmed = false;
    this.spottedPeak = 0;
    this.caughtBy = -1;
    this.guards = GUARDS.map((g, i) => {
      const [x, z] = g.route[g.at];
      return {
        id: i,
        route: g.route,
        leg: g.at,
        x: x + 0.5,
        z: z + 0.5,
        angle: i === 2 ? 0 : i === 0 ? Math.PI : -Math.PI / 2,
        mode: g.asleep ? 'asleep' : 'patrol',
        path: [],
        wait: 0,
        ear: 0,
        eye: 0,
        goal: null,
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

  viewRange() {
    return TUNE.viewRange - this.stolen.length * TUNE.viewLoss;
  }

  noiseRadius() {
    return TUNE.noiseRadius * (1 + TUNE.noiseGrow * this.stolen.length);
  }

  leakRadius() {
    return TUNE.leak * this.stolen.length;
  }

  hears(g, x, z, radius) {
    if (g.mode === 'asleep') return false;
    const reach = sees(g.x, g.z, x, z) ? radius : radius * TUNE.noiseWall;
    return Math.hypot(g.x - x, g.z - z) <= reach;
  }

  step(dt, input) {
    if (this.state !== 'play') return;
    this.time += dt;
    this.beat += dt / SPB;
    this.cover = coverAt(this.music, this.beat);
    this.movePlayer(dt, input);
    this.steal(dt);
    for (const g of this.guards) this.guard(g, dt);
    const p = this.player;
    if (this.stolen.length && p.z > 15.75 && Math.abs(p.x - 5.5) < 0.5) {
      this.state = 'escaped';
      this.emit('escaped');
    }
  }

  blocked(x, z) {
    const r = TUNE.radius;
    const gate = this.stolen.length > 0;
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const cx = Math.floor(x + ox);
      const cz = Math.floor(z + oz);
      if (gate && cx === 5 && cz === 16) continue;
      if (solid(cx, cz)) return true;
    }
    return false;
  }

  movePlayer(dt, input) {
    const p = this.player;
    const mag = Math.min(1, Math.hypot(input.x, input.y));
    p.noise = Math.max(0, p.noise - dt * 2.4);
    p.leak = Math.max(0, p.leak - dt * 2.4);
    p.moving = mag > 0.25;
    if (!p.moving) {
      this.quietMove = 0;
      this.stepClock = TUNE.stepEvery * 0.6;
      return;
    }
    const v = TUNE.speed * Math.min(1, 0.55 + mag * 0.5);
    const dx = (input.x / mag) * v * dt * Math.min(1, mag);
    const dz = (input.y / mag) * v * dt * Math.min(1, mag);
    const nudge = v * dt * 0.7;
    if (!this.blocked(p.x + dx, p.z)) p.x += dx;
    else if (Math.abs(input.x) > Math.abs(input.y) * 1.6) this.slide('z', nudge, Math.sign(dx));
    if (!this.blocked(p.x, p.z + dz)) p.z += dz;
    else if (Math.abs(input.y) > Math.abs(input.x) * 1.6) this.slide('x', nudge, Math.sign(dz));
    p.angle = turn(p.angle, Math.atan2(input.x, input.y), dt * 14);
    p.walk += v * dt;
    this.stepClock += dt;
    const loud = this.cover.loud;
    if (loud) this.quietMove = 0;
    else this.quietMove += dt;
    if (loud && this.stepClock >= TUNE.stepEvery) {
      this.stepClock = 0;
      const leak = this.leakRadius();
      this.emit('step', { masked: true, leak });
      if (leak > 0) {
        p.leak = 1;
        this.noise(p.x, p.z, leak, true);
      }
    }
    if (!loud && this.quietMove > TUNE.grace && this.stepClock >= TUNE.stepEvery) {
      this.stepClock = 0;
      p.noise = 1;
      p.noiseSize = this.noiseRadius();
      this.emit('step', { masked: false, leak: 0 });
      this.noise(p.x, p.z, p.noiseSize, false);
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

  noise(x, z, radius, leak) {
    let near = null;
    for (const g of this.guards) {
      if (!this.hears(g, x, z, radius)) continue;
      const d = Math.hypot(g.x - x, g.z - z);
      g.ear = Math.min(1.2, g.ear + TUNE.earStep);
      if (g.ear >= 1) {
        this.sendTo(g, x, z, 'search');
        if (!near || d < near.d) near = { d, id: g.id };
      } else {
        g.wait = Math.max(g.wait, 0.7);
        g.lookAt = Math.atan2(x - g.x, z - g.z);
        this.emit('perk', { guard: g.id });
      }
    }
    if (!near) return;
    if (this.time - this.lastStrike < 1) return;
    this.lastStrike = this.time;
    this.lastLeak = leak;
    this.heardCount += 1;
    this.emit('heard', { guard: near.id, count: this.heardCount, leak });
    if (this.heardCount >= STRIKES) {
      this.state = 'caught';
      this.alarmed = true;
      this.caughtBy = near.id;
      this.emit('caught', { guard: near.id });
    }
  }

  sendTo(g, x, z, mode) {
    const [tx, tz] = openCellNear(x, z);
    g.mode = mode;
    g.goal = { x, z };
    g.path = findPath(Math.floor(g.x), Math.floor(g.z), tx, tz).slice(1);
    g.wait = 0.45;
    g.look = 0;
    g.lookAt = Math.atan2(x - g.x, z - g.z);
  }

  steal(dt) {
    const p = this.player;
    let near = null;
    for (const s of LOOT) {
      if (this.stolen.includes(s)) continue;
      const m = SPOTS[s];
      if (Math.hypot(m.x - p.x, m.z - p.z) < TUNE.stealRange) near = s;
    }
    if (near !== this.pull.item) {
      if (near) {
        this.pull = { item: near, t: 0 };
        this.emit('pull', { item: near });
      } else {
        this.pull.t -= dt * 2;
        if (this.pull.t <= 0) this.pull = { item: null, t: 0 };
        return;
      }
    }
    if (!near) return;
    this.pull.t += dt;
    if (this.pull.t < TUNE.stealTime) return;
    this.pull = { item: null, t: 0 };
    this.stolen.push(near);
    this.quietMove = -0.35;
    this.emit('stolen', { item: near, count: this.stolen.length });
    const m = SPOTS[near];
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
    if (best) {
      this.sendTo(best.g, m.fx, m.fz, 'check');
      best.g.wait = 1.5;
    }
  }

  guard(g, dt) {
    const p = this.player;
    g.ear = Math.max(0, g.ear - dt * TUNE.earDecay);
    if (g.mode === 'asleep') return;
    const dx = p.x - g.x;
    const dz = p.z - g.z;
    const d = Math.hypot(dx, dz);
    const range = this.viewRange();
    const off = Math.abs(wrap(Math.atan2(dx, dz) - g.angle));
    const visible = d < range && off < TUNE.viewHalf && sees(g.x, g.z, p.x, p.z);
    g.visible = visible;
    if (visible) {
      const before = g.eye;
      g.eye += dt / (0.3 + 0.62 * (d / range));
      if (before < 0.3 && g.eye >= 0.3) this.emit('glimpse', { guard: g.id });
      this.spottedPeak = Math.max(this.spottedPeak, g.eye);
      if (g.eye > 0.3) {
        g.angle = turn(g.angle, Math.atan2(dx, dz), dt * 2.2);
        g.wait = Math.max(g.wait, 0.3);
        g.seen = { x: p.x, z: p.z };
      }
    } else {
      g.eye = Math.max(0, g.eye - dt * 0.75);
      if (g.seen && g.eye < 0.85) {
        this.sendTo(g, g.seen.x, g.seen.z, 'search');
        g.seen = null;
      }
    }
    if (g.eye >= 1 || d < 0.52) {
      this.state = 'caught';
      this.caughtBy = g.id;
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
      if (g.mode === 'search' || g.mode === 'check') {
        g.look += dt;
        const [a, b] = [Math.floor((g.look - dt) / 0.7), Math.floor(g.look / 0.7)];
        if (a !== b || g.look === dt) g.sweep = g.angle + (b % 2 ? 1.5 : -1.1);
        if (g.sweep !== undefined) g.angle = turn(g.angle, g.sweep, dt * 2.6);
        if (g.look > 2.6) {
          g.mode = 'patrol';
          g.sweep = undefined;
          let best = 0;
          g.route.forEach(([x, z], i) => {
            const [bx, bz] = g.route[best];
            if (Math.hypot(x + 0.5 - g.x, z + 0.5 - g.z) < Math.hypot(bx + 0.5 - g.x, bz + 0.5 - g.z)) best = i;
          });
          g.leg = best;
          const [x, z] = g.route[best];
          g.path = findPath(Math.floor(g.x), Math.floor(g.z), x, z).slice(1);
          if (!g.path.length) g.leg = (g.leg + 1) % g.route.length;
          this.emit('calm', { guard: g.id });
        }
        return;
      }
      g.leg = (g.leg + 1) % g.route.length;
      const [x, z] = g.route[g.leg];
      g.path = findPath(Math.floor(g.x), Math.floor(g.z), x, z).slice(1);
      return;
    }
    const [tx, tz] = g.path[0];
    const ex = tx - g.x;
    const ez = tz - g.z;
    const e = Math.hypot(ex, ez);
    const want = Math.atan2(ex, ez);
    if (e > 0.02) g.angle = turn(g.angle, want, dt * 4.6);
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
}

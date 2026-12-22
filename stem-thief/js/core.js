import { STAGES, TREASURE } from './stages.js';

export const BPM = 134;
export const SPB = 60 / BPM;
export const CYCLE = 8;
export const STRIKES = 3;
export const TUNE = {
  speed: 3.05,
  radius: 0.27,
  noiseRadius: 6.6,
  noiseWall: 0.8,
  earStep: 0.7,
  earDecay: 0.32,
  stepEvery: 0.26,
  grace: 0.26,
  liftTime: SPB * 2,
  liftWeight: SPB * 0.5,
  reach: 1.45,
  windTime: SPB * 1.5,
  windReach: 1.3,
  hornBeats: 24,
  shutBeats: 3,
  cut: 0.25,
  minWindow: 0.5,
  rushStart: 1.16,
  rushStep: 0.03,
  rushMax: 1.4,
  viewRange: 4.3,
  viewLured: 1.4,
  viewHalf: 0.47,
  patrol: 1.15,
  chase: 2.05,
  lured: 2.45,
};

export function trim(windows, weight) {
  return windows.map(([a, b]) => [a, Math.max(a + TUNE.minWindow, b - weight * TUNE.cut)]);
}

export const safeBeats = (windows, weight = 0) => trim(windows, weight).reduce((n, [a, b]) => n + b - a, 0);

function band(windows, beat) {
  const b = ((beat % CYCLE) + CYCLE) % CYCLE;
  for (const [a, e] of windows) if (b >= a && b < e) return { loud: true, left: e - b, span: e - a };
  let next = Infinity;
  let prev = 0;
  for (const [a, e] of windows) {
    next = Math.min(next, a > b ? a - b : a + CYCLE - b);
    if (e <= b) prev = Math.max(prev, e);
  }
  return { loud: false, left: next, span: next + b - prev };
}

export function coverAt({ windows, weight, until }, beat) {
  const w = trim(windows, weight);
  if (until <= beat) return band(w, beat);
  const after = band(w, until);
  const left = until - beat + (after.loud ? after.left : 0);
  return { loud: true, left, span: Math.max(4, left), horn: true };
}

export class Grid {
  constructor(map) {
    this.map = map;
    this.w = map[0].length;
    this.h = map.length;
  }

  solid(cx, cz) {
    if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) return true;
    return this.map[cz][cx] !== '.';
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

  ray(x, z, angle, max) {
    const dx = Math.sin(angle);
    const dz = Math.cos(angle);
    for (let d = 0.1; d < max; d += 0.08) {
      if (this.solid(Math.floor(x + dx * d), Math.floor(z + dz * d))) return d;
    }
    return max;
  }

  path(sx, sz, tx, tz) {
    const key = (x, z) => z * this.w + x;
    const from = new Map([[key(sx, sz), -1]]);
    const queue = [[sx, sz]];
    while (queue.length) {
      const [x, z] = queue.shift();
      if (x === tx && z === tz) {
        const path = [];
        let k = key(x, z);
        while (k !== -1) {
          path.push([(k % this.w) + 0.5, Math.floor(k / this.w) + 0.5]);
          k = from.get(k);
        }
        return path.reverse();
      }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (this.solid(nx, nz) || from.has(key(nx, nz))) continue;
        from.set(key(nx, nz), key(x, z));
        queue.push([nx, nz]);
      }
    }
    return [];
  }

  near(x, z) {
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

  front(cx, cz) {
    const mid = this.w / 2 > cx ? 1 : -1;
    for (const [dx, dz] of [[0, 1], [mid, 0], [-mid, 0], [0, -1]]) {
      if (!this.solid(cx + dx, cz + dz)) return { fx: cx + dx + 0.5, fz: cz + dz + 0.5 };
    }
    return { fx: cx + 0.5, fz: cz + 0.5 };
  }

  find(mark) {
    const out = [];
    this.map.forEach((row, z) => [...row].forEach((k, x) => k === mark && out.push({ x: x + 0.5, z: z + 0.5, ...this.front(x, z) })));
    return out;
  }
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const turn = (a, b, max) => {
  const d = wrap(b - a);
  return a + Math.max(-max, Math.min(max, d));
};

export class Sim {
  constructor(stage = 0) {
    this.reset(stage);
  }

  reset(stage = this.stage) {
    const def = STAGES[stage];
    this.stage = stage;
    this.def = def;
    this.grid = new Grid(def.map);
    this.time = 0;
    this.beat = 0;
    this.tempo = 1;
    this.rushBeat = -1;
    this.state = 'play';
    this.weight = 0;
    this.until = -1;
    this.from = -1;
    this.items = Object.entries(def.items).map(([mark, kind]) => ({ id: mark, kind, main: mark === 'T', taken: false, weight: TREASURE[kind].weight, ...this.grid.find(mark)[0] }));
    this.horns = this.grid.find('G').map((h, i) => ({ id: `G${i}`, state: 'ready', guard: -1, shut: 0, ...h }));
    this.pull = { id: null, t: 0, need: 1 };
    this.player = { x: 5.5, z: this.grid.h - 2.3, angle: Math.PI, moving: false, walk: 0, noise: 0 };
    this.quietMove = 0;
    this.stepClock = 0;
    this.heardCount = 0;
    this.lastStrike = -9;
    this.alarmed = false;
    this.caughtBy = -1;
    this.guards = def.guards.map((g, i) => {
      const [x, z] = g.route[g.at || 0];
      const [nx, nz] = g.route[((g.at || 0) + 1) % g.route.length];
      return {
        id: i,
        route: g.route,
        looks: g.looks,
        hold: g.hold,
        post: 0,
        leg: g.at || 0,
        x: x + 0.5,
        z: z + 0.5,
        angle: g.looks ? g.looks[0] : g.asleep ? 0 : Math.atan2(nx - x, nz - z),
        mode: g.asleep ? 'asleep' : 'patrol',
        path: [],
        wait: 0,
        ear: 0,
        eye: 0,
        goal: null,
        look: 0,
      };
    });
    this.cover = coverAt(this.track(), 0);
    this.events = [];
  }

  track() {
    return { windows: this.def.windows, weight: this.weight, until: this.until };
  }

  main() {
    return this.items.find((i) => i.main);
  }

  open() {
    return this.main().taken;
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
    this.beat += (dt * this.tempo) / SPB;
    if (this.rushBeat >= 0) {
      const bars = Math.floor((this.beat - this.rushBeat) / 4);
      this.tempo = Math.min(TUNE.rushMax, TUNE.rushStart + bars * TUNE.rushStep);
    }
    this.gramophone();
    this.cover = coverAt(this.track(), this.beat);
    this.movePlayer(dt, input);
    this.hands(dt);
    for (const g of this.guards) this.guard(g, dt);
    const p = this.player;
    if (this.open() && p.z > this.grid.h - 1.25 && Math.abs(p.x - 5.5) < 0.5) {
      this.state = 'escaped';
      this.emit('escaped');
    }
  }

  viewRange(g) {
    return g.mode === 'shut' ? TUNE.viewLured : TUNE.viewRange;
  }

  gramophone() {
    const h = this.horns.find((q) => q.state === 'on');
    if (!h) return;
    if (this.beat >= this.until) {
      h.state = 'dead';
      this.until = -1;
      for (const g of this.guards) {
        if (g.mode !== 'shut') continue;
        g.mode = 'search';
        g.path = [];
        g.look = 1.4;
      }
      this.emit('silent', { horn: h.id, by: h.guard });
      return;
    }
    if (h.shut || this.until - this.beat <= TUNE.shutBeats) return;
    const now = this.guards.find((g) => g.id === h.guard);
    if (now && now.mode === 'shut') {
      if (!now.path.length && now.wait <= 0) {
        h.shut = 1;
        this.until = this.beat + TUNE.shutBeats;
        now.wait = (TUNE.shutBeats * SPB) / this.tempo;
        now.lookAt = Math.atan2(h.x - now.x, h.z - now.z);
        this.emit('shut', { horn: h.id, guard: now.id });
      }
      return;
    }
    let best = null;
    for (const g of this.guards) {
      if (g.mode === 'asleep' || g.mode === 'search' || g.eye > 0.3) continue;
      const d = this.grid.path(Math.floor(g.x), Math.floor(g.z), Math.floor(h.fx), Math.floor(h.fz)).length;
      if (!best || d < best.d) best = { d, g };
    }
    if (!best) return;
    h.guard = best.g.id;
    this.sendTo(best.g, h.fx, h.fz, 'shut');
    best.g.wait = 0.8;
    this.emit('lured', { guard: best.g.id });
  }

  blocked(x, z) {
    const r = TUNE.radius;
    const gate = this.open();
    for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
      const cx = Math.floor(x + ox);
      const cz = Math.floor(z + oz);
      if (gate && cx === 5 && cz === this.grid.h - 1) continue;
      if (this.grid.solid(cx, cz)) return true;
    }
    return false;
  }

  movePlayer(dt, input) {
    const p = this.player;
    const mag = Math.min(1, Math.hypot(input.x, input.y));
    p.noise = Math.max(0, p.noise - dt * 2.4);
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
      this.emit('step', { masked: true });
    }
    if (!loud && this.quietMove > TUNE.grace && this.stepClock >= TUNE.stepEvery) {
      this.stepClock = 0;
      p.noise = 1;
      this.emit('step', { masked: false });
      this.noise(p.x, p.z);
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

  noise(x, z) {
    let near = null;
    for (const g of this.guards) {
      if (g.mode === 'asleep') continue;
      const d = Math.hypot(g.x - x, g.z - z);
      const reach = this.grid.sees(g.x, g.z, x, z) ? TUNE.noiseRadius : TUNE.noiseRadius * TUNE.noiseWall;
      if (d > reach) continue;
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
    this.heardCount += 1;
    this.emit('heard', { guard: near.id, count: this.heardCount });
    if (this.heardCount >= STRIKES) {
      this.state = 'caught';
      this.alarmed = true;
      this.caughtBy = near.id;
      this.emit('caught', { guard: near.id });
    }
  }

  sendTo(g, x, z, mode) {
    const [tx, tz] = this.grid.near(x, z);
    g.mode = mode;
    g.goal = { x, z };
    g.path = this.grid.path(Math.floor(g.x), Math.floor(g.z), tx, tz).slice(1);
    g.wait = 0.45;
    g.look = 0;
    g.lookAt = Math.atan2(x - g.x, z - g.z);
  }

  hands(dt) {
    const p = this.player;
    let near = null;
    const offer = (o, reach, need) => {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < reach && (!near || d < near.d)) near = { d, o, need };
    };
    for (const i of this.items) if (!i.taken) offer(i, TUNE.reach, TUNE.liftTime + i.weight * TUNE.liftWeight);
    if (!p.moving && this.until < 0) for (const h of this.horns) if (h.state === 'ready') offer(h, TUNE.windReach, TUNE.windTime);
    const id = near ? near.o.id : null;
    if (id !== this.pull.id) {
      if (near) {
        this.pull = { id, t: 0, need: near.need };
        this.emit('pull', { id });
      } else {
        this.pull.t -= dt * 2;
        if (this.pull.t <= 0) this.pull = { id: null, t: 0, need: 1 };
        return;
      }
    }
    if (!near) return;
    this.pull.t += dt;
    if (this.pull.t < this.pull.need) return;
    this.pull = { id: null, t: 0, need: 1 };
    if (near.o.state) this.play(near.o);
    else this.lift(near.o);
  }

  play(h) {
    h.state = 'on';
    this.from = this.beat;
    this.until = this.beat + TUNE.hornBeats;
    this.cover = coverAt(this.track(), this.beat);
    this.emit('horn', { horn: h.id });
  }

  lift(item) {
    item.taken = true;
    this.weight += item.weight;
    this.quietMove = -0.35;
    if (item.main && this.def.rush) {
      this.rushBeat = this.beat;
      this.tempo = TUNE.rushStart;
    }
    this.cover = coverAt(this.track(), this.beat);
    this.emit('stolen', { id: item.id, kind: item.kind, main: item.main, safe: safeBeats(this.def.windows, this.weight) });
    if (!item.main) return;
    let best = null;
    for (const g of this.guards) {
      if (g.mode === 'asleep') {
        g.mode = 'patrol';
        g.wait = 1.4;
        this.emit('wake', { guard: g.id });
        continue;
      }
      if (g.mode === 'shut') continue;
      const d = Math.hypot(g.x - item.x, g.z - item.z);
      if (!best || d < best.d) best = { d, g };
    }
    if (best && this.def.rush) {
      this.sendTo(best.g, item.fx, item.fz, 'check');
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
    const range = this.viewRange(g);
    const off = Math.abs(wrap(Math.atan2(dx, dz) - g.angle));
    const visible = d < range && off < TUNE.viewHalf && this.grid.sees(g.x, g.z, p.x, p.z);
    g.visible = visible;
    if (visible) {
      const before = g.eye;
      g.eye += dt / ((0.3 + 0.62 * (d / range)) * this.def.calm);
      if (before < 0.3 && g.eye >= 0.3) this.emit('glimpse', { guard: g.id });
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
          g.path = this.grid.path(Math.floor(g.x), Math.floor(g.z), x, z).slice(1);
          if (!g.path.length) g.leg = (g.leg + 1) % g.route.length;
          this.emit('calm', { guard: g.id });
        }
        return;
      }
      if (g.mode === 'shut') return;
      if (g.looks) {
        const [px, pz] = g.route[0];
        if (Math.floor(g.x) === px && Math.floor(g.z) === pz) {
          g.post += dt * this.tempo;
          g.angle = turn(g.angle, g.looks[Math.floor(g.post / g.hold) % g.looks.length], dt * 2.4);
          return;
        }
      }
      g.leg = (g.leg + 1) % g.route.length;
      const [x, z] = g.route[g.leg];
      g.path = this.grid.path(Math.floor(g.x), Math.floor(g.z), x, z).slice(1);
      return;
    }
    const [tx, tz] = g.path[0];
    const ex = tx - g.x;
    const ez = tz - g.z;
    const e = Math.hypot(ex, ez);
    const want = Math.atan2(ex, ez);
    if (e > 0.02) g.angle = turn(g.angle, want, dt * 4.6);
    const facing = Math.abs(wrap(want - g.angle));
    const pace = g.mode === 'patrol' ? TUNE.patrol : g.mode === 'check' ? TUNE.chase * 0.85 : g.mode === 'shut' ? TUNE.lured : TUNE.chase;
    const v = (g.mode === 'patrol' ? pace / this.def.calm : pace) * this.tempo * (facing > 0.8 ? 0.15 : 1);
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

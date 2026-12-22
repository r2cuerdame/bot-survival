export const COLS = 7;
export const ROWS = 6;
export const KINDS = ['chair', 'kettle', 'blanket', 'clock', 'umbrella'];
export const COUNTS = [11, 10, 10, 10, 10];
export const TOTAL = 51;

export const DEFAULTS = {
  half: 2.2,
  shrink: [25, 50, 75],
  fuse: 0.8,
  fuseAdd: 0.4,
  fuseMax: 2.4,
  hard: 1.5,
  speed: 2.3,
  minPush: 0.34,
  clinch: 1.5,
  maxAge: 9,
  rage: 2,
  grace: 6,
  scatter: true
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function usable(it) {
  return it && !it.locked;
}

export function lineThrough(cols, c, r) {
  const it = cols[c][r];
  if (!usable(it)) return false;
  const same = (cc, rr) => cc >= 0 && cc < COLS && usable(cols[cc][rr]) && cols[cc][rr].k === it.k;
  let h = 1;
  for (let i = c - 1; same(i, r); i--) h++;
  for (let i = c + 1; same(i, r); i++) h++;
  if (h >= 3) return true;
  let v = 1;
  for (let i = r - 1; same(c, i); i--) v++;
  for (let i = r + 1; same(c, i); i++) v++;
  return v >= 3;
}

export function clump(cols, c, r) {
  const k = cols[c][r].k;
  const seen = new Set();
  const out = [];
  const stack = [[c, r]];
  while (stack.length) {
    const [cc, rr] = stack.pop();
    const key = cc * 16 + rr;
    if (cc < 0 || cc >= COLS || rr < 0 || seen.has(key)) continue;
    seen.add(key);
    const it = cols[cc][rr];
    if (!usable(it) || it.k !== k) continue;
    out.push(it);
    stack.push([cc + 1, rr], [cc - 1, rr], [cc, rr + 1], [cc, rr - 1]);
  }
  return out;
}

export function stepItem(cols, cap, c, r, dc, dr) {
  const it = cols[c][r];
  if (!usable(it)) return null;
  if (dr) {
    const other = cols[c][r + dr];
    if (!usable(other)) return null;
    cols[c][r] = other;
    cols[c][r + dr] = it;
    return { c, r: r + dr, other, fell: null };
  }
  const nc = c + dc;
  if (nc < 0 || nc >= COLS) return null;
  const other = cols[nc][r];
  if (other) {
    if (!usable(other)) return null;
    cols[nc][r] = it;
    cols[c][r] = other;
    return { c: nc, r, other, fell: null };
  }
  if (cols[nc].length >= cap) return null;
  for (let i = r + 1; i < cols[c].length; i++) if (cols[c][i].grp) return null;
  cols[c].splice(r, 1);
  cols[nc].push(it);
  return { c: nc, r: cols[nc].length - 1, other: null, fell: cols[c].slice(r) };
}

export class Match {
  constructor(seed, options = {}) {
    this.o = { ...DEFAULTS, ...options };
    this.rand = rng(seed);
    this.t = 0;
    this.raise = 0;
    this.balls = [];
    this.groups = [];
    this.events = [];
    this.over = null;
    this.closing = false;
    this.spill = [0, 0];
    this.thrown = [{}, {}];
    this.nextBall = 1;
    this.stats = { launches: [0, 0], weight: [0, 0], clashes: 0, returns: 0 };
    this.sides = this.deal();
  }

  deal() {
    for (;;) {
      const bag = [];
      COUNTS.forEach((n, k) => { for (let i = 0; i < n; i++) bag.push(k); });
      shuffle(bag, this.rand);
      const items = bag.map((k, i) => ({ id: i + 1, k, hard: 0, grp: null, locked: false }));
      const sides = [0, 1].map((s) => {
        const mine = s === 0 ? items.slice(0, 25) : items.slice(25);
        const cols = Array.from({ length: COLS }, () => []);
        mine.forEach((it, i) => cols[i % COLS].push(it));
        return cols;
      });
      const clean = sides.every((cols) => cols.every((col, c) => col.every((_, r) => !lineThrough(cols, c, r))));
      if (clean) return sides;
    }
  }

  cap() { return ROWS - this.raise; }
  room() { return this.cap() * COLS; }
  count(s) { return this.sides[s].reduce((n, col) => n + col.length, 0); }
  total() { return this.count(0) + this.count(1) + this.balls.reduce((n, b) => n + b.items.length, 0); }
  emit(type, data) { this.events.push({ type, t: this.t, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  find(s, id) {
    const cols = this.sides[s];
    for (let c = 0; c < COLS; c++) {
      const r = cols[c].findIndex((it) => it.id === id);
      if (r >= 0) return { c, r, it: cols[c][r] };
    }
    return null;
  }

  tap(s, id) {
    if (this.over || this.closing) return false;
    const at = this.find(s, id);
    if (!at || !usable(at.it)) return false;
    return this.ignite(s, [at.it]);
  }

  move(s, id, dc, dr) {
    if (this.over || this.closing) return false;
    const at = this.find(s, id);
    if (!at) return false;
    const done = stepItem(this.sides[s], this.cap(), at.c, at.r, dc, dr);
    if (!done) return false;
    this.emit('move', { side: s, id });
    this.ignite(s, [at.it, done.other, ...(done.fell || [])].filter(Boolean));
    return true;
  }

  ignite(s, seeds) {
    if (this.closing) return false;
    const cols = this.sides[s];
    let lit = false;
    for (const seed of seeds) {
      const at = this.find(s, seed.id);
      if (!at || !usable(at.it)) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dc, dr]) => cols[at.c + dc] && cols[at.c + dc][at.r + dr])
        .find((n) => n && n.grp && n.k === at.it.k);
      if (near) {
        const g = near.grp;
        const add = clump(cols, at.c, at.r);
        add.forEach((it) => { it.grp = g; it.locked = true; g.items.push(it); });
        g.left = Math.min(g.left + this.o.fuseAdd, this.o.fuseMax - g.age);
        this.emit('grow', { side: s, n: g.items.length, ids: add.map((i) => i.id) });
        lit = true;
      } else if (lineThrough(cols, at.c, at.r)) {
        const items = clump(cols, at.c, at.r);
        const g = { side: s, items, left: this.o.fuse, age: 0 };
        items.forEach((it) => { it.grp = g; it.locked = true; });
        this.groups.push(g);
        this.emit('light', { side: s, n: items.length, ids: items.map((i) => i.id) });
        lit = true;
      }
    }
    return lit;
  }

  launch(g) {
    const s = g.side;
    const cols = this.sides[s];
    let x = 0;
    let r = 0;
    const from = [];
    const fell = [];
    g.items.forEach((it) => {
      const at = this.find(s, it.id);
      x += at.c; r += at.r;
      from.push({ id: it.id, c: at.c, r: at.r });
    });
    const n = g.items.length;
    cols.forEach((col, c) => {
      const low = col.findIndex((it) => it.grp === g);
      if (low < 0) return;
      col.slice(low).forEach((it) => { if (it.grp !== g) fell.push(it); });
      cols[c] = col.filter((it) => it.grp !== g);
    });
    g.items.forEach((it) => { it.grp = null; it.locked = false; this.thrown[s][KINDS[it.k]] = (this.thrown[s][KINDS[it.k]] || 0) + 1; });
    const sign = s === 0 ? 1 : -1;
    const y = sign * (this.o.half + ROWS - this.raise - r / n - 0.5);
    const ball = { id: this.nextBall++, items: g.items, x: x / n, y, w: [0, 0], age: 0, stall: 0, lastDir: -sign, sealed: false };
    ball.w[s] = this.force(s, n);
    this.balls.push(ball);
    this.stats.launches[s]++;
    this.stats.weight[s] += n;
    this.emit('launch', { side: s, n, w: ball.w[s], x: ball.x, y, ball: ball.id, from });
    this.ignite(s, fell);
  }

  force(s, n) {
    return this.spill[s] > 0 ? Math.round(n * this.o.rage) : n;
  }

  radius(ball) { return 0.32 + 0.3 * Math.sqrt(ball.items.length); }

  velocity(b) {
    const d = b.w[1] - b.w[0];
    const sum = b.w[0] + b.w[1];
    if (d === 0) return 0;
    return Math.sign(d) * this.o.speed * (this.o.minPush + (1 - this.o.minPush) * Math.abs(d) / sum);
  }

  step(dt) {
    if (this.over) return;
    this.t += dt;
    for (const cols of this.sides) for (const col of cols) for (const it of col) {
      if (it.hard > 0) {
        it.hard = Math.max(0, it.hard - dt);
        if (it.hard === 0 && !it.grp) it.locked = false;
      }
    }
    for (const g of [...this.groups]) {
      g.left -= dt;
      g.age += dt;
      if (g.left <= 0) {
        this.groups.splice(this.groups.indexOf(g), 1);
        this.launch(g);
      }
    }
    this.moveBalls(dt);
    if (this.over) return;
    if (this.raise < 3 && this.t >= this.o.shrink[this.raise]) this.squeeze();
    if (this.closing) {
      if (!this.balls.length && !this.groups.length) this.finish(true);
    } else this.brim(dt);
  }

  moveBalls(dt) {
    for (const b of this.balls) {
      b.age += dt;
      if (b.age > this.o.maxAge) b.sealed = true;
      let v = this.velocity(b);
      if (v === 0) {
        b.stall += dt;
        if (b.stall > this.o.clinch || b.sealed) {
          const heavier = this.count(0) > this.count(1) ? 0 : 1;
          b.w[heavier] += 0.5;
          v = this.velocity(b);
          this.emit('break', { side: heavier, ball: b.id });
        }
      }
      if (b.sealed) v = (Math.sign(v) || b.lastDir) * this.o.speed * 1.6;
      const foe = this.balls.find((o) => o !== b && !o.sealed && !b.sealed && this.velocity(o) * v < 0 && (o.y - b.y) * v > 0 && Math.abs(o.x - b.x) < 2.6);
      if (foe) b.x += Math.sign(foe.x - b.x) * Math.min(Math.abs(foe.x - b.x), 1.5 * dt);
      const dir = Math.sign(v);
      if (dir && dir !== b.lastDir) {
        this.emit('turn', { ball: b.id, dir, n: b.items.length, x: b.x, y: b.y });
        this.stats.returns++;
        b.lastDir = dir;
      }
      b.y += v * dt;
    }
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = this.balls.length - 1; j > i; j--) {
        const a = this.balls[i];
        const b = this.balls[j];
        if (a.sealed || b.sealed) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) > (this.radius(a) + this.radius(b)) * 0.82) continue;
        const wa = a.items.length;
        const wb = b.items.length;
        const opposed = this.velocity(a) * this.velocity(b) <= 0;
        a.x = (a.x * wa + b.x * wb) / (wa + wb);
        a.y = (a.y * wa + b.y * wb) / (wa + wb);
        a.w[0] += b.w[0];
        a.w[1] += b.w[1];
        a.items = a.items.concat(b.items);
        a.age = Math.min(a.age, b.age) + 0.6;
        a.stall = 0;
        this.balls.splice(j, 1);
        if (opposed) this.stats.clashes++;
        this.emit(opposed ? 'clash' : 'join', { ball: a.id, gone: b.id, n: wa + wb, w: [...a.w], x: a.x, y: a.y });
      }
    }
    const landed = this.balls.filter((b) => Math.abs(b.y) >= this.o.half && Math.sign(b.y) === b.lastDir && this.velocity(b) * b.y >= 0);
    if (!landed.length) return;
    this.balls = this.balls.filter((b) => !landed.includes(b));
    landed.forEach((b) => this.land(b));
  }

  land(b) {
    const s = b.y > 0 ? 0 : 1;
    const cols = this.sides[s];
    const cap = this.cap();
    const items = shuffle([...b.items], this.rand);
    const placed = [];
    let order = [];
    for (const it of items) {
      it.hard = this.o.hard;
      it.locked = true;
      it.grp = null;
      if (!order.length) {
        order = Array.from({ length: COLS }, (_, c) => c);
        if (this.o.scatter) shuffle(order, this.rand);
        order.sort((p, q) => (this.o.scatter ? 0.5 : 1) * (Math.abs(p - b.x) - Math.abs(q - b.x)) + (cols[p].length - cols[q].length) * 0.5);
      }
      let at = order.findIndex((c) => cols[c].length < cap);
      if (at < 0) {
        order = Array.from({ length: COLS }, (_, c) => c).filter((c) => cols[c].length < cap);
        at = order.length ? 0 : -1;
      }
      let c;
      if (at >= 0) c = order.splice(at, 1)[0];
      else c = cols.reduce((low, col, i) => (col.length < cols[low].length ? i : low), 0);
      cols[c].push(it);
      placed.push({ id: it.id, c });
    }
    this.emit('land', { side: s, n: items.length, x: b.x, y: b.y, ball: b.id, placed, full: this.count(s) / this.room() });
  }

  squeeze() {
    this.raise++;
    const cap = this.cap();
    for (const s of [0, 1]) {
      const cols = this.sides[s];
      for (let c = 0; c < COLS; c++) {
        while (cols[c].length > cap) {
          const near = Array.from({ length: COLS }, (_, i) => i).filter((i) => cols[i].length < cap).sort((p, q) => Math.abs(p - c) - Math.abs(q - c))[0];
          if (near === undefined) break;
          cols[near].push(cols[c].pop());
        }
      }
    }
    this.emit('squeeze', { raise: this.raise });
    if (this.raise === 3) this.closing = true;
  }

  brim(dt) {
    const room = this.room();
    for (const s of [0, 1]) {
      if (this.count(s) <= room) {
        if (this.spill[s] > 0) this.emit('relief', { side: s });
        this.spill[s] = 0;
        continue;
      }
      if (this.spill[s] === 0) this.emit('brim', { side: s });
      this.spill[s] += dt;
    }
    if (Math.max(...this.spill) >= this.o.grace) this.finish(false);
  }

  finish(last) {
    if (this.over) return;
    const n = [this.count(0), this.count(1)];
    const loser = last || (this.spill[0] >= this.o.grace && this.spill[1] >= this.o.grace)
      ? (n[0] > n[1] ? 0 : 1)
      : (this.spill[0] >= this.o.grace ? 0 : 1);
    this.over = { loser, winner: 1 - loser, t: this.t, n, last };
    this.emit('over', this.over);
  }
}

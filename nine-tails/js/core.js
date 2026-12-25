export const D = 7, STEP = 1 / 120, U = 0.33, V0 = -0.46, V1 = 0.5, WAVES = 8;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;

export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const KIND = {
  lantern: { hp: 1, r: 1.35 },
  kite: { hp: 1, r: 1.6 },
  mask: { hp: 3, r: 2 },
  imp: { hp: 1, r: 1.35 },
};

const arrive = (x, y, z, t, long = 1.1) => {
  const k = ease(t / long);
  return [x * (0.4 + 0.6 * k), y + (1 - k) * 9, z + (1 - k) * 50];
};

const PATTERNS = {
  snake(g) {
    const s = g.side();
    for (let i = 0; i < 9; i++) g.queue(i * 0.36, 'lantern', (t) => [s * (11 - t * 5), 2.4 + Math.sin(t * 1.9) * 3.8, 38 - 15 * ease(t / 2)], 5.2);
    return 5.8;
  },
  ring(g) {
    const s = g.side();
    for (let i = 0; i < 9; i++) g.queue(0, 'lantern', (t) => {
      const a = i / 9 * TAU + s * t * 0.75, r = 6.4 - 3 * ease((t - 1.2) / 3);
      const [x, y, z] = arrive(Math.cos(a) * r, 1.6 + Math.sin(a) * r, 25, t);
      return [x, y, z];
    }, 6.4);
    g.queue(0.8, 'kite', (t) => arrive(Math.sin(t * 1.2) * 1.4, 1.6, 24, t), 5.4, { fire: [1.5, 2.9, 4.3] });
    return 6;
  },
  flock(g) {
    const s = g.side();
    for (let i = 0; i < 6; i++) g.queue(i * 0.44, 'kite', (t) => [s * (-11 + t * 4.3 + Math.sin(t * 2 + i) * 0.6), 4.6 - i * 1.15 + Math.sin(t * 2.4 + i) * 0.7, 34 - 13 * ease(t / 2)], 6, { fire: [1.2 + i * 0.1, 2.6 + i * 0.1] });
    return 6;
  },
  masks(g) {
    for (let i = 0; i < 3; i++) g.queue(i * 0.35, 'mask', (t) => arrive((i - 1) * 6 + Math.sin(t * 0.9 + i * 2) * 1.2, 1.4 + (i === 1 ? 2.8 : -0.6) + Math.sin(t * 1.4 + i) * 0.7, 25, t), 8.5, { fire: [1.8 + i * 0.5, 4 + i * 0.5, 6.2 + i * 0.5], fan: 3 });
    return 7.4;
  },
  cross(g) {
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1;
      g.queue((i >> 1) * 0.42, i > 9 ? 'kite' : 'lantern', (t) => [s * (10.5 - t * 4.6), s * (4.8 - t * 2.1) + 1.4, 36 - 14 * ease(t / 2)], 5.4, i > 9 ? { fire: [1.6, 2.8] } : {});
    }
    return 5.4;
  },
  guard(g) {
    const s = g.side();
    const c = (t) => arrive(s * Math.sin(t * 0.7) * 3.6, 1.8 + Math.sin(t * 1.1) * 1.2, 25, t);
    g.queue(0, 'mask', c, 9, { fire: [1.7, 3.3, 4.9, 6.5], fan: 5 });
    for (let i = 0; i < 6; i++) g.queue(0, 'lantern', (t) => { const [x, y, z] = c(t), a = i / 6 * TAU + s * t * 1.5; return [x + Math.cos(a) * 3.5, y + Math.sin(a) * 3.5, z - Math.sin(a) * 1.5]; }, 9);
    return 7.6;
  },
  imps(g) {
    for (let i = 0; i < 6; i++) {
      const x = (i % 3 - 1) * 5 + g.rand() * 1.4, y = 4.2 - (i > 2 ? 4.4 : 0) + g.rand();
      g.queue(i * 0.42, 'imp', (t) => arrive(x, y, 26, t, 0.9), 9, { rush: 2.1 });
    }
    return 6.6;
  },
  pillar(g) {
    const s = g.side();
    for (let i = 0; i < 8; i++) g.queue(0, i % 4 === 3 ? 'kite' : 'lantern', (t) => arrive(s * (i % 2 ? 1 : -1) * (3.2 + Math.sin(t * 0.9) * 2.4), 6.2 - i * 1.25, 22 + i, t), 6.2, i % 4 === 3 ? { fire: [1.6, 3, 4.4] } : {});
    g.queue(1, 'imp', (t) => arrive(0, 1.6, 27, t, 0.9), 8, { rush: 2.4 });
    return 6.2;
  },
};
export const GIFTS = {
  spread: ['번짐', '터진 적이 옆까지 태운다'],
  eye: ['큰눈', '겨누는 고리가 커진다'],
  flip: ['재주', '재주넘기가 두 배 자주'],
  tough: ['질김', '맞아도 꼬리 하나만 진다'],
  swift: ['번개', '여우불이 두 배 빠르다'],
  moon: ['달빛', '꼬리가 두 배 빨리 돋는다'],
  greed: ['욕심', '아홉은 세 배, 맞으면 하나 더 진다'],
  heal: ['새살', '꼬리 +3'],
};
const EASY = ['snake', 'ring', 'flock', 'pillar'], ALL = Object.keys(PATTERNS);

export class Game {
  constructor(seed = 1, night = 1) {
    this.rand = rng(seed);
    this.seed = seed;
    this.u = 0; this.v = -0.12;
    this.x = 0; this.y = -1.4; this.vx = 0; this.vy = 0;
    this.tails = 9; this.mend = 0; this.score = 0; this.chain = 0; this.top = 0;
    this.kills = 0; this.volleys = 0; this.nines = 0; this.hits = 0; this.grazes = 0;
    this.held = false; this.locks = []; this.lockWait = 0;
    this.safe = 0; this.roll = 0; this.rollWait = 0; this.time = 0;
    this.enemies = []; this.shots = []; this.fires = []; this.spawns = []; this.gates = [];
    this.gifts = []; this.events = []; this.id = 0; this.state = 'play'; this.boss = null; this.slow = 0;
    this.begin(night);
  }

  begin(night) {
    this.night = night;
    this.wave = 0; this.next = night === 1 ? 0.7 : 1.6; this.last = ''; this.state = 'play'; this.boss = null;
    this.pace = Math.min(2.6, 1.08 + (night - 1) * 0.32);
    this.emit('night', { n: night });
  }

  emit(type, more = {}) { this.events.push({ type, ...more }); }
  side() { return this.rand() < 0.5 ? -1 : 1; }
  has(k) { return this.gifts.includes(k); }
  get cap() { return Math.max(3, this.tails); }
  get mult() { return Math.min(5, 1 + this.chain * 0.25); }

  queue(wait, kind, path, life, more = {}) {
    this.spawns.push({ at: this.time + wait, kind, path, life, more });
  }

  aim(u, v) { this.u = clamp(u, -U, U); this.v = clamp(v, V0, V1); }

  press() { this.held = true; }

  release() {
    if (!this.held) return;
    this.held = false;
    if (this.state !== 'play') return;
    if (this.rollWait <= 0) { this.roll = 0.42; this.safe = Math.max(this.safe, 0.34); this.rollWait = this.has('flip') ? 0.5 : 1; this.emit('roll'); }
    const n = this.locks.length;
    if (!n) return;
    const full = n >= this.cap, nine = n >= 9;
    this.volleys++;
    if (n >= 6) { this.chain += nine ? 2 : 1; this.top = Math.max(this.top, this.chain); }
    const volley = { n, left: n, nine, kills: 0 };
    this.locks.forEach((l, i) => this.fires.push({ id: ++this.id, l, volley, k: i, wait: i * (this.has('swift') ? 0.026 : 0.042), t: 0, long: (0.36 + l.e.z * 0.006) * (this.has('swift') ? 0.5 : 1), x: this.x, y: this.y, z: 0, swing: (i - (n - 1) / 2) }));
    this.locks = [];
    if (full && this.tails < 9 && ++this.mend >= (this.has('moon') ? 2 : 4)) { this.mend = 0; this.tails++; this.emit('tail', { n: this.tails }); }
    this.emit('volley', { n, nine, full });
    if (nine) {
      this.nines++;
      const gone = this.shots.length;
      for (const s of this.shots) this.emit('gem', { x: s.x, y: s.y, z: s.z });
      this.shots = [];
      this.score += Math.round(gone * 150 * this.mult);
      this.emit('burst', { gone });
    }
  }

  shoot(e, dx = 0, dy = 0, slow = 1) {
    if (e.z < 9) return;
    const long = clamp(e.z / 15, 1.1, 2.3) * slow / (0.68 + this.pace * 0.32);
    this.shots.push({ id: ++this.id, x: e.x, y: e.y, z: e.z, tx: clamp(this.x + dx, -2.5, 2.5), ty: clamp(this.y + dy, -4, 3), vx: 0, vy: 0, vz: 0, long, t: 0, sx: e.x, sy: e.y, sz: e.z, near: false });
    this.emit('shot', { x: e.x, y: e.y, z: e.z });
  }

  hurt() {
    if (this.safe > 0 || this.state !== 'play') return false;
    this.hits++;
    this.tails -= (this.has('tough') ? 1 : 2) + (this.has('greed') ? 1 : 0) + (this.night > 3 ? 1 : 0); this.mend = 0; this.chain = 0; this.safe = 1.5;
    for (const l of this.locks) l.e.locks--;
    this.locks = [];
    this.slow = 0.22;
    this.emit('hurt', { tails: Math.max(0, this.tails) });
    if (this.tails <= 0) { this.tails = 0; this.state = 'over'; this.held = false; this.emit('over'); }
    return true;
  }

  lockable() {
    const list = [...this.enemies];
    if (this.boss && this.boss.hp > 0) list.push(...this.boss.parts);
    return list;
  }

  seek(dt) {
    this.lockWait -= dt;
    if (!this.held || this.lockWait > 0 || this.locks.length >= this.cap) return;
    let best = null, near = 9;
    for (const e of this.lockable()) {
      if (e.z < 2 || e.z > 46 || e.locks >= e.hp) continue;
      const w = e.z + D, d = Math.hypot(e.x / w - this.u, e.y / w - this.v);
      if (d < (this.has('eye') ? 0.105 : 0.05) + e.r / w && d < near) { near = d; best = e; }
    }
    if (!best) return;
    best.locks++;
    this.locks.push({ e: best, nth: this.locks.length });
    this.lockWait = 0.055;
    this.emit('lock', { n: this.locks.length, full: this.locks.length >= this.cap, e: best });
  }

  prize(volley) { return volley.nine ? (this.has('greed') ? 3 : 2) : 1; }

  burn(from, volley) {
    let best = null, near = 5.5;
    for (const e of this.enemies) { const d = Math.hypot(e.x - from.x, e.y - from.y, (e.z - from.z) * 0.6); if (!e.dead && e !== from && d < near) { near = d; best = e; } }
    if (!best) return;
    best.hp--; best.flash = 1;
    if (best.hp <= 0) { best.dead = true; this.kills++; this.score += Math.round(100 * volley.n * this.mult * this.prize(volley)); }
    this.emit('burn', { x: best.x, y: best.y, z: best.z, kind: best.kind, fx: from.x, fy: from.y, fz: from.z, dead: best.dead });
  }

  land(f) {
    const { e } = f.l, { volley } = f;
    volley.left--;
    e.locks = Math.max(0, e.locks - 1);
    let dead = false;
    if (e.part) {
      const b = this.boss;
      if (b && b.hp > 0) {
        b.hp -= volley.nine ? 1.6 : volley.n >= 5 ? 1 : 0.15;
        e.flash = 1;
        this.score += Math.round(40 * volley.n * this.mult * this.prize(volley));
        if (b.hp <= 0) this.fell();
      }
    } else if (!e.dead) {
      e.hp--; e.flash = 1;
      if (e.hp <= 0) {
        dead = e.dead = true;
        this.kills++; volley.kills++;
        this.score += Math.round(100 * volley.n * this.mult * this.prize(volley));
        if (this.has('spread')) this.burn(e, volley);
      }
    }
    this.emit('hit', { x: e.x, y: e.y, z: e.z, kind: e.kind, dead, k: f.k, n: volley.n, last: volley.left === 0, nine: volley.nine });
    if (volley.left === 0 && volley.n >= 5) this.slow = volley.nine ? 0.34 : 0.07;
  }

  fell() {
    this.boss.end = 0;
    this.shots = [];
    this.score += Math.round(10000 * this.night * (this.tails / 9));
    this.slow = 0.9;
    this.emit('fell');
  }

  summon() {
    const far = { x: 0, y: 6, z: 80 };
    const hp = 125 + this.night * 35;
    this.boss = { hp, max: hp, t: 0, mode: 'enter', trail: Array.from({ length: 200 }, () => ({ ...far })), parts: [], fire: 2.4, beat: 0, end: -1 };
    for (let i = 0; i < 13; i++) this.boss.parts.push({ id: ++this.id, part: true, i, kind: i ? 'body' : 'head', hp: i ? 1 : 3, locks: 0, r: i ? 2.15 - i * 0.075 : 2.9, x: 0, y: 6, z: 80, flash: 0 });
    this.emit('boss');
  }

  moveBoss(dt) {
    const b = this.boss;
    b.t += dt;
    const h = { ...b.trail[0] };
    if (b.end >= 0) {
      b.end += dt;
      h.y -= dt * (3 + b.end * 9); h.x += Math.sin(b.end * 9) * dt * 6; h.z += dt * 4;
      if (b.end > 2.6 && this.state === 'play') { this.state = 'clear'; this.held = false; this.emit('clear'); }
    } else if (b.mode === 'enter' || b.mode === 'weave') {
      const a = b.t * 0.95, w = [Math.sin(a) * 6.6, 2.4 + Math.sin(a * 1.9 + 0.6) * 4.2, 22.5 + Math.cos(a * 1.3) * 4];
      const k = b.mode === 'enter' ? ease(b.t / 2.2) : 1;
      const f = b.mode === 'enter' ? k * k : 1;
      h.x = w[0] * f; h.y = 6 + (w[1] - 6) * f; h.z = 80 + (w[2] - 80) * k;
      if (b.mode === 'enter' && b.t > 2.2) b.mode = 'weave';
      b.fire -= dt * this.pace * (1 + (b.rushes || 0) * 0.22);
      if (b.fire <= 0) {
        const kind = b.beat++ % 3, e = b.parts[0];
        if (kind === 0) for (let i = 0; i < 8; i++) this.shoot(e, Math.cos(i / 8 * TAU) * 1.5, Math.sin(i / 8 * TAU) * 1.5);
        if (kind === 0 && this.night > 1) this.shoot(e, 0, 0, 1.25);
        if (kind === 1) for (let i = 0; i < 3; i++) this.shoot(b.parts[i * 4], (i - 1) * 0.35, 0, 1 + i * 0.13);
        if (kind === 2) for (let i = 0; i < 7; i++) this.shoot(e, (i - 3) * 0.8, 0);
        b.fire = 1.6;
      }
      if (b.mode === 'weave' && b.t > (b.rushes ? 8.5 : 10)) { b.mode = 'warn'; b.w = 0; b.sx = h.x; b.sy = h.y; b.sz = h.z; this.emit('warn'); }
    } else if (b.mode === 'warn') {
      b.w += dt;
      if (b.w < 0.75) { b.tx = this.x; b.ty = this.y; }
      h.z = b.sz + b.w * 6; h.x = b.sx + (b.tx - b.sx) * ease(b.w / 1.2); h.y = b.sy + (b.ty + 1 - b.sy) * ease(b.w / 1.2);
      if (b.w > 1.2) { b.mode = 'rush'; b.w = 0; b.fx = h.x; b.fy = h.y; b.fz = h.z; this.emit('rush'); }
    } else if (b.mode === 'rush') {
      b.w += dt;
      const k = b.w / 0.95;
      h.x = b.fx + (b.tx - b.fx) * Math.min(1, k); h.y = b.fy + (b.ty - b.fy) * Math.min(1, k) + Math.sin(Math.min(1, k) * Math.PI) * 1.5; h.z = b.fz * (1 - k);
      if (h.z < -12) h.z = -12;
      if (b.w > 2.5) { b.mode = 'enter'; b.t = 0; b.fire = 2.2; b.rushes = (b.rushes || 0) + 1; for (const p of b.trail) { p.x = 0; p.y = 6; p.z = 80; } h.x = 0; h.y = 6; h.z = 80; }
    }
    b.trail.unshift(h); b.trail.pop();
    for (const p of b.parts) {
      const q = b.trail[Math.min(199, p.i * 16)], was = p.z;
      p.x = q.x; p.y = q.y; p.z = q.z;
      p.flash = Math.max(0, p.flash - dt * 6);
      if (was > 0.6 && p.z <= 0.6 && was < 20 && Math.hypot(p.x - this.x, p.y - this.y) < p.r * 0.56) this.hurt();
    }
  }

  offer() {
    const left = Object.keys(GIFTS).filter((k) => k !== 'heal' && !this.has(k)), pair = ++this.id;
    for (const s of [-1, 1]) {
      const gift = left.length ? left.splice((this.rand() * left.length) | 0, 1)[0] : 'heal';
      this.gates.push({ id: ++this.id, pair, gift, x: s * 1.32, y: -1.7, z: 100 });
    }
    this.emit('offer');
  }

  accept(gift) {
    if (gift === 'heal') this.tails = Math.min(9, this.tails + 3); else this.gifts.push(gift);
    this.score += Math.round(1000 * this.mult);
    this.emit('gift', { gift });
  }

  direct() {
    if (this.boss || this.time < this.nextAt) return;
    if (this.enemies.length > 6 && this.wave) { this.nextAt = this.time + 0.4; return; }
    if (this.wave >= WAVES) {
      if (this.enemies.length || this.spawns.length) return;
      this.summon();
      return;
    }
    const pool = (this.night === 1 && this.wave < 3 ? EASY : ALL).filter((k) => k !== this.last && k !== this.last2);
    const name = this.night === 1 && this.wave === 0 ? 'snake' : pool[(this.rand() * pool.length) | 0];
    this.last2 = this.last; this.last = name;
    const long = PATTERNS[name](this);
    if (this.wave % 3 === 2) this.offer();
    this.wave++;
    this.nextAt = this.time + long / this.pace;
    this.emit('wave', { n: this.wave, name });
  }

  step(real) {
    this.slow = Math.max(0, this.slow - real);
    const dt = this.slow > 0 ? real * 0.28 : real;
    this.time += dt;
    this.nextAt ??= this.next;
    const k = 1 - Math.exp(-real * 22), ox = this.x, oy = this.y;
    this.x += (this.u * D * 0.92 - this.x) * k;
    this.y += (Math.max(-3.7, this.v * D * 0.78 - 1.5) - this.y) * k;
    this.vx = (this.x - ox) / real; this.vy = (this.y - oy) / real;
    this.safe = Math.max(0, this.safe - dt); this.roll = Math.max(0, this.roll - real); this.rollWait -= dt;
    if (this.state === 'play') {
      this.direct();
      for (const s of this.spawns) if (s.at <= this.time) {
        const [x, y, z] = s.path(0);
        this.enemies.push({ id: ++this.id, kind: s.kind, ...KIND[s.kind], full: KIND[s.kind].hp, x, y, z, t: 0, path: s.path, life: s.life, locks: 0, flash: 0, fire: [...(s.more.fire || [])], fan: s.more.fan || 1, rush: s.more.rush });
        s.done = true;
      }
      this.spawns = this.spawns.filter((s) => !s.done);
      this.seek(real);
    }
    for (const e of this.enemies) {
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt * 6);
      if (e.rush && e.t > e.rush) {
        const c = e.t - e.rush;
        if (c < 0.6) { if (!e.told) { e.told = true; this.emit('told', { e }); } e.gx = this.x; e.gy = this.y; e.hx ??= e.x; e.hy ??= e.y; e.hz ??= e.z; e.x = e.hx + Math.sin(c * 60) * 0.12; } else {
          const q = (c - 0.6) / 1.05;
          e.x = e.hx + (e.gx - e.hx) * q; e.y = e.hy + (e.gy - e.hy) * q; e.z = e.hz * (1 - q);
          if (!e.past && e.z <= 0) { e.past = true; if (Math.hypot(e.x - this.x, e.y - this.y) < 0.85) this.hurt(); }
          if (e.z < -5) e.dead = true;
        }
      } else {
        const [x, y, z] = e.path(e.t);
        const out = Math.max(0, e.t - e.life);
        e.x = x; e.y = y + out * out * 14; e.z = z + out * 10;
        if (out > 1.1) e.dead = true;
        if (e.fire.length && e.t * this.pace >= e.fire[0]) {
          e.fire.shift();
          const fan = e.fan + Math.min(3, this.night - 1);
          for (let i = 0; i < fan; i++) this.shoot(e, (i - (fan - 1) / 2) * 1.05, 0);
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.locks = this.locks.filter((l) => l.e.part ? this.boss?.hp > 0 : !l.e.dead);
    for (const s of this.shots) {
      s.t += dt;
      const q = s.t / s.long, was = s.z;
      s.x = s.sx + (s.tx - s.sx) * q; s.y = s.sy + (s.ty - s.sy) * q; s.z = s.sz * (1 - q);
      if (was > 0 && s.z <= 0) {
        const d = Math.hypot(s.x - this.x, s.y - this.y);
        if (d < 0.46) { if (this.hurt()) s.gone = true; } else if (d < 1.15 && this.state === 'play') {
          this.grazes++;
          this.score += Math.round(50 * (1 + this.locks.length) * this.mult);
          this.emit('graze', { x: s.x, y: s.y, n: this.locks.length });
        }
      }
      if (s.z < -5) s.gone = true;
    }
    this.shots = this.shots.filter((s) => !s.gone);
    for (const o of this.gates) {
      const was = o.z;
      o.z -= dt * 21;
      if (was > 0 && o.z <= 0 && this.state === 'play') {
        const ok = !o.shut && (o.x > 0) === (this.x > 0) && Math.abs(o.x - this.x) < 1.3 && Math.abs(o.y - this.y) < 2.1;
        if (ok) { for (const q of this.gates) if (q.pair === o.pair) q.shut = true; this.accept(o.gift); }
      }
    }
    this.gates = this.gates.filter((o) => o.z > -9);
    for (const f of this.fires) {
      f.wait -= dt;
      if (f.wait > 0) { f.x = this.x; f.y = this.y; continue; }
      if (!f.on) { f.on = true; f.ox = this.x; f.oy = this.y; this.emit('launch', { k: f.k, f }); }
      f.t += dt;
      const q = Math.min(1, f.t / f.long), { e } = f.l, a = f.k * 2.4, side = 3.2 * Math.sin(q * Math.PI) * (1 - q * 0.4), w = q * q;
      f.x = f.ox + (e.x - f.ox) * w + Math.cos(a) * side; f.y = f.oy + (e.y - f.oy) * w + (Math.sin(a) * 0.7 + 0.6) * side; f.z = e.z * w;
      if (q >= 1) { f.done = true; this.land(f); }
    }
    this.fires = this.fires.filter((f) => !f.done);
    if (this.boss) this.moveBoss(dt);
  }
}

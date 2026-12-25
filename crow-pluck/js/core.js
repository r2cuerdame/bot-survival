export const RULE = {
  wire: 360, speed: 180, crowHit: 20, titHit: 14, crowNear: 24, titNear: 20,
  hearts: 3, total: 20, land: 0.55, stun: 0.45, gap: 0.55, slow: 9, fast: 6, walk: 13, third: 4, three: 14,
};

export class Game {
  constructor(seed = 1, rule = RULE) {
    this.rule = rule;
    this.s = (seed >>> 0) || 1;
    this.state = 'play';
    this.time = 0;
    this.hearts = rule.hearts;
    this.pulses = [];
    this.meets = [];
    this.birds = [];
    this.stolen = [];
    this.events = [];
    this.sent = 0;
    this.done = 0;
    this.launched = 0;
    this.doubles = 0;
    this.lost = 0;
    this.wait = 0.4;
    this.stun = 0;
    this.id = 0;
    for (const x of [186, 312]) this.birds.push({ ...this.make('tit', x), age: rule.land });
  }

  rnd() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  make(kind, x) {
    return { id: this.id++, kind, x, age: 0, sat: kind === 'tit', dir: 0, hp: kind === 'big' ? 2 : 1, stay: 0, eat: 0 };
  }

  open(x, birds) {
    for (let d = 32; d < 170; d += 4) {
      const ends = [x - d, x + d];
      if (ends[0] < 8 || ends[1] > this.rule.wire - 8) return false;
      if (ends.every((e) => birds.every((b) => Math.abs(b.x - e) > 33))) return true;
    }
    return false;
  }

  fits(x, kind) {
    if (kind !== 'tit') return this.open(x, this.birds);
    const all = [...this.birds, { x }];
    return this.crows.every((c) => this.open(c.x, all.filter((b) => b !== c)));
  }

  room(space, low, high, kind) {
    for (const far of [space, space * 0.8]) for (let n = 0; n < 40; n++) {
      const x = low + this.rnd() * (high - low);
      if (this.birds.every((b) => Math.abs(b.x - x) > far) && this.fits(x, kind)) return x;
    }
    return null;
  }

  get crows() {
    return this.birds.filter((b) => b.kind !== 'tit');
  }

  cap() {
    return this.sent < 3 ? 1 : this.sent < this.rule.three ? 2 : 3;
  }

  spawn() {
    const n = this.sent;
    if (n === 0) return this.arrive('crow', 112);
    if (this.birds.length - this.crows.length < (n >= this.rule.third ? 3 : 2)) this.addTit();
    const x = this.room(44, 66, this.rule.wire - 66, 'crow');
    if (x === null) {
      const i = this.birds.findIndex((b) => b.kind === 'tit');
      if (i >= 0) this.events.push({ name: 'leave', x: this.birds.splice(i, 1)[0].x });
      return;
    }
    const kind = n >= 7 && n % 4 === 3 ? 'big' : 'crow';
    this.arrive(kind, x);
    if (n >= 5 && kind === 'crow' && this.rnd() < 0.5) this.birds.at(-1).dir = this.rnd() < 0.5 ? -1 : 1;
  }

  addTit() {
    const x = this.room(44, 40, this.rule.wire - 40, 'tit');
    if (x === null) return;
    const b = this.make('tit', x);
    b.sat = false;
    this.birds.push(b);
    this.events.push({ name: 'tit', x });
  }

  arrive(kind, x) {
    const { slow, fast, total } = this.rule, b = this.make(kind, x);
    b.stay = this.sent === 0 ? 30 : slow + (fast - slow) * (this.sent / (total - 1)) + (kind === 'big' ? 2.5 : 0);
    this.birds.push(b);
    this.sent++;
    this.events.push({ name: 'land', x, kind });
  }

  pluck(at) {
    if (this.state !== 'play' || this.stun > 0) return false;
    const { wire, speed, crowNear, titNear } = this.rule;
    let x = Math.max(4, Math.min(wire - 4, at));
    if (this.crows.some((b) => b.sat && Math.abs(b.x - x) < crowNear)) {
      this.stun = this.rule.stun;
      this.events.push({ name: 'peck', x });
      return false;
    }
    const near = this.birds.find((b) => b.kind === 'tit' && Math.abs(b.x - x) < titNear);
    if (near) x = near.x + (x < near.x ? -1 : 1) * titNear;
    const old = this.pulses.slice();
    for (const dir of [-1, 1]) {
      for (const q of old) if (q.dir === -dir && (q.x - x) * dir > 0) this.meets.push({ t: this.time + Math.abs(q.x - x) / (2 * speed), x: (x + q.x) / 2 });
      this.pulses.push({ x, dir, age: 0 });
    }
    this.events.push({ name: 'pluck', x });
    return true;
  }

  hurt(name, b) {
    this.hearts--;
    this.lost++;
    this.birds.splice(this.birds.indexOf(b), 1);
    this.events.push({ name, x: b.x, kind: b.kind });
    if (this.hearts <= 0) { this.state = 'over'; this.events.push({ name: 'over' }); }
  }

  meet(x) {
    const { crowHit, titHit } = this.rule;
    const hit = this.birds.filter((b) => b.sat && Math.abs(b.x - x) <= (b.kind === 'tit' ? titHit : crowHit));
    this.events.push({ name: 'meet', x, hit: hit.length });
    let gone = 0;
    for (const b of hit) {
      if (this.state !== 'play') return;
      if (b.kind === 'tit') { this.hurt('oops', b); continue; }
      b.hp--;
      if (b.hp > 0) { b.stay += 1.5; this.events.push({ name: 'jolt', x: b.x }); continue; }
      gone++;
      this.launched++;
      this.done++;
      this.birds.splice(this.birds.indexOf(b), 1);
      this.events.push({ name: 'launch', x: b.x, kind: b.kind, gone });
    }
    if (gone > 1) this.doubles++;
  }

  step(dt) {
    if (this.state !== 'play') return;
    const { speed, wire, land, walk, total } = this.rule;
    this.time += dt;
    this.stun = Math.max(0, this.stun - dt);
    for (const p of this.pulses) { p.x += p.dir * speed * dt; p.age += dt; }
    this.pulses = this.pulses.filter((p) => p.x > 0 && p.x < wire);
    const now = this.meets.filter((m) => m.t <= this.time);
    this.meets = this.meets.filter((m) => m.t > this.time);
    for (const m of now) if (this.state === 'play') this.meet(m.x);
    for (const b of this.birds.slice()) {
      if (this.state !== 'play') return;
      b.age += dt;
      if (!b.sat && b.age >= land) b.sat = true;
      if (b.kind === 'tit' || !b.sat) continue;
      if (b.dir) {
        const x = b.x + b.dir * walk * dt;
        if (x < 62 || x > wire - 62 || this.birds.some((o) => o !== b && Math.abs(o.x - x) < 34 && (o.x - x) * b.dir > 0)) b.dir *= -1;
        else b.x = x;
      }
      b.eat = (b.age - land) / b.stay;
      if (b.eat >= 1) { this.done++; this.stolen.push(b.x); this.hurt('steal', b); }
    }
    if (this.state !== 'play') return;
    if (this.done >= total) { this.state = 'clear'; this.events.push({ name: 'clear' }); return; }
    if (this.sent < total && this.crows.length < this.cap() && (this.wait -= dt) <= 0) { this.spawn(); this.wait = this.rule.gap; }
  }
}

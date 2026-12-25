export const RULE = {
  wide: 360, lanes: 5, half: 19, cat: 23, fly: 0.035, reload: 0.42, time: 60, goal: 20000, hearts: 3,
  price: [0, 0, 300, 1500, 4000, 8000], slow: 24, fast: 52, rush: 0.7, near: 50, far: 84, catFrom: 4000, catRate: 0.2
};
export const MEAT = 'meat', LEEK = 'leek', CAT = 'cat';

export class Game {
  constructor(seed = 1, rule = RULE) {
    this.rule = rule;
    this.s = ((seed >>> 0) % 2147483646) + 1;
    for (let i = 0; i < 5; i++) this.random();
    this.time = rule.time;
    this.money = 0;
    this.hearts = rule.hearts;
    this.best = 0;
    this.sold = 0;
    this.wait = 0;
    this.shot = null;
    this.state = 'play';
    this.events = [];
    this.id = 0;
    const order = Array.from({ length: rule.lanes }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    this.lanes = order.map((k, i) => {
      const lane = { dir: i % 2 ? 1 : -1, speed: rule.slow + (rule.fast - rule.slow) * k / (rule.lanes - 1), items: [], gap: 0, last: null, run: 0 };
      for (let x = -40 + this.random() * 40; x < rule.wide + 40; x += this.space()) lane.items.push(this.make(lane, x));
      if (lane.dir > 0) lane.items.reverse();
      lane.gap = this.space();
      return lane;
    });
  }

  random() { return (this.s = (this.s * 48271) % 2147483647) / 2147483647; }
  space() { return this.rule.near + this.random() * (this.rule.far - this.rule.near); }

  make(lane, x) {
    const { rule } = this;
    if (this.money >= rule.catFrom && this.random() < rule.catRate && !lane.items.some((o) => o.kind === CAT)) return { id: this.id++, kind: CAT, x };
    let kind = this.random() < 0.5 ? MEAT : LEEK;
    if (kind === lane.last && lane.run >= 2) kind = kind === MEAT ? LEEK : MEAT;
    lane.run = kind === lane.last ? lane.run + 1 : 1;
    lane.last = kind;
    return { id: this.id++, kind, x };
  }

  pace() { return 1 + this.rule.rush * Math.min(1, this.money / this.rule.goal); }

  at(i, x) {
    let best = null;
    for (const o of this.lanes[i].items) {
      const d = Math.abs(o.x - x);
      if (d <= (o.kind === CAT ? this.rule.cat : this.rule.half) && (!best || d < Math.abs(best.x - x))) best = o;
    }
    return best;
  }

  peek(x, ahead = 0, slack = 0) {
    let last = null, n = 0, ok = true;
    this.lanes.forEach((lane, i) => {
      const move = lane.dir * lane.speed * this.pace() * (ahead + this.rule.fly * (i + 1));
      let hit = null, far = 99;
      for (const o of lane.items) {
        const d = Math.abs(o.x + move - x), w = o.kind === CAT ? this.rule.cat : this.rule.half;
        if (slack && Math.abs(d - w) < slack) ok = false;
        if (d <= w && d < far) { hit = o; far = d; }
      }
      if (!hit) return;
      if (hit.kind === CAT || hit.kind === last) ok = false;
      last = hit.kind;
      n += 1;
    });
    return ok ? n : 0;
  }

  spot(ahead = 0, slack = 0) {
    let best = { n: 0, x: 180 };
    for (let x = 24; x <= 336; x += 4) { const n = this.peek(x, ahead, slack); if (n > best.n) best = { n, x }; }
    return best;
  }

  fire(x) {
    if (this.state !== 'play' || this.shot || this.wait > 0) return false;
    this.shot = { x: Math.max(14, Math.min(this.rule.wide - 14, x)), t: 0, next: 0, got: [], where: [] };
    this.events.push({ name: 'fire', x: this.shot.x });
    return true;
  }

  end(name, data = {}) {
    const { shot } = this;
    this.shot = null;
    this.wait = this.rule.reload;
    this.events.push({ name, x: shot.x, got: shot.got, lane: shot.next, ...data });
  }

  hurt() {
    this.hearts -= 1;
    if (this.hearts <= 0) this.finish('over');
  }

  finish(state) {
    this.state = state;
    this.events.push({ name: state });
  }

  step(dt) {
    if (this.state !== 'play') return;
    const { rule } = this, pace = this.pace();
    this.time = Math.max(0, this.time - dt);
    this.wait = Math.max(0, this.wait - dt);
    for (const lane of this.lanes) {
      const go = lane.dir * lane.speed * pace * dt, edge = lane.dir > 0 ? -44 : rule.wide + 44;
      for (const o of lane.items) o.x += go;
      lane.items = lane.items.filter((o) => (lane.dir > 0 ? o.x < rule.wide + 44 : o.x > -44));
      lane.gap -= Math.abs(go);
      if (lane.gap <= 0) { lane.items.push(this.make(lane, edge)); lane.gap = this.space(); }
    }
    const { shot } = this;
    if (shot) {
      shot.t += dt;
      while (this.shot && shot.next < rule.lanes && shot.t >= rule.fly * (shot.next + 1)) this.pierce(shot);
      if (this.shot && shot.t >= rule.fly * (rule.lanes + 1)) this.sell(shot);
    }
    if (this.state === 'play' && this.time <= 0 && !this.shot) this.finish('over');
  }

  pierce(shot) {
    const i = shot.next, o = this.at(i, shot.x), last = shot.got[shot.got.length - 1];
    if (o) {
      this.lanes[i].items = this.lanes[i].items.filter((q) => q !== o);
      if (o.kind === CAT) { this.end('cat', { at: o.x }); return this.hurt(); }
      if (last === o.kind) { this.end('snap', { kind: o.kind, at: o.x }); return this.hurt(); }
      shot.got.push(o.kind);
      shot.where.push(i);
      this.events.push({ name: 'stab', x: shot.x, lane: i, kind: o.kind, n: shot.got.length });
    }
    shot.next += 1;
  }

  sell(shot) {
    const n = shot.got.length, won = this.rule.price[n];
    this.money += won;
    if (won) this.sold += 1;
    this.best = Math.max(this.best, n);
    this.end(won ? 'sell' : 'miss', { won, n });
    if (this.money >= this.rule.goal) this.finish('clear');
  }
}

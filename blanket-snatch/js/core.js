export const RULE = {
  need: 280, edge: 170, reach: 95, slow: 260, quick: 700, low: 0.44, high: 0.78, least: 0.03, wander: 0.1,
  nights: [
    { time: 24, cats: [{ x: 0, size: 1.15, beat: 2.8 }] },
    { time: 22, cats: [{ x: 0, size: 0.85, beat: 1.9 }] },
    { time: 26, cats: [{ x: -62, size: 1.1, beat: 2.9 }, { x: 66, size: 0.85, beat: 2.1 }] },
    { time: 24, cats: [{ x: -62, size: 0.8, beat: 1.7 }, { x: 62, size: 1.1, beat: 2.5 }] },
    { time: 30, cats: [{ x: -98, size: 0.8, beat: 1.9 }, { x: 0, size: 1.15, beat: 3 }, { x: 98, size: 0.8, beat: 2.3 }] },
  ],
};

export const swipe = (length, gap, before = 0, frame = 0) => Math.max(length / Math.min(Math.max(gap, 0.004), Math.max(frame, 1 / 60)), before * 0.5);

const smooth = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

export class Game {
  constructor(seed = 1, rule = RULE) {
    this.rule = rule;
    this.s = (seed >>> 0) || 1;
    this.state = 'play';
    this.time = 0;
    this.night = 0;
    this.events = [];
    this.tugs = 0;
    this.clean = 0;
    this.begin();
  }

  rnd() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  begin() {
    const plan = this.rule.nights[this.night];
    this.left = plan.time;
    this.pulled = 0;
    this.arm = 0;
    this.tug = null;
    this.cats = plan.cats.map((c, id) => ({ ...c, id, phase: this.rnd(), rate: 1, slid: 0, gone: 0, free: false }));
  }

  light(cat, ahead = 0) {
    return 0.5 - 0.5 * Math.cos((cat.phase + ahead * cat.rate / cat.beat) * Math.PI * 2);
  }

  hold(cat, speed) {
    const { slow, quick, low, high, least } = this.rule;
    return Math.max(least, 1 - smooth(low, high, this.light(cat)), 1 - smooth(slow, quick, speed));
  }

  grab() {
    if (this.state !== 'play') return;
    this.arm = this.rule.reach;
    this.tug = { moved: 0, dragged: 0 };
  }

  release() {
    const { tug } = this;
    this.tug = null;
    this.arm = 0;
    if (!tug || tug.moved < 20) return;
    this.tugs++;
    const share = tug.dragged / tug.moved;
    if (share < 0.15) this.clean++;
    this.events.push({ name: 'tug', share, moved: tug.moved });
  }

  pull(length, speed) {
    if (this.state !== 'play' || !this.tug || length <= 0) return 0;
    const move = Math.min(length, this.arm);
    this.arm -= move;
    this.pulled += move;
    this.tug.moved += move;
    let worst = 0;
    for (const cat of this.cats) {
      if (cat.free) continue;
      const part = move * this.hold(cat, speed);
      cat.slid += part;
      cat.gone += move - part;
      worst = Math.max(worst, part);
      if (cat.slid >= this.rule.edge) return this.end('fall', cat.id);
      if (cat.gone >= this.rule.need) { cat.free = true; this.events.push({ name: 'free', id: cat.id }); }
    }
    this.tug.dragged += worst;
    if (this.cats.every((c) => c.free)) this.next();
    return move;
  }

  end(name, id = -1) {
    this.state = 'over';
    this.why = name;
    this.tug = null;
    this.events.push({ name, id });
    return 0;
  }

  next() {
    this.night++;
    this.tug = null;
    this.arm = 0;
    if (this.night >= this.rule.nights.length) { this.state = 'clear'; this.events.push({ name: 'clear' }); return; }
    this.state = 'rest';
    this.wait = 1.5;
    this.events.push({ name: 'night', night: this.night });
  }

  step(dt) {
    if (this.state === 'rest') {
      this.wait -= dt;
      if (this.wait <= 0) { this.state = 'play'; this.begin(); this.events.push({ name: 'begin' }); }
      return;
    }
    if (this.state !== 'play') return;
    this.time += dt;
    this.left -= dt;
    for (const cat of this.cats) {
      cat.phase += dt * cat.rate / cat.beat;
      if (cat.phase >= 1) { cat.phase -= 1; cat.rate = 1 + (this.rnd() * 2 - 1) * this.rule.wander; }
    }
    if (this.left <= 0) this.end('cold');
  }
}

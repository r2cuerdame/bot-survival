export const ITEMS = [
  { id: 'coin', name: '동전', won: 500, need: 0.45 },
  { id: 'key', name: '열쇠', won: 8000, need: 0.7 },
  { id: 'watch', name: '회중시계', won: 90000, need: 1.05 },
  { id: 'wallet', name: '두툼한 지갑', won: 300000, need: 1.45 },
  { id: 'pearl', name: '진주 목걸이', won: 900000, need: 1.7 },
  { id: 'trophy', name: '금 트로피', won: 2000000, need: 1.95 },
  { id: 'goose', name: '황금 거위', won: 50000000, need: 2.5 }
];

export const RULE = {
  limit: 50,
  reach: 0.34,
  retreat: 0.17,
  seenAt: 0.12,
  firstGap: 2.4,
  gap: [[1.4, 3.4], [1.0, 3.3]],
  lift: [0.28, 0.2],
  nose: [0.56, 0.43],
  look: [0.75, 1.35],
  back: 0.22,
  feint: 0.55,
  feintRate: 0.45
};

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mix = (pair, k) => pair[0] + (pair[1] - pair[0]) * k;

export class Game {
  constructor(seed = 1, rule = RULE) {
    this.rule = rule;
    this.rnd = random(seed);
    this.time = 0;
    this.hand = 0;
    this.fill = 0;
    this.index = 0;
    this.empty = false;
    this.state = 'play';
    this.mode = 'front';
    this.span = rule.firstGap;
    this.left = this.span;
    this.feinting = false;
    this.close = 0;
    this.slips = 0;
    this.events = [];
  }

  get heavy() {
    return Math.min(1, this.index / (ITEMS.length - 1));
  }

  get item() {
    return ITEMS[this.index];
  }

  get won() {
    return ITEMS.slice(0, this.index).reduce((sum, item) => sum + item.won, 0);
  }

  enter(mode, span) {
    this.mode = mode;
    this.span = span;
    this.left += span;
    this.events.push(mode);
  }

  advance() {
    const { rule, rnd, heavy } = this;
    if (this.mode === 'front') {
      this.feinting = this.index > 0 && rnd() < rule.feintRate;
      this.enter('lift', mix(rule.lift, heavy));
    } else if (this.mode === 'lift') {
      if (this.feinting) this.enter('feint', rule.feint);
      else this.enter('nose', mix(rule.nose, heavy));
    } else if (this.mode === 'nose') {
      this.enter('look', rule.look[0] + rnd() * (rule.look[1] - rule.look[0]));
    } else if (this.mode === 'look') {
      this.enter('back', rule.back);
    } else {
      const low = mix([rule.gap[0][0], rule.gap[1][0]], heavy);
      const high = mix([rule.gap[0][1], rule.gap[1][1]], heavy);
      this.enter('front', low + rnd() * (high - low));
    }
  }

  step(dt, held) {
    if (this.state !== 'play') return;
    const { rule } = this;
    this.time += dt;
    this.left -= dt;
    while (this.left <= 0) this.advance();
    this.hand = Math.max(0, Math.min(1, this.hand + (held ? dt / rule.reach : -dt / rule.retreat)));
    if (this.hand === 0) {
      if (this.fill > 0) {
        this.slips += 1;
        this.events.push('slip');
      }
      this.fill = 0;
      this.empty = false;
    }
    if (this.mode === 'look' && this.hand > rule.seenAt) {
      this.state = 'caught';
      this.events.push('caught');
      return;
    }
    if (held && this.hand === 1 && !this.empty) {
      this.fill += dt / this.item.need;
      if (this.fill >= 1) {
        const near = this.mode === 'nose';
        if (near) this.close += 1;
        this.fill = 0;
        this.empty = true;
        this.index += 1;
        this.events.push(near ? 'close' : 'drop');
        if (this.index === ITEMS.length) {
          this.state = 'clear';
          this.events.push('clear');
          return;
        }
      }
    }
    if (this.time >= rule.limit) {
      this.state = 'late';
      this.events.push('late');
    }
  }
}

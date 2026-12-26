export const STEP = 1 / 120, W = 4.5, TOP = -7.6, BOT = 7.3, TAU = Math.PI * 2;
export const HIT = 5, STRONG = 11, GREAT = 17, VMAX = 25, THROW = 7.5, SLAM = 0.94;
export const rng = (s) => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export const reach = (e) => e.r + (e.boss ? 0.25 : 0.24);
export const runway = (e) => { const c = Math.cos(e.a), s = Math.sin(e.a), x = c > 0 ? (W - e.r - e.x) / c : c < 0 ? (e.r - W - e.x) / c : 99, y = s > 0 ? (BOT - e.r - e.y) / s : s < 0 ? (TOP + e.r - e.y) / s : 99; return Math.max(0, Math.min(x, y)) + reach(e); };
export const GIFTS = {
  long: ['긴 사슬', '종이 더 멀리 돈다'],
  heavy: ['큰 종', '종이 커지고 더 아프다'],
  bounce: ['튕기는 종', '던진 종이 다음 액운을 찾아간다'],
  echo: ['메아리', '세게 친 자리가 한 번 더 울린다'],
  ice: ['얼음 종', '던진 종이 둘레를 얼린다'],
  fire: ['불꽃 종', '빠르게 돌면 불길이 남는다'],
  magnet: ['끌어오기', '돌아오는 종이 액운을 끌고 온다'],
  twin: ['쌍종', '반대쪽에 작은 종이 하나 더 돈다'],
};
export const PICKS = [2, 6, 11, 16, 22, 27];
export const KIND = {
  imp: { r: 0.36, hp: 1, v: 1.25, pt: 100 },
  pot: { r: 0.46, hp: 2, v: 0.95, pt: 250 },
  bomb: { r: 0.4, hp: 1, v: 1.5, pt: 150 },
  leech: { r: 0.3, hp: 1, v: 3.1, pt: 200 },
  ram: { r: 0.55, hp: 3, v: 0.9, pt: 400 },
  toss: { r: 0.38, hp: 1, v: 1.3, pt: 250 },
};
export const BOSS = [
  { name: '카드값', r: 1.05, hp: 24, v: 0.5 },
  { name: '월요일', r: 1.1, hp: 34, v: 0.7 },
  { name: '야근', r: 1.25, hp: 54, v: 0.65 },
];
const ACTS = [
  [['row', 3], ['crowd', 3], ['row', 2], ['potrow', 2], ['bombs', 2], ['sides', 2]],
  [['potrow', 2], ['bombs', 2], ['rams', 3], ['leeches', 3], ['sides', 2], ['crowd', 1]],
  [['snipers', 3], ['rams', 2], ['potring', 2], ['bombs', 2], ['leeches', 2], ['mix', 3]],
];

export class Game {
  constructor(seed = 1, act = 0) {
    this.rand = rng(seed); this.seed = seed;
    this.time = 0; this.state = 'play'; this.count = 0; this.gauge = 0; this.score = 0; this.kills = 0;
    this.chain = 0; this.chainT = 0; this.bestChain = 0; this.act = act; this.from = act;
    this.hero = { x: 0, y: 2.6, tx: 0, ty: 2.6, vx: 0, vy: 0, hp: 5, inv: 0, face: 0 };
    this.bell = { x: 0.6, y: 4, vx: 0, vy: 0, mode: 'swing', t: 0, spin: 0, stuck: 0, hops: 0 };
    this.twin = { x: 0, y: 0, vx: 0, vy: 0 };
    this.held = false; this.enemies = []; this.bodies = []; this.shots = []; this.fires = []; this.echoes = []; this.slams = []; this.props = []; this.soups = [];
    this.gifts = {}; this.offer = null; this.boss = null; this.events = []; this.id = 0; this.nextWave = 0.9; this.waves = 0; this.lastWave = ''; this.wantPick = false; this.taught = { throw: 0, back: 0 };
    this.furnish();
    if (act) { this.count = act * 11; this.owed = act * 2 + 1; this.wantPick = true; }
  }
  emit(k, o = {}) { this.events.push({ k, ...o }); }
  lv(k) { return this.gifts[k] || 0; }
  get L() { return 1.75 + 0.5 * this.lv('long'); }
  get R() { return 0.5 + 0.15 * this.lv('heavy'); }
  get power() { return Math.hypot(this.bell.vx, this.bell.vy); }
  get need() { return 8 + this.count * 0.28; }

  furnish() {
    this.props.length = 0; this.soups.length = 0;
    const spots = [[-3.7, -5.6], [3.7, -5.2], [-3.8, -1.6], [3.8, -0.8], [-3.6, 4.6], [3.7, 5.2], [-1.5, -6.7], [1.8, -6.8]];
    const kinds = [['jar', 'cart', 'snowman', 'jar', 'lamp', 'jar', 'lamp', 'crate'], ['car', 'lamp', 'crate', 'sign', 'jar', 'snowman', 'crate', 'lamp'], ['lantern', 'lantern', 'jar', 'jar', 'lantern', 'lantern', 'drum', 'crate']][this.act];
    const soup = [2, 5, 7][this.rand() * 3 | 0];
    spots.forEach(([x, y], i) => this.props.push({ id: ++this.id, k: kinds[i], x: x + (this.rand() - 0.5) * 0.5, y: y + (this.rand() - 0.5) * 0.5, r: kinds[i] === 'car' || kinds[i] === 'cart' ? 0.75 : 0.45, a: (this.rand() - 0.5) * 0.7, soup: i === soup }));
  }

  press() {
    if (this.state !== 'play' && this.state !== 'last' || this.held) return;
    this.held = true;
    const b = this.bell;
    if (b.mode === 'fly' || b.mode === 'rest') { b.mode = 'back'; b.t = 0; b.pass = new Set(); this.taught.back++; this.emit('recall', { x: b.x, y: b.y }); }
  }
  move(dx, dy) {
    if (!this.held) return;
    const h = this.hero;
    h.tx = clamp(h.tx + dx, -W + 0.4, W - 0.4); h.ty = clamp(h.ty + dy, TOP + 0.9, BOT - 0.5);
  }
  release() {
    if (!this.held) return;
    this.held = false;
    const b = this.bell, h = this.hero, s = this.power;
    h.tx = h.x + clamp(h.tx - h.x, -0.3, 0.3); h.ty = h.y + clamp(h.ty - h.y, -0.3, 0.3);
    if (b.mode !== 'swing' || s < THROW) return;
    let a = Math.atan2(b.vy, b.vx), best = null, bs = 0.62;
    for (const e of this.foes()) {
      const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy), off = Math.abs(wrap(Math.atan2(dy, dx) - a)) + d * 0.02 - (e.boss ? 0.12 : 0);
      if (off < bs) { bs = off; best = e; }
    }
    if (best) a = Math.atan2(best.y - b.y, best.x - b.x);
    const v = clamp(s * 1.3, 17, 29);
    b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.mode = 'fly'; b.t = 0; b.hops = 0; b.pass = new Set();
    this.taught.throw++;
    this.emit('throw', { x: b.x, y: b.y, a, v });
  }
  foes() { return this.boss && !this.boss.dead ? [...this.enemies, this.boss] : this.enemies; }

  pick(k) {
    if (this.state !== 'pick') return;
    this.gifts[k] = this.lv(k) + 1; this.offer = null; this.state = 'play'; this.held = false; if (this.owed > 1) { this.owed--; this.wantPick = true; }
    this.hero.inv = Math.max(this.hero.inv, 1);
    this.emit('gift', { g: k });
  }

  spawn(k, x, y, o = {}) {
    const s = KIND[k];
    const e = { id: ++this.id, k, x, y, vx: 0, vy: 0, r: s.r, hp: s.hp, t: this.rand() * 0.6, st: 'in', a: Math.atan2(this.hero.y - y, this.hero.x - x), ice: 0, stun: 0, cd: 1.2 + this.rand() * 1.4, hitT: 0, wob: this.rand() * TAU, ...o };
    this.enemies.push(e); return e;
  }
  wave() {
    const list = ACTS[this.act], r = this.rand;
    let k; const sum = list.reduce((s, l) => s + l[1], 0);
    do { let n = r() * sum; k = list.find((l) => (n -= l[1]) < 0)[0]; } while (k === this.lastWave);
    if (!this.waves) k = 'row';
    this.lastWave = k; this.waves++;
    const n = 5 + (this.count / 7 | 0), top = TOP - 0.8, sx = r() < 0.5 ? -1 : 1, lx = (i, m) => (i - (m - 1) / 2) * Math.min(1, 7.4 / m);
    if (k === 'row') for (let i = 0; i < n; i++) this.spawn('imp', lx(i, n), top - Math.abs(i - (n - 1) / 2) * 0.12);
    if (k === 'crowd') for (let i = 0; i < n + 3; i++) this.spawn('imp', sx * 1.8 + (r() - 0.5) * 3, top - r() * 2.2);
    if (k === 'potrow') { for (let i = 0; i < 2 + (this.act > 0); i++) this.spawn('pot', lx(i, 2 + (this.act > 0)) * 1.8, top); for (let i = 0; i < n - 1; i++) this.spawn('imp', lx(i, n - 1), top - 1.3); }
    if (k === 'bombs') { this.spawn('bomb', sx * 1.4, top); if (this.act) this.spawn('bomb', -sx * 2, top - 1); for (let i = 0; i < n + 1; i++) this.spawn('imp', (r() - 0.5) * 6.5, top - 0.8 - r() * 1.5); }
    if (k === 'sides') for (let i = 0; i < n + 1; i++) this.spawn('imp', i % 2 ? W + 0.8 : -W - 0.8, -4 + i * 0.9);
    if (k === 'rams') { this.spawn('ram', sx * 2.4, top); if (this.count > 15) this.spawn('ram', -sx * 2.4, top - 1.5); for (let i = 0; i < n - 1; i++) this.spawn('imp', lx(i, n - 1), top - 1.2); }
    if (k === 'leeches') { for (let i = 0; i < 2 + this.act; i++) this.spawn('leech', (i % 2 ? 1 : -1) * (W + 0.7), -3 + i * 1.3); for (let i = 0; i < n - 1; i++) this.spawn('imp', lx(i, n - 1), top); }
    if (k === 'snipers') { for (let i = 0; i < 3; i++) this.spawn('toss', lx(i, 3) * 2.6, top - (i % 2)); for (let i = 0; i < n - 2; i++) this.spawn('imp', i % 2 ? W + 0.8 : -W - 0.8, -3 + i); }
    if (k === 'potring') for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; this.spawn(i % 2 ? 'imp' : 'pot', clamp(Math.cos(a) * 6, -W - 0.8, W + 0.8), clamp(Math.sin(a) * 9 - 0.5, TOP - 0.8, BOT + 1)); }
    if (k === 'mix') { this.spawn('toss', -sx * 3, top); this.spawn('pot', sx * 2, top); this.spawn('bomb', 0, top - 1); this.spawn('leech', sx * (W + 0.7), 0); for (let i = 0; i < n - 1; i++) this.spawn('imp', lx(i, n - 1), top - 1.6); }
    this.emit('wave', { w: k });
  }
  callBoss() {
    const b = BOSS[this.act];
    this.boss = { id: ++this.id, boss: true, n: this.act, name: b.name, x: 0, y: TOP - 1.6, vx: 0, vy: 0, r: b.r, hp: b.hp, max: b.hp, st: 'in', t: 0, a: Math.PI / 2, cd: 2, stun: 0, hitT: 0, ice: 0, turn: 0, dash: 0, call: 3 };
    this.emit('boss', { n: this.act, name: b.name });
  }

  addGauge(v) {
    if (this.boss || this.state !== 'play' || this.count % 11 === 10) return;
    this.gauge += v / this.need;
    if (this.gauge >= 1) { this.gauge = 0; this.toll(); }
  }
  toll() {
    this.count++;
    const b = this.bell, big = this.count % 11 === 0;
    this.emit('toll', { n: this.count, x: b.x, y: b.y, big });
    for (const e of this.enemies) { const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 3.4) { e.vx += dx / d * 7; e.vy += dy / d * 7; e.stun = Math.max(e.stun, 0.7); } }
    if (PICKS.includes(this.count)) this.wantPick = true;
    if (this.count % 11 === 10) { this.bossSoon = 1.6; }
  }
  offerNow() {
    const all = Object.keys(GIFTS).filter((k) => this.lv(k) < 2);
    for (let i = all.length - 1; i > 0; i--) { const j = this.rand() * (i + 1) | 0; [all[i], all[j]] = [all[j], all[i]]; }
    all.sort((a, b) => this.lv(a) - this.lv(b) > 1 ? 1 : 0);
    this.offer = all.slice(0, 3); this.state = 'pick'; this.wantPick = false;
    if (this.held) { this.held = false; this.hero.tx = this.hero.x; this.hero.ty = this.hero.y; }
    this.emit('offer', { list: this.offer });
  }

  kill(e, dx, dy, v, how) {
    if (e.dead) return;
    e.dead = true; this.kills++;
    this.chain++; this.chainT = 1.5; this.bestChain = Math.max(this.bestChain, this.chain);
    const pt = KIND[e.k].pt * Math.min(this.chain, 20);
    this.score += pt;
    const d = Math.hypot(dx, dy) || 1, s = clamp(v, 7, 21);
    if (e.k === 'bomb' && how !== 'blast') { this.bodies.push({ id: e.id, k: e.k, x: e.x, y: e.y, vx: dx / d * s, vy: dy / d * s, r: e.r, t: 0, life: 0.95, hit: new Set([e.id]), bomb: true }); }
    else if (e.k === 'bomb') this.blast(e.x, e.y);
    else this.bodies.push({ id: e.id, k: e.k, x: e.x, y: e.y, vx: dx / d * s, vy: dy / d * s, r: e.r, t: 0, life: 0.5, hit: new Set([e.id]), ice: e.ice > 0 });
    this.emit('kill', { e: e.k, x: e.x, y: e.y, vx: dx / d * s, vy: dy / d * s, chain: this.chain, pt, how, ice: e.ice > 0 });
    this.addGauge(1 + Math.min(this.chain - 1, 5) * 0.22);
  }
  hurtFoe(e, n, dx, dy, v, how) {
    if (e.dead) return;
    if (e.boss) return this.hurtBoss(e, n, dx, dy, how);
    if (e.ice > 0) n = 9;
    e.hp -= n; e.hitT = 0.15;
    if (e.hp <= 0) this.kill(e, dx, dy, v, how);
    else { const d = Math.hypot(dx, dy) || 1; e.vx = dx / d * v * 0.5; e.vy = dy / d * v * 0.5; e.stun = Math.max(e.stun, 0.45); if (e.st === 'charge' || e.st === 'aim') { e.st = 'walk'; e.cd = 1.6; } this.emit('hit', { e: e.k, x: e.x, y: e.y, how }); }
  }
  hurtBoss(b, n, dx, dy, how) {
    if (b.dead || b.st === 'in') return;
    const front = Math.cos(b.a) * dx + Math.sin(b.a) * dy < -0.25 * (Math.hypot(dx, dy) || 1);
    let m = 1;
    if (b.stun > 0) m = b.n === 1 ? 1.6 : 1.3; else if (b.n === 0 && front && how !== 'blast') m = 0.25; else if (b.n === 1 && b.st !== 'charge') m = 0.4;
    if (how === 'blast') n = Math.max(n, 5);
    if (this.state === 'last') { if (how === 'swing' && this.power < STRONG) return; b.dead = true; this.finish(); return; }
    b.hp -= n * m; b.hitT = 0.16;
    this.score += Math.round(n * m * 100);
    this.emit('bosshit', { x: b.x, y: b.y, m, n: n * m, how, block: m < 0.5, dx, dy });
    if (b.hp <= 0) {
      if (b.n === 2) { b.hp = 0.01; b.stun = 999; b.st = 'kneel'; this.state = 'last'; this.enemies.forEach((e) => { e.dead = true; this.emit('puff', { x: e.x, y: e.y }); }); this.enemies = []; this.shots.length = 0; this.slams.length = 0; this.emit('kneel', { x: b.x, y: b.y }); return; }
      b.dead = true; this.score += 5000 * (b.n + 1);
      this.emit('bossdown', { n: b.n, x: b.x, y: b.y, name: b.name });
      for (const e of [...this.enemies]) this.kill(e, e.x - b.x, e.y - b.y, 14, 'blast');
      this.shots.length = 0; this.slams.length = 0;
      this.boss = null; this.count = (b.n + 1) * 11 - 1; this.gauge = 0; this.toll();
      this.act = b.n + 1; this.nextWave = 2.2; this.hero.inv = 2; this.actSoon = 1.3; this.wantPick = true;
    }
  }
  finish() { this.count = 33; this.state = 'won'; this.score += 33000 + this.hero.hp * 3000; this.emit('won', { x: this.boss.x, y: this.boss.y }); }
  blast(x, y, r = 1.9) {
    this.emit('blast', { x, y, r });
    for (const e of this.foes()) { const dx = e.x - x, dy = e.y - y; if (!e.dead && Math.hypot(dx, dy) < r + e.r) this.hurtFoe(e, 3, dx, dy, 15, 'blast'); }
    for (const p of this.props) if (!p.dead && Math.hypot(p.x - x, p.y - y) < r + p.r) this.smash(p, p.x - x, p.y - y, 12);
    const h = this.hero; if (Math.hypot(h.x - x, h.y - y) < r * 0.62) this.hurtHero(x, y, 'blast');
  }
  smash(p, dx, dy, v) {
    p.dead = true; this.score += 50; this.emit('smash', { p: p.k, x: p.x, y: p.y, dx, dy, v });
    if (p.soup) this.soups.push({ x: clamp(p.x, -W + 0.8, W - 0.8), y: p.y, t: 0 });
  }
  hurtHero(x, y, by = 'touch') {
    const h = this.hero;
    if (h.inv > 0 || this.state !== 'play') return;
    h.hp--; h.inv = 1.5; this.chain = 0; this.chainT = 0;
    this.emit('ouch', { x: h.x, y: h.y, hp: h.hp, by });
    for (const e of this.enemies) { const dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy) || 1; if (d < 2.6) { e.vx += dx / d * 8; e.vy += dy / d * 8; e.stun = Math.max(e.stun, 0.6); } }
    if (h.hp <= 0) { this.state = 'over'; this.held = false; this.emit('over', {}); }
  }

  strike(o, x, y, vx, vy, r, how) {
    const v = Math.hypot(vx, vy);
    if (v < HIT) return;
    const heavy = this.lv('heavy'), base = v >= GREAT ? 3 : v >= STRONG ? 2 : 1;
    const b = this.bell;
    for (const e of this.foes()) {
      if (e.dead || o.pass?.has(e.id) || e.stuck) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
      if (d > r + e.r) continue;
      if (how === 'swing' || how === 'twin') { if ((e.cool ||= {})[how] > this.time) continue; e.cool[how] = this.time + (e.boss ? 0.28 : 0.2); }
      const ang = Math.atan2(e.y - y, e.x - x), facing = Math.cos(e.a) * vx + Math.sin(e.a) * vy < -0.35 * v;
      const px = vx / v * 0.75 + Math.cos(ang) * 0.45, py = vy / v * 0.75 + Math.sin(ang) * 0.45;
      if (e.k === 'pot' && facing && e.ice <= 0 && e.stun <= 0 && v < 22) {
        e.vx += vx / v * 4; e.vy += vy / v * 4; e.hitT = 0.12;
        this.emit('clang', { x: e.x, y: e.y });
        if (v >= GREAT) e.stun = 0.9;
        if (how === 'fly') { b.vx *= -0.25; b.vy *= -0.25; b.t = 9; } else if (how === 'swing') { const n = [Math.cos(ang), Math.sin(ang)], q = b.vx * n[0] + b.vy * n[1]; if (q > 0) { b.vx -= n[0] * q * 1.7; b.vy -= n[1] * q * 1.7; } }
        o.pass?.add(e.id);
        continue;
      }
      let n = base + heavy;
      if (e.k === 'ram' && e.st === 'charge' && v >= STRONG) { n = 9; this.score += 1000; this.emit('counter', { x: e.x, y: e.y }); }
      this.emit('strike', { x: x + Math.cos(ang) * r, y: y + Math.sin(ang) * r, v, tier: base, how, boss: !!e.boss, a: Math.atan2(vy, vx) });
      o.pass?.add(e.id);
      this.hurtFoe(e, n, px, py, v * 0.95, how);
      if (base > 1 && this.lv('echo') && how !== 'twin') this.echoes.push({ x: e.x, y: e.y, t: 0.42, r: 1.2 + 0.4 * this.lv('echo') });
      if (e.boss && !e.dead && how === 'swing') { const q = Math.cos(ang) * b.vx + Math.sin(ang) * b.vy; if (q > 0) { b.vx -= Math.cos(ang) * q * 1.5; b.vy -= Math.sin(ang) * q * 1.5; } }
      if (how === 'fly') {
        if (e.boss && !e.dead) { b.vx *= -0.35; b.vy *= -0.35; }
        else { b.vx *= 0.93; b.vy *= 0.93; }
        if (this.lv('bounce') && b.hops < 1 + 2 * this.lv('bounce')) {
          let t = null, td = 5.5;
          for (const c of this.foes()) if (!c.dead && !b.pass.has(c.id)) { const cd = Math.hypot(c.x - b.x, c.y - b.y); if (cd < td) { td = cd; t = c; } }
          if (t) { const s = Math.max(19, v); b.vx = (t.x - b.x) / td * s; b.vy = (t.y - b.y) / td * s; b.hops++; b.t = 0; this.emit('hop', { x: b.x, y: b.y }); }
        }
      }
    }
    for (const p of this.props) if (!p.dead && v > 6 && Math.hypot(p.x - x, p.y - y) < r + p.r) this.smash(p, vx, vy, v);
    for (const s of this.shots) if (!s.mine && Math.hypot(s.x - x, s.y - y) < r + 0.3) { s.mine = true; s.vx = vx / v * 13; s.vy = vy / v * 13; s.t = 0; this.emit('bat', { x: s.x, y: s.y }); }
  }

  stepBell(dt) {
    const b = this.bell, h = this.hero;
    b.t += dt;
    const leeches = this.enemies.filter((e) => e.stuck).length;
    if (b.mode === 'swing') {
      const f = Math.exp(-(0.5 + leeches * 1.5) * dt); b.vx *= f; b.vy *= f;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const dx = b.x - h.x, dy = b.y - h.y, d = Math.hypot(dx, dy) || 1e-6, L = this.L;
      if (d > L) {
        const nx = dx / d, ny = dy / d, over = d - L;
        b.x = h.x + nx * L; b.y = h.y + ny * L;
        const q = (b.vx - h.vx) * nx + (b.vy - h.vy) * ny;
        if (q > 0) {
          b.vx -= nx * q; b.vy -= ny * q;
          const tx = -ny, ty = nx, s = b.vx * tx + b.vy * ty, g = Math.min(q, 6) * 0.16;
          if (Math.abs(s) > 0.6) { b.vx += tx * Math.sign(s) * g; b.vy += ty * Math.sign(s) * g; }
        }
        b.taut = Math.min(1, 0.3 + over * 4);
      } else b.taut = 0;
      const s = this.power, m = VMAX * (leeches ? 0.45 : 1);
      if (s > m) { b.vx *= m / s; b.vy *= m / s; }
    } else if (b.mode === 'fly') {
      const f = Math.exp(-0.55 * dt); b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.t > 0.75 || this.power < 6) this.land();
    } else if (b.mode === 'rest') {
      const f = Math.exp(-9 * dt); b.vx *= f; b.vy *= f; b.x += b.vx * dt; b.y += b.vy * dt;
    } else {
      const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy) || 1e-6, s = Math.min(29, 9 + b.t * 75), side = Math.min(0.5, d * 0.06);
      b.vx = (dx / d + dy / d * side) * s; b.vy = (dy / d - dx / d * side) * s;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (this.lv('magnet')) for (const e of this.enemies) if (!e.dead && !e.stuck && Math.hypot(e.x - b.x, e.y - b.y) < 1.5 + 0.6 * this.lv('magnet')) { e.vx = b.vx * 0.5; e.vy = b.vy * 0.5; e.stun = Math.max(e.stun, 0.8); }
      if (d < 1.15) { b.mode = 'swing'; const a = Math.atan2(b.vy, b.vx); b.vx = Math.cos(a) * 15; b.vy = Math.sin(a) * 15; b.pass = null; this.emit('catch', { x: h.x, y: h.y }); }
    }
    const R = this.R;
    let wall = 0;
    if (b.x < -W + R && b.vx < 0) { b.x = -W + R; wall = -b.vx; b.vx *= -0.72; } else if (b.x > W - R && b.vx > 0) { b.x = W - R; wall = b.vx; b.vx *= -0.72; }
    if (b.y < TOP + R && b.vy < 0) { b.y = TOP + R; wall = -b.vy; b.vy *= -0.72; } else if (b.y > BOT + 0.4 - R && b.vy > 0) { b.y = BOT + 0.4 - R; wall = b.vy; b.vy *= -0.72; }
    if (wall > 8) { this.emit('wall', { x: b.x, y: b.y, v: wall }); if (b.mode === 'fly') { b.pass.clear(); b.t = Math.min(b.t, 0.35); } }
    this.strike(b, b.x, b.y, b.vx, b.vy, R, b.mode === 'rest' ? 'swing' : b.mode);
    const s = this.power;
    if (this.lv('fire') && s > STRONG && (b.fireT = (b.fireT || 0) - dt) <= 0) { b.fireT = 0.07; this.fires.push({ x: b.x, y: b.y, t: 0.9 + 0.5 * this.lv('fire') }); }
    if (s > 12) for (const e of this.enemies) if (e.stuck && !e.dead) { e.stuckT += dt * (s / 12); if (e.stuckT > 0.45) { e.stuck = false; this.kill(e, b.vx, b.vy, s, 'fling'); } }
    if (this.lv('twin')) {
      const c = this.twin, a = Math.atan2(b.y - h.y, b.x - h.x) + Math.PI, l = 1.05 + 0.25 * this.lv('twin'), nx = h.x + Math.cos(a) * l, ny = h.y + Math.sin(a) * l, k = 1 - Math.exp(-26 * dt), ox = c.x, oy = c.y;
      if (b.mode === 'swing') { c.x += (nx - c.x) * k; c.y += (ny - c.y) * k; } else { c.a = (c.a || 0) + dt * 9; c.x += (h.x + Math.cos(c.a) * l - c.x) * k; c.y += (h.y + Math.sin(c.a) * l - c.y) * k; }
      c.vx = (c.x - ox) / dt; c.vy = (c.y - oy) / dt;
      this.strike(c, c.x, c.y, c.vx, c.vy, 0.26 + 0.06 * this.lv('twin'), 'twin');
    }
  }
  land() {
    const b = this.bell; b.mode = 'rest';
    this.emit('land', { x: b.x, y: b.y });
    if (this.lv('ice')) { const r = 1.5 + 0.6 * this.lv('ice'); this.emit('freeze', { x: b.x, y: b.y, r }); for (const e of this.enemies) if (Math.hypot(e.x - b.x, e.y - b.y) < r + e.r) e.ice = 2.6; }
  }

  stepFoe(e, dt) {
    const h = this.hero, b = this.bell, s = KIND[e.k];
    e.t += dt; e.hitT -= dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    const f = Math.exp(-5.5 * dt); if (e.st !== 'charge') { e.vx *= f; e.vy *= f; }
    if (e.stuck) { if (b.mode === 'rest' || b.mode === 'swing' || b.mode === 'back' || b.mode === 'fly') { e.x = b.x + Math.cos(e.wob) * this.R * 0.9; e.y = b.y + Math.sin(e.wob) * this.R * 0.9; } return; }
    if (e.ice > 0) { e.ice -= dt; return; }
    if (e.stun > 0) { e.stun -= dt; return; }
    let tx = h.x, ty = h.y, v = s.v * (1 + this.count * 0.012);
    const dx = h.x - e.x, dy = h.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.k === 'leech') {
      tx = b.x; ty = b.y; const bd = Math.hypot(tx - e.x, ty - e.y);
      if (bd < this.R + 0.45 && this.power < 9 && b.mode !== 'back') { e.stuck = true; e.stuckT = 0; e.wob = Math.atan2(e.y - b.y, e.x - b.x); this.emit('latch', { x: e.x, y: e.y }); return; }
      if (bd < 1.6 && this.power >= 9) { v *= -0.3; }
    }
    if (e.k === 'toss') {
      if (d < 3.6) v *= -1; else if (d < 5.2 && e.y > TOP + 0.7) v = 0;
      e.cd -= dt;
      if (e.cd < 0.45 && !e.warn) { e.warn = true; this.emit('wind', { x: e.x, y: e.y }); }
      if (e.cd <= 0 && e.y > TOP) { e.cd = 2.7; e.warn = false; this.shots.push({ x: e.x, y: e.y, vx: dx / d * 4.6, vy: dy / d * 4.6, t: 0 }); this.emit('shot', { x: e.x, y: e.y }); }
    }
    if (e.k === 'ram') {
      if (e.st === 'aim') { v = 0; if ((e.w -= dt) <= 0) { e.st = 'charge'; e.vx = Math.cos(e.a) * 11.5; e.vy = Math.sin(e.a) * 11.5; this.emit('charge', { x: e.x, y: e.y }); } return; }
      if (e.st === 'charge') {
        if (Math.abs(e.x) > W - e.r || e.y < TOP + e.r && e.vy < 0 || e.y > BOT - e.r) { e.x = clamp(e.x, -W + e.r, W - e.r); e.y = clamp(e.y, TOP + e.r, BOT - e.r); e.vx = e.vy = 0; e.st = 'walk'; e.stun = 1.3; e.cd = 2.2; this.emit('crash', { x: e.x, y: e.y }); }
        else { for (const o of this.enemies) if (o !== e && !o.dead && o.k !== 'ram' && Math.hypot(o.x - e.x, o.y - e.y) < o.r + e.r) this.kill(o, e.vx, e.vy, 12, 'ram'); this.touch(e, dx, dy, d); }
        return;
      }
      e.cd -= dt;
      if (e.cd <= 0 && e.y > TOP + 0.6 && d < 8) { e.st = 'aim'; e.w = 0.95; e.a = Math.atan2(dy, dx); this.emit('aim', { x: e.x, y: e.y, a: e.a, id: e.id }); return; }
    }
    const a = Math.atan2(ty - e.y, tx - e.x), turn = e.k === 'pot' ? 2.1 : 9;
    e.a += clamp(wrap(a - e.a), -turn * dt, turn * dt);
    const weave = e.k === 'imp' ? Math.sin(e.t * 2.4 + e.wob) * 0.35 : 0;
    e.x += Math.cos(a + weave) * v * dt; e.y += Math.sin(a + weave) * v * dt;
    if (e.y > TOP + 0.4 && Math.abs(e.x) < W) e.st === 'in' && (e.st = 'walk');
    if (e.st !== 'in') { e.x = clamp(e.x, -W + e.r, W - e.r); e.y = clamp(e.y, TOP + e.r * 0.5, BOT - e.r * 0.5); }
    this.touch(e, dx, dy, d);
  }
  touch(e, dx, dy, d) {
    if (d < reach(e) && this.hero.inv <= 0) {
      if (e.k === 'bomb') { e.dead = true; this.blast(e.x, e.y, 1.7); this.hurtHero(e.x, e.y); } else if (e.k !== 'leech') this.hurtHero(e.x, e.y, e.k);
    }
  }
  stepBoss(dt) {
    const b = this.boss, h = this.hero; if (!b || b.dead) return;
    b.t += dt; b.hitT -= dt;
    if (b.st === 'in') { b.y += dt * 2.4; if (b.y > -3.6) { b.st = 'walk'; this.emit('roar', { x: b.x, y: b.y }); } return; }
    if (b.stun > 0) { b.stun -= dt; if (b.st === 'charge') b.st = 'walk'; return; }
    const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), low = b.hp / b.max;
    if (b.st === 'charge') {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (Math.abs(b.x) > W - b.r || b.y < TOP + b.r && b.vy < 0 || b.y > BOT - b.r) {
        b.x = clamp(b.x, -W + b.r, W - b.r); b.y = clamp(b.y, TOP + b.r, BOT - b.r);
        this.emit('crash', { x: b.x, y: b.y, boss: true }); b.dash--;
        for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + b.t; this.shots.push({ x: b.x + Math.cos(q) * 1.2, y: b.y + Math.sin(q) * 1.2, vx: Math.cos(q) * 3.6, vy: Math.sin(q) * 3.6, t: 0 }); }
        if (b.dash > 0) { b.st = 'aim'; b.w = 0.7; b.a = Math.atan2(h.y - b.y, h.x - b.x); this.emit('aim', { x: b.x, y: b.y, a: b.a, id: b.id, boss: true }); } else { b.st = 'walk'; b.stun = 2.6; b.cd = 1.7; }
      }
      if (d < reach(b)) this.hurtHero(b.x, b.y, 'boss');
      return;
    }
    if (b.st === 'aim') { if ((b.w -= dt) <= 0) { b.st = 'charge'; b.vx = Math.cos(b.a) * 12.5; b.vy = Math.sin(b.a) * 12.5; this.emit('charge', { x: b.x, y: b.y, boss: true }); } return; }
    if (b.st === 'slam') { if ((b.w -= dt) <= 0) { b.st = 'walk'; if (b.open) { b.stun = b.open; b.open = 0; this.emit('open', { x: b.x, y: b.y }); } } return; }
    b.a += clamp(wrap(a - b.a), -1.15 * dt, 1.15 * dt);
    b.x += Math.cos(a) * BOSS[b.n].v * dt; b.y += Math.sin(a) * BOSS[b.n].v * dt;
    b.x = clamp(b.x, -W + b.r, W - b.r); b.y = clamp(b.y, TOP + b.r, BOT - b.r);
    if (d < reach(b)) this.hurtHero(b.x, b.y, 'boss');
    b.cd -= dt; b.call -= dt;
    if (b.call <= 0 && this.enemies.length < 6) {
      b.call = 6.5;
      const top = TOP - 0.7;
      if (b.n === 0) for (let i = 0; i < 4; i++) this.spawn('imp', (i - 1.5) * 2, top);
      if (b.n === 1) for (let i = 0; i < 4; i++) this.spawn(i === 1 ? 'pot' : 'imp', (i % 2 ? 1 : -1) * (W + 0.7), -3 + i * 1.6);
      if (b.n === 2) { for (let i = 0; i < 4; i++) this.spawn('imp', (i - 1.5) * 2, top); this.spawn('bomb', this.rand() < 0.5 ? -W - 0.7 : W + 0.7, -1); if (low < 0.5) this.spawn('leech', 0, top); }
    }
    if (b.cd <= 0) {
      const mode = b.n === 0 ? 'slam' : b.n === 1 ? 'dash' : ['slam', 'fan', 'dash'][(b.turn++) % 3];
      if (mode === 'slam') {
        const n = b.n === 0 ? low < 0.5 ? 3 : 1 : 3; b.st = 'slam'; b.w = (b.n ? 1 : 1.2) + (n - 1) * 0.25; b.open = b.n ? 1.2 : 1.7; b.cd = b.n === 0 ? 2.4 : 1.6;
        for (let i = 0; i < n; i++) { const s = { x: clamp(h.x + (i ? (this.rand() - 0.5) * 5 : 0), -W + 0.8, W - 0.8), y: clamp(h.y + (i ? (this.rand() - 0.5) * 5 : 0), TOP + 0.8, BOT - 0.8), r: 1.45, t: 0, w: (b.n ? 1 : 1.2) + i * 0.25 }; this.slams.push(s); this.emit('mark', { s }); }
      }
      if (mode === 'dash') { b.dash = b.n === 1 ? low < 0.5 ? 3 : 2 : 1; b.st = 'aim'; b.w = 1; b.a = a; b.cd = 1.7; this.emit('aim', { x: b.x, y: b.y, a, id: b.id, boss: true }); }
      if (mode === 'fan') { b.cd = 1.7; b.st = 'slam'; b.w = 0.5; for (let i = -3; i <= 3; i++) this.shots.push({ x: b.x, y: b.y, vx: Math.cos(a + i * 0.3) * 4, vy: Math.sin(a + i * 0.3) * 4, t: 0 }); this.emit('shot', { x: b.x, y: b.y, boss: true }); }
    }
  }

  step(dt = STEP) {
    if (this.state === 'pick' || this.state === 'over') return;
    this.time += dt;
    const h = this.hero;
    h.inv -= dt;
    const k = 1 - Math.exp(-24 * dt), ox = h.x, oy = h.y;
    h.x += clamp((h.tx - h.x) * k, -17 * dt, 17 * dt); h.y += clamp((h.ty - h.y) * k, -17 * dt, 17 * dt);
    h.vx = (h.x - ox) / dt; h.vy = (h.y - oy) / dt;
    this.stepBell(dt);
    if (this.state === 'won') return;
    if (this.chainT > 0 && this.bell.mode !== 'fly' && this.bell.mode !== 'back' && (this.chainT -= dt) <= 0) { if (this.chain >= 5) this.emit('chainend', { n: this.chain }); this.chain = 0; }
    for (const e of this.enemies) if (!e.dead) this.stepFoe(e, dt);
    for (let i = 0; i < this.enemies.length; i++) for (let j = i + 1; j < this.enemies.length; j++) {
      const a = this.enemies[i], b = this.enemies[j]; if (a.stuck || b.stuck) continue;
      const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.95; if (Math.abs(dx) > m || Math.abs(dy) > m) continue;
      const d = Math.hypot(dx, dy) || 0.01; if (d < m) { const q = (m - d) / d * 0.25; a.x -= dx * q; a.y -= dy * q; b.x += dx * q; b.y += dy * q; }
    }
    this.stepBoss(dt);
    for (const o of this.bodies) {
      o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; const f = Math.exp(-1.6 * dt); o.vx *= f; o.vy *= f;
      if (o.bomb && (Math.abs(o.x) > W - o.r || o.y < TOP + o.r || o.y > BOT)) { o.dead = true; this.blast(clamp(o.x, -W, W), clamp(o.y, TOP, BOT)); continue; }
      if (o.t < o.life) for (const e of this.foes()) {
        if (e.dead || e.stuck || o.hit.has(e.id) || Math.hypot(e.x - o.x, e.y - o.y) > e.r + o.r + 0.08) continue;
        o.hit.add(e.id);
        if (o.bomb) { o.dead = true; this.blast(o.x, o.y); break; }
        this.emit('knock', { x: e.x, y: e.y });
        this.hurtFoe(e, 1, o.vx * 0.7 + (e.x - o.x) * 8, o.vy * 0.7 + (e.y - o.y) * 8, Math.hypot(o.vx, o.vy) * 0.92, 'knock');
        o.vx *= 0.7; o.vy *= 0.7;
      }
      if (o.t >= o.life && o.bomb && !o.dead) { o.dead = true; this.blast(o.x, o.y); }
    }
    for (const s of this.shots) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.t > 5 || Math.abs(s.x) > W + 1 || s.y < TOP - 1 || s.y > BOT + 1.5) s.dead = true;
      else if (s.mine) { for (const e of this.foes()) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < e.r + 0.25) { s.dead = true; this.hurtFoe(e, 2, s.vx, s.vy, 13, 'bat'); break; } }
      else if (Math.hypot(h.x - s.x, h.y - s.y) < 0.4 && h.inv <= 0) { s.dead = true; this.hurtHero(s.x, s.y, 'shot'); }
    }
    for (const s of this.slams) { s.t += dt; if (s.t >= s.w) { s.dead = true; this.emit('slam', { x: s.x, y: s.y, r: s.r }); if (Math.hypot(h.x - s.x, h.y - s.y) < s.r * SLAM) this.hurtHero(s.x, s.y, 'slam'); } }
    for (const o of this.echoes) if ((o.t -= dt) <= 0) { o.dead = true; this.emit('echo', o); for (const e of this.foes()) if (!e.dead && Math.hypot(e.x - o.x, e.y - o.y) < o.r + e.r) this.hurtFoe(e, 1, e.x - o.x, e.y - o.y, 11, 'echo'); }
    for (const o of this.fires) { o.t -= dt; if (o.t <= 0) o.dead = true; else for (const e of this.foes()) if (!e.dead && !((e.burn || 0) > this.time) && Math.hypot(e.x - o.x, e.y - o.y) < e.r + 0.35) { e.burn = this.time + 0.5; this.hurtFoe(e, e.boss ? 0.5 : 1, e.x - o.x, e.y - o.y, 6, 'fire'); } }
    for (const s of this.soups) { s.t += dt; if (Math.hypot(h.x - s.x, h.y - s.y) < 0.75) { s.dead = true; h.hp = Math.min(6, h.hp + 1); this.emit('soup', { x: s.x, y: s.y }); } }
    const live = (a) => { let j = 0; for (const o of a) if (!o.dead) a[j++] = o; a.length = j; };
    live(this.enemies); live(this.shots); live(this.slams); live(this.echoes); live(this.fires); live(this.props); live(this.soups);
    let j = 0; for (const o of this.bodies) if (!o.dead && o.t < o.life) this.bodies[j++] = o; this.bodies.length = j;
    if (this.state !== 'play') return;
    if (this.actSoon > 0 && (this.actSoon -= dt) <= 0) { this.furnish(); this.emit('act', { n: this.act }); }
    else if (this.wantPick && this.chainT <= 0.9 && !(this.actSoon > 0)) this.offerNow();
    if (this.boss) return;
    if (this.bossSoon > 0) { if ((this.bossSoon -= dt) <= 0) this.callBoss(); return; }
    this.nextWave -= dt;
    if (this.nextWave <= 0 && (this.enemies.length <= 2 + (this.count / 11 | 0) || this.nextWave < -(6.5 - this.count * 0.08)) && this.enemies.length < 22) { this.wave(); this.nextWave = 0.7; }
  }
}

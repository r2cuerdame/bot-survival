import { COLORS, crow, heart, lamp, tit } from './birds.js';
import { RULE } from './core.js';

const INK = '#2a1c3f', CREAM = '#fff6df', RED = '#ff5a4a', GOLD = '#ffd84d';
export const AGAIN = 1.2;
const GAP = 24, WIDE = 15, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.flying = [];
    this.bits = [];
    this.notes = [];
    this.rings = [];
    this.taps = [];
    this.shake = 0;
    this.glow = COLORS.map((color) => {
      const g = document.createElement('canvas'), q = g.getContext('2d');
      g.width = g.height = 64;
      const r = q.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, color); r.addColorStop(0.25, color + '99'); r.addColorStop(1, color + '00');
      q.fillStyle = r; q.fillRect(0, 0, 64, 64);
      return g;
    });
    this.flakes = Array.from({ length: 46 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, v: 0.03 + (i % 7) * 0.007, r: 1 + (i % 4) * 0.6 }));
    this.resize();
  }

  resize() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), s = Math.min(W / 390, H / 640);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.g = { W, H, dpr, s, cx: W / 2, left: W / 2 - 180 * s, y: H * 0.54 };
    this.back = document.createElement('canvas');
    this.back.width = this.canvas.width;
    this.back.height = this.canvas.height;
    this.paint(this.back.getContext('2d'));
  }

  toWire(px) { return (px - this.g.left) / this.g.s; }
  toX(u) { return this.g.left + u * this.g.s; }

  paint(c) {
    const { W, H, dpr, s, cx } = this.g;
    c.scale(dpr, dpr);
    const sky = c.createLinearGradient(0, 0, 0, H);
    for (const [at, color] of [[0, '#4a3a78'], [0.32, '#a05a94'], [0.58, '#f08a7c'], [0.74, '#ffc27a']]) sky.addColorStop(at, color);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffe3a6';
    c.beginPath(); c.arc(cx + 40 * s, H * 0.55, 118 * s, 0, 7); c.fill();
    c.fillStyle = '#fff0c9';
    c.beginPath(); c.arc(cx + 40 * s, H * 0.55, 96 * s, 0, 7); c.fill();
    const hill = (y, h, color, f) => { c.fillStyle = color; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y + Math.sin((x - cx) / s / f + f) * h * s); c.lineTo(W, H); c.fill(); };
    hill(H * 0.72, 16, '#c9799b', 70);
    hill(H * 0.77, 12, '#9c6aa6', 46);
    let k = 11;
    const r = () => ((k = (k * 48271) % 2147483647) / 2147483647);
    for (let x = cx - 1100 * s; x < cx + 1100 * s;) {
      const w = (46 + r() * 34) * s, h = (34 + r() * 30) * s, y = H * 0.86;
      c.fillStyle = r() < 0.5 ? '#5a4384' : '#6a4a8c';
      c.fillRect(x, y - h, w, h + 40 * s);
      c.fillStyle = '#fff4ea';
      c.beginPath(); c.moveTo(x - 7 * s, y - h + 3 * s); c.lineTo(x + w / 2, y - h - 24 * s); c.lineTo(x + w + 7 * s, y - h + 3 * s); c.fill();
      c.fillStyle = '#ffd36b';
      for (let q = x + 10 * s; q < x + w - 14 * s; q += 18 * s) if (r() < 0.7) c.fillRect(q, y - h + 13 * s, 9 * s, 11 * s);
      x += w + (12 + r() * 34) * s;
    }
    hill(H * 0.86, 7, '#fff4ea', 60);
    hill(H * 0.92, 6, '#f3dcec', 38);
    for (const u of [-6, RULE.wire + 6]) {
      const x = this.toX(u);
      c.fillStyle = '#4a2f3f';
      c.fillRect(x - 6 * s, H * 0.54 - 62 * s, 12 * s, H * 0.38 + 62 * s);
      c.fillRect(x - 22 * s, H * 0.54 - 42 * s, 44 * s, 8 * s);
      c.fillStyle = '#fff4ea';
      c.beginPath(); c.roundRect(x - 9 * s, H * 0.54 - 68 * s, 18 * s, 9 * s, 5 * s); c.fill();
      c.beginPath(); c.roundRect(x - 23 * s, H * 0.54 - 46 * s, 46 * s, 5 * s, 3 * s); c.fill();
      c.beginPath(); c.ellipse(x, H * 0.92, 24 * s, 8 * s, 0, 0, 7); c.fill();
    }
  }

  lift(u, game) {
    let v = 0;
    for (const p of game.pulses) v += Math.exp(-(((u - p.x) / WIDE) ** 2)) * Math.min(1, p.age / 0.05);
    return v;
  }

  wireY(u, game) {
    return this.g.y + (Math.sin(clamp(u / RULE.wire) * Math.PI) * 13 - this.lift(u, game) * 21) * this.g.s;
  }

  note(text, x, y, color, size) {
    this.notes = this.notes.filter((n) => Math.abs(n.x - x) > 110 * this.g.s);
    this.notes.push({ text, x, y, color, size, age: 0 });
  }

  toss(kind, u, game, up) {
    const { s } = this.g, x = this.toX(u), side = u < RULE.wire / 2 ? 1 : -1;
    this.flying.push({ kind, x, y: this.wireY(u, game), vx: side * (30 + Math.random() * 90) * s, vy: -up * s, spin: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 6), a: 0, age: 0 });
  }

  burst(u, game, n, colors, power) {
    const { s } = this.g, x = this.toX(u), y = this.wireY(u, game) - 14 * s;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (0.4 + Math.random()) * power * s;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.5 * s, color: colors[i % colors.length], r: (2 + Math.random() * 3) * s, a, age: 0, life: 0.6 + Math.random() * 0.5 });
    }
  }

  text(t, x, y, size, color, align = 'center', edge = 6) {
    const { c } = this, { s } = this.g;
    c.font = `${size * s}px Jua, sans-serif`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    if (edge) { c.lineWidth = edge * s; c.strokeStyle = INK; c.strokeText(t, x, y); }
    c.fillStyle = color;
    c.fillText(t, x, y);
  }

  draw(game, scene, dt, clock, app) {
    const { c } = this, { W, H, dpr, s, cx } = this.g;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.back, 0, 0);
    this.shake = Math.max(0, this.shake - dt * 3);
    c.setTransform(dpr, 0, 0, dpr, Math.sin(clock * 70) * this.shake * 5 * dpr, Math.cos(clock * 83) * this.shake * 5 * dpr);
    c.fillStyle = '#ffffffcc';
    c.beginPath();
    for (const f of this.flakes) {
      const x = ((f.x + Math.sin(clock * 0.5 + f.y * 9) * 0.02 + 1) % 1) * W, y = ((f.y + clock * f.v) % 1) * H;
      c.moveTo(x + f.r * s, y); c.arc(x, y, f.r * s, 0, 7);
    }
    c.fill();
    this.wire(game, clock);
    for (const b of game.birds) this.bird(b, game, clock);
    this.effects(dt);
    if (scene === 'play') this.hud(game, clock);
    if (scene === 'title') this.title(clock, game, app);
    if (scene === 'over') this.result(game, app);
  }

  wire(game, clock) {
    const { c } = this, { s } = this.g;
    c.beginPath();
    for (let u = -6; u <= RULE.wire + 6; u += 3) c.lineTo(this.toX(u), this.wireY(u, game));
    c.lineJoin = 'round';
    c.strokeStyle = INK; c.lineWidth = 5 * s; c.stroke();
    c.strokeStyle = '#7a5a9c'; c.lineWidth = 1.6 * s; c.stroke();
    let i = 0;
    for (let u = GAP / 2; u < RULE.wire; u += GAP, i++) {
      const x = this.toX(u), y = this.wireY(u, game) + 2 * s, dead = game.stolen.some((q) => Math.abs(q - u) <= GAP / 2), n = i % COLORS.length;
      if (!dead) {
        const power = 0.36 + 0.1 * Math.sin(clock * 2 + i) + this.lift(u, game) * 0.22, r = (15 + this.lift(u, game) * 10) * s;
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = clamp(power);
        c.drawImage(this.glow[n], x - r, y + 8 * s - r, r * 2, r * 2);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      lamp(c, x, y, dead ? '#55426b' : COLORS[n], s);
    }
    for (const p of game.pulses) {
      const x = this.toX(p.x), y = this.wireY(p.x, game);
      c.beginPath(); c.moveTo(x + p.dir * 15 * s, y); c.lineTo(x - p.dir * 3 * s, y - 9 * s); c.lineTo(x - p.dir * 3 * s, y + 9 * s); c.closePath();
      c.strokeStyle = INK; c.lineWidth = 5 * s; c.stroke();
      c.fillStyle = '#ffffff'; c.fill();
    }
  }

  bird(b, game, clock) {
    const { c } = this, { s } = this.g, k = clamp(b.age / RULE.land), e = 1 - (1 - k) ** 2;
    const x = this.toX(b.x) + (1 - e) * 120 * s * (b.id % 2 ? 1 : -1), y = this.wireY(b.x, game) - (1 - e) * 230 * s;
    c.save();
    c.translate(x, y);
    if (b.kind === 'tit') tit(c, s, { awake: k < 1 || this.lift(b.x, game) > 0.3, breath: Math.sin(clock * 2.4 + b.id), flap: k < 1 ? clock * 30 : 0 });
    else {
      const peck = k < 1 ? 0 : Math.max(0, Math.sin(clock * (7 + b.eat * 9) + b.id)) ** 2;
      if (b.dir > 0) c.scale(-1, 1);
      crow(c, s, { big: b.kind === 'big', peck, flap: k < 1 ? clock * 26 : 0, scared: this.lift(b.x, game) > 0.3 });
    }
    c.restore();
    if (b.kind !== 'tit' && b.sat && b.stay < 30) {
      const top = y - (b.kind === 'big' ? 72 : 56) * s, left = 1 - b.eat, r = 9 * s;
      c.fillStyle = INK;
      c.beginPath(); c.arc(x, top, r + 3 * s, 0, 7); c.fill();
      c.fillStyle = left < 0.35 ? (Math.sin(clock * 18) > 0 ? '#ffffff' : RED) : GOLD;
      c.beginPath(); c.moveTo(x, top); c.arc(x, top, r, -Math.PI / 2, -Math.PI / 2 + 6.283 * left); c.fill();
    }
    if (b.kind === 'big' && b.hp === 1) for (let i = 0; i < 3; i++) {
      const a = clock * 5 + i * 2.1;
      c.fillStyle = GOLD;
      c.beginPath(); c.arc(x - 9 * s + Math.cos(a) * 18 * s, y - 50 * s + Math.sin(a) * 5 * s, 3 * s, 0, 7); c.fill();
    }
  }

  effects(dt) {
    const { c } = this, { s, H } = this.g;
    for (const r of this.rings) {
      r.age += dt;
      const k = r.age / 0.35;
      if (k > 1) continue;
      c.strokeStyle = r.color; c.globalAlpha = 1 - k; c.lineWidth = (r.hit ? 9 : 4) * (1 - k) * s;
      c.beginPath(); c.arc(r.x, r.y, (12 + k * (r.hit ? 64 : 26)) * s, 0, 7); c.stroke();
    }
    c.globalAlpha = 1;
    this.rings = this.rings.filter((r) => r.age < 0.35);
    for (const b of this.bits) {
      b.age += dt; b.vy += 420 * s * dt; b.vx *= 1 - dt * 2; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 6;
      c.fillStyle = b.color; c.globalAlpha = clamp((b.life - b.age) * 4);
      c.beginPath(); c.ellipse(b.x, b.y, b.r * 1.8, b.r * 0.8, b.a, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const f of this.flying) {
      f.age += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.spin * dt;
      if (f.kind !== 'thief' && f.kind !== 'tit') f.vy += 980 * s * dt;
      c.save();
      c.translate(f.x, f.y - 14 * s);
      if (f.kind === 'thief') { crow(c, s, { flap: f.age * 28, bulb: f.color }); }
      else if (f.kind === 'tit') { c.rotate(Math.sin(f.age * 9) * 0.2); tit(c, s, { awake: true, flap: f.age * 32 }); }
      else { c.rotate(f.a); c.translate(0, 14 * s); crow(c, s, { big: f.kind === 'big', flap: f.age * 34 + 1, scared: true }); }
      c.restore();
    }
    this.flying = this.flying.filter((f) => f.y < H + 90 * s && f.y > -260 * s && f.age < 4);
    for (const n of this.notes) {
      n.age += dt;
      c.globalAlpha = clamp((0.95 - n.age) * 4);
      this.text(n.text, n.x, n.y - n.age * 46 * s, n.size * (1 + 0.5 * clamp(1 - n.age * 9)), n.color);
    }
    c.globalAlpha = 1;
    this.notes = this.notes.filter((n) => n.age < 0.95);
  }

  finger(x, y, down) {
    const { c } = this, { s } = this.g, q = (down ? 0 : 12) * s;
    c.strokeStyle = '#ffffff'; c.lineWidth = 4 * s; c.globalAlpha = down ? 1 : 0.35;
    c.beginPath(); c.arc(x, y, (down ? 20 : 13) * s, 0, 7); c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = '#ffd3b0'; c.strokeStyle = INK; c.lineWidth = 3.5 * s;
    c.beginPath(); c.roundRect(x - 9 * s, y + q - 4 * s, 18 * s, 46 * s, 9 * s); c.fill(); c.stroke();
    c.fillStyle = '#fff1e4';
    c.beginPath(); c.roundRect(x - 5 * s, y + q, 10 * s, 11 * s, 5 * s); c.fill();
  }

  hud(game, clock) {
    const { s, cx } = this.g, top = 40 * s;
    for (let i = 0; i < RULE.hearts; i++) heart(this.c, cx - 160 * s + i * 30 * s, top, 11 * s, i < game.hearts ? RED : '#3b2b5c');
    this.text(`까마귀 ${game.launched}`, cx + 172 * s, top, 27, CREAM, 'right');
    const c = this.c, w = 344 * s;
    c.fillStyle = '#3b2b5c'; c.beginPath(); c.roundRect(cx - w / 2, top + 24 * s, w, 7 * s, 4 * s); c.fill();
    if (game.done) { c.fillStyle = GOLD; c.beginPath(); c.roundRect(cx - w / 2, top + 24 * s, w * game.done / RULE.total, 7 * s, 4 * s); c.fill(); }
    const first = game.sent === 1 && game.birds.find((b) => b.kind !== 'tit' && b.sat);
    if (first) {
      const down = clock % 1 < 0.35;
      for (const d of [-48, 48]) this.finger(this.toX(first.x + d), this.wireY(first.x + d, game) + 34 * s, down);
      this.text('두 엄지로 양쪽을 같이 톡!', cx, this.g.y + 142 * s, 27, '#ffffff');
    }
  }

  title(clock, game, app) {
    const t = app.demo;
    if (t > 0.9 && t < 1.75) for (const u of [64, 160]) this.finger(this.toX(u), this.wireY(u, game) + 34 * this.g.s, t > 1.4);
    const { s, cx, H } = this.g;
    this.text('까마귀 튕기기', cx, H * 0.17, 58, GOLD, 'center', 10);
    this.text('두 물결이 만나는 자리가 튀어 오른다', cx, H * 0.17 + 54 * s, 22, '#ffffff', 'center', 5);
    this.text('까마귀만 날리고, 자는 새는 지켜 주자', cx, H * 0.17 + 84 * s, 22, '#ffffff', 'center', 5);
    if (clock % 1.2 < 0.85) this.text('눌러서 시작', cx, H * 0.8, 34, CREAM, 'center', 8);
  }

  result(game, app) {
    const { s, cx, H, W } = this.g, win = game.state === 'clear', c = this.c, k = clamp(app.age * 4);
    c.fillStyle = '#2a1c3f'; c.globalAlpha = 0.45 * k; c.fillRect(-20, -20, W + 40, H + 40); c.globalAlpha = 1;
    this.text(win ? (game.lost ? '줄을 지켰다!' : '하나도 안 잃었다!') : '줄이 털렸다', cx, H * 0.2, 50 + 16 * (1 - k), win ? GOLD : '#ff9a80', 'center', 9);
    this.text(`날린 까마귀 ${game.launched} / ${RULE.total}`, cx, H * 0.2 + 58 * s, 30, '#ffffff');
    this.text(app.record ? '새 기록!' : `최고 ${app.best}`, cx, H * 0.2 + 96 * s, 23, app.record ? GOLD : CREAM);
    if (app.age > AGAIN) this.text('눌러서 다시', cx, H * 0.8, 34, CREAM, 'center', 8);
  }
}

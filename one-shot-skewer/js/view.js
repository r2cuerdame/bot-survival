import { RULE } from './core.js';
import { INK, cat, food, heart } from './food.js';

const CREAM = '#fff3d6', GOLD = '#ffd34d', RED = '#ff5240', clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const AGAIN = 1.2;
const won = (n) => n.toLocaleString('en-US') + '원';

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.clear();
    this.resize();
  }

  clear() {
    this.flying = [];
    this.bits = [];
    this.notes = [];
    this.thief = [];
    this.shake = 0;
    this.pop = 0;
  }

  resize() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), s = Math.min(W / 380, H / 690);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const low = H - 142 * s, high = 176 * s, gap = Math.min(96 * s, (low - high) / (RULE.lanes - 1)), mid = (low + high) / 2;
    this.g = { W, H, dpr, s, cx: W / 2, left: W / 2 - 180 * s, gap, low: mid + gap * (RULE.lanes - 1) / 2 };
    this.back = document.createElement('canvas');
    this.back.width = this.canvas.width;
    this.back.height = this.canvas.height;
    this.paint(this.back.getContext('2d'));
  }

  toLine(px) { return (px - this.g.left) / this.g.s; }
  toX(u) { return this.g.left + u * this.g.s; }
  laneY(i) { return this.g.low - i * this.g.gap; }

  paint(c) {
    const { W, H, dpr, s, cx, gap } = this.g;
    c.scale(dpr, dpr);
    const wall = c.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#1d1430'); wall.addColorStop(0.3, '#4a1f3a'); wall.addColorStop(1, '#7a2c2c');
    c.fillStyle = wall; c.fillRect(0, 0, W, H);
    const light = c.createRadialGradient(cx, H * 0.45, 0, cx, H * 0.45, Math.max(W, H) * 0.6);
    light.addColorStop(0, '#ffb45a88'); light.addColorStop(1, '#ffb45a00');
    c.fillStyle = light; c.fillRect(0, 0, W, H);
    const top = this.laneY(RULE.lanes - 1) - 56 * s, w = 46 * s;
    for (let i = -Math.ceil(cx / w) - 1; i * w < W; i++) {
      const x = cx + i * w;
      c.fillStyle = i % 2 ? '#fff0d8' : '#e8412f';
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w, top - 14 * s); c.arc(x + w / 2, top - 14 * s, w / 2, 0, Math.PI); c.closePath(); c.fill();
    }
    const shade = c.createLinearGradient(0, 0, 0, top);
    shade.addColorStop(0, '#1d1430f2'); shade.addColorStop(0.75, '#1d1430b8'); shade.addColorStop(1, '#1d143000');
    c.fillStyle = shade; c.fillRect(0, 0, W, top + 12 * s);
    for (let i = 0; i < RULE.lanes; i++) {
      const y = this.laneY(i) + 27 * s;
      c.fillStyle = '#00000038'; c.fillRect(0, y + 12 * s, W, 9 * s);
      c.fillStyle = '#c98243'; c.fillRect(0, y, W, 12 * s);
      c.fillStyle = '#eeb06a'; c.fillRect(0, y, W, 4 * s);
      c.fillStyle = '#8a4f28'; c.fillRect(0, y + 10 * s, W, 3 * s);
      c.fillStyle = i % 2 ? '#ffffff12' : '#ffffff08'; c.fillRect(0, y - gap + 21 * s, W, gap - 21 * s);
    }
    const y = this.g.low + 62 * s;
    c.fillStyle = '#2a1820'; c.fillRect(0, y, W, H - y);
    c.fillStyle = '#4b2c34'; c.fillRect(0, y, W, 6 * s);
  }

  note(text, x, y, color, size) {
    const { s, W } = this.g, wide = size * s * text.length * 0.46;
    this.notes = this.notes.filter((n) => Math.abs(n.y - y) > 40 * s);
    this.notes.push({ text, x: clamp(x, wide + 8, Math.max(wide + 8, W - wide - 8)), y, color, size, age: 0 });
  }

  burst(x, y, n, colors, power) {
    const { s } = this.g;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (0.4 + Math.random()) * power * s;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.4 * s, color: colors[i % colors.length], r: (2 + Math.random() * 3) * s, age: 0, life: 0.35 + Math.random() * 0.35 });
    }
  }

  serve(got, x) { this.flying.push({ type: 'done', got, x: this.toX(x), y: this.laneY(2), vx: 0, vy: 0, a: 0, spin: 0, age: 0 }); }

  scatter(got, x) {
    const { s } = this.g;
    got.forEach((kind, i) => this.flying.push({ type: 'food', kind, x: this.toX(x), y: this.laneY(i), vx: (i % 2 ? 1 : -1) * (90 + Math.random() * 120) * s, vy: -(260 + Math.random() * 180) * s, a: 0, spin: (i % 2 ? 1 : -1) * 8, age: 0 }));
    for (const d of [-1, 1]) this.flying.push({ type: 'stick', x: this.toX(x), y: this.laneY(d > 0 ? 3 : 1), vx: d * 130 * s, vy: -240 * s, a: 0, spin: d * 7, age: 0 });
  }

  steal(lane, u, dir) { this.thief.push({ lane, x: this.toX(u), dir, age: 0 }); }

  text(t, x, y, size, color, align = 'center', edge = 6) {
    const { c } = this, { s } = this.g;
    c.font = `${size * s}px Jua, sans-serif`;
    c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (edge) { c.lineWidth = edge * s; c.strokeStyle = INK; c.strokeText(t, x, y); }
    c.fillStyle = color; c.fillText(t, x, y);
  }

  stick(x, tip, end) {
    const { c } = this, { s } = this.g;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, tip); c.lineTo(x, end);
    c.strokeStyle = INK; c.lineWidth = 9 * s; c.stroke();
    c.strokeStyle = '#ffdf9e'; c.lineWidth = 4.5 * s; c.stroke();
  }

  piece(kind, x, y, size, a, opt) {
    const { c } = this, { s } = this.g;
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s * size, s * size); food(c, kind, opt); c.restore();
  }

  draw(game, scene, dt, clock, app) {
    const { c } = this, { W, H, dpr, s } = this.g;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.back, 0, 0);
    this.shake = Math.max(0, this.shake - dt * 3.4);
    this.pop = Math.max(0, this.pop - dt * 4);
    c.setTransform(dpr, 0, 0, dpr, Math.sin(clock * 70) * this.shake * 6 * dpr, Math.cos(clock * 83) * this.shake * 6 * dpr);
    this.guide(app, game, clock);
    this.crowd(game, clock, app);
    this.posts();
    this.shot(game);
    this.effects(dt, clock);
    if (scene === 'play') this.hud(game, clock, app);
    if (scene === 'title') this.title(clock);
    if (scene === 'over') this.result(game, app);
  }

  posts() {
    const { c } = this, { W, H, s, left } = this.g, edge = left - 24 * s, top = 176 * s;
    if (edge < 20 * s) return;
    c.fillStyle = '#2a1820'; c.fillRect(-20, top, edge + 20, H); c.fillRect(W - edge, top, edge + 20, H);
    c.fillStyle = '#8a4f28'; c.fillRect(edge - 12 * s, top, 12 * s, H); c.fillRect(W - edge, top, 12 * s, H);
  }

  guide(app, game, clock) {
    if (app.aim === null || game.shot) return;
    const { c } = this, { s, H } = this.g, x = this.toX(app.aim), top = this.laneY(RULE.lanes - 1) - 34 * s, ready = game.wait <= 0;
    c.fillStyle = ready ? '#fff3b033' : '#ffffff14'; c.fillRect(x - 19 * s, top, 38 * s, this.g.low - top + 30 * s);
    c.setLineDash([9 * s, 9 * s]); c.lineDashOffset = clock * 90 * s;
    c.strokeStyle = ready ? '#ffffff' : '#ffffff66'; c.lineWidth = 3 * s;
    c.beginPath(); c.moveTo(x, this.g.low + 40 * s); c.lineTo(x, top); c.stroke();
    c.setLineDash([]);
    this.stick(x, this.g.low + 54 * s, H + 30 * s);
  }

  crowd(game, clock, app) {
    const { c } = this, { s } = this.g;
    game.lanes.forEach((lane, i) => {
      const y = this.laneY(i), beat = clock * (7 + lane.speed * 0.13);
      for (const o of lane.items) {
        const x = this.toX(o.x), run = beat + o.id * 1.7, hop = Math.abs(Math.sin(run)) * 3 * s;
        if (o.kind === 'cat') { c.save(); c.translate(x, y - hop * 0.3); c.scale(s * 1.12, s * 1.12); cat(c, { run, dir: lane.dir }); c.restore(); continue; }
        const near = app.aim !== null && !game.shot && Math.abs(o.x - app.aim) < RULE.half;
        this.piece(o.kind, x, y - hop, near ? 1.16 : 1.04, lane.dir * 0.1 + Math.sin(run) * 0.05, { run, scared: near, dir: lane.dir });
      }
    });
  }

  shot(game) {
    const { shot } = game;
    if (!shot) return;
    const { H, gap, s } = this.g, x = this.toX(shot.x), tip = this.laneY(shot.t / RULE.fly - 1) - 26 * s;
    this.stick(x, tip, Math.min(H + 30 * s, tip + gap * 4.6));
    shot.got.forEach((o, i) => this.piece(o.kind ?? o, x, this.laneY(shot.where?.[i] ?? i) - 3 * s, 1.18, 0, { dead: true, legs: true }));
  }

  effects(dt, clock) {
    const { c } = this, { s, H, W } = this.g;
    for (const t of this.thief) {
      t.age += dt; t.x += t.dir * 330 * s * dt;
      c.save(); c.translate(t.x, this.laneY(t.lane) - Math.abs(Math.sin(t.age * 16)) * 9 * s); c.scale(s * 1.2, s * 1.2); cat(c, { run: t.age * 30, dir: t.dir, stick: 1 }); c.restore();
    }
    this.thief = this.thief.filter((t) => t.x > -90 * s && t.x < W + 90 * s);
    for (const b of this.bits) {
      b.age += dt; b.vy += 600 * s * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.fillStyle = b.color; c.globalAlpha = clamp((b.life - b.age) * 6);
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const f of this.flying) {
      f.age += dt;
      if (f.type === 'done') {
        const k = clamp((f.age - 0.34) / 0.3), n = f.got.length, q = 34 * s * (1 + 0.25 * clamp(1 - f.age * 6));
        const x = f.x + (this.g.cx - f.x) * k * k, y = f.y + (52 * s - f.y) * k * k, z = 1.16 - 0.8 * k;
        c.save(); c.translate(x, y); c.rotate(k * 1.2 + Math.sin(clock * 30) * 0.03 * (1 - k)); c.scale(z, z);
        this.stick(0, -(n / 2) * q - 20 * s, (n / 2) * q + 52 * s);
        f.got.forEach((kind, i) => this.piece(kind, 0, ((n - 1) / 2 - i) * q, 1, 0, { dead: true, legs: false }));
        c.restore();
        continue;
      }
      f.vy += 1100 * s * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.spin * dt;
      if (f.type === 'food') this.piece(f.kind, f.x, f.y, 1.05, f.a, { scared: true, run: f.age * 30 });
      else { c.save(); c.translate(f.x, f.y); c.rotate(f.a); this.stick(0, -50 * s, 50 * s); c.restore(); }
    }
    this.flying = this.flying.filter((f) => (f.type === 'done' ? f.age < 0.64 : f.y < H + 90 * s));
    for (const n of this.notes) {
      n.age += dt;
      c.globalAlpha = clamp((0.95 - n.age) * 4);
      this.text(n.text, n.x, n.y - n.age * 40 * s, n.size * (1 + 0.5 * clamp(1 - n.age * 9)), n.color, 'center', 7);
    }
    c.globalAlpha = 1;
    this.notes = this.notes.filter((n) => n.age < 0.95);
  }

  hud(game, clock, app) {
    const { c } = this, { s, cx, H } = this.g, w = 344 * s, hurry = game.time < 10;
    for (let i = 0; i < RULE.hearts; i++) heart(c, cx - 158 * s + i * 29 * s, 36 * s, 11 * s, i < game.hearts ? RED : '#4a3350');
    this.text(won(game.money), cx, 37 * s, 31 * (1 + this.pop * 0.35), GOLD);
    this.text(String(Math.ceil(game.time)), cx + 170 * s, 37 * s, hurry && clock % 0.5 < 0.25 ? 36 : 30, hurry ? '#ff8a70' : CREAM, 'right');
    c.fillStyle = '#3a2440'; c.beginPath(); c.roundRect(cx - w / 2, 60 * s, w, 12 * s, 6 * s); c.fill();
    const k = clamp(game.money / RULE.goal);
    if (k) { c.fillStyle = GOLD; c.beginPath(); c.roundRect(cx - w / 2, 60 * s, Math.max(12 * s, w * k), 12 * s, 6 * s); c.fill(); }
    this.text(`목표 ${won(RULE.goal)}`, cx + w / 2, 86 * s, 16, CREAM, 'right', 4);
    this.prices(H - 26 * s);
    if (app.shots < 2 && !game.shot) this.text(app.aim === null ? '꾹 누르고 줄 맞추기' : '손을 떼면 쏙!', cx, this.laneY(0) + 88 * s - 24 * s, 25, '#ffffff', 'center', 7);
  }

  prices(y) {
    const { s, cx } = this.g;
    for (let n = 2; n <= 5; n++) this.text(`${n}개 ${RULE.price[n].toLocaleString('en-US')}`, cx + (n - 3.5) * 88 * s, y, 16.5, n === 5 ? GOLD : CREAM, 'center', 4);
  }

  title(clock) {
    const { c } = this, { s, cx, H, W } = this.g, y = H * 0.17;
    c.fillStyle = '#1d1430'; c.globalAlpha = 0.72; c.fillRect(-20, -20, W + 40, y + 122 * s); c.globalAlpha = 1;
    this.text('한 방 꼬치', cx, y - 18 * s, 66, GOLD, 'center', 11);
    ['meat', 'leek', 'meat', 'leek'].forEach((kind, i) => this.piece(kind, cx + (i - 1.5) * 43 * s, y + 46 * s, 0.9, 0, { legs: false, run: 0 }));
    this.text('닭, 파, 닭, 파! 번갈아 한 번에 꿰기', cx, y + 92 * s, 22, '#ffffff', 'center', 5);
    if (clock % 1.2 < 0.85) this.text('눌러서 시작', cx, H - 58 * s, 34, CREAM, 'center', 8);
  }

  result(game, app) {
    const { c } = this, { s, cx, H, W } = this.g, win = game.state === 'clear', k = clamp(app.age * 4), y = H * 0.27;
    c.fillStyle = '#1d1430'; c.globalAlpha = 0.72 * k; c.fillRect(-20, -20, W + 40, H + 40); c.globalAlpha = 1;
    this.text(win ? '완판!' : game.hearts > 0 ? '문 닫을 시간' : '꼬치가 동났다', cx, y, 54 + 18 * (1 - k), win ? GOLD : '#ff9a80', 'center', 10);
    this.text(won(game.money), cx, y + 66 * s, 42, '#ffffff', 'center', 8);
    this.text(win ? `${Math.ceil(game.time)}초 남기고 성공` : `목표까지 ${won(Math.max(0, RULE.goal - game.money))}`, cx, y + 110 * s, 23, CREAM);
    this.text(`꼬치 ${game.sold}자루, 가장 긴 것 ${game.best}개`, cx, y + 146 * s, 22, CREAM);
    this.text(app.record ? '새 기록!' : `최고 ${won(app.best)}`, cx, y + 182 * s, 23, app.record ? GOLD : CREAM);
    if (app.age > AGAIN) this.text('눌러서 다시', cx, H * 0.8, 34, CREAM, 'center', 8);
  }
}

import { COATS, cat } from './cat.js';
import { RULE } from './core.js';

const INK = '#2b2140', CREAM = '#fff4dc', GOLD = '#ffd95a', RED = '#ef5b5b', DEEP = '#c93f4e', ICE = '#8fd3ff';
export const AGAIN = 1.2;
const UNIT = 0.75, REST = 322, EDGE = 450, TOP = REST + 30 - RULE.need * UNIT, LEFT = 32, RIGHT = 358;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.resize();
  }

  reset(game) {
    this.show = 0;
    this.coat = game.night;
    this.cats = game.cats.map(() => ({ slid: 0, cross: 0 }));
    this.notes = [];
    this.bits = [];
    this.fall = 0;
    this.warm = 0;
    this.shake = 0;
    this.jerk = 0;
  }

  resize() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), s = Math.min(W / 390, H / 640);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.g = { W, H, dpr, s, ox: W / 2 - 195 * s, oy: (H - 640 * s) * 0.5 };
    this.back = document.createElement('canvas');
    this.back.width = this.canvas.width;
    this.back.height = this.canvas.height;
    this.paint(this.back.getContext('2d'));
  }

  toUnit(px) { return px / this.g.s / UNIT; }

  paint(c) {
    const { W, H, dpr, s, ox, oy } = this.g, up = -oy / s - 2, wide = ox / s + 2, low = (H - oy) / s + 2;
    c.setTransform(dpr * s, 0, 0, dpr * s, ox * dpr, oy * dpr);
    c.fillStyle = '#232a52'; c.fillRect(-wide, up, 390 + wide * 2, low - up);
    c.fillStyle = '#2a3260';
    for (let x = -wide - (wide % 30); x < 390 + wide; x += 30) c.fillRect(x, up, 15, 400 - up);
    c.fillStyle = '#4a3350'; c.fillRect(-wide, 400, 390 + wide * 2, low - 400);
    c.strokeStyle = '#3a2843'; c.lineWidth = 3;
    for (let y = 428; y < low; y += 34) { c.beginPath(); c.moveTo(-wide, y); c.lineTo(390 + wide, y); c.stroke(); }
    c.fillStyle = '#1a143055'; c.beginPath(); c.ellipse(195, 482, 192, 26, 0, 0, 7); c.fill();
    c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 5;
    c.fillStyle = '#9a6544'; c.beginPath(); c.roundRect(14, 82, 362, 80, [38, 38, 8, 8]); c.fill(); c.stroke();
    c.fillStyle = '#b67c55'; c.beginPath(); c.roundRect(30, 96, 330, 50, [26, 26, 6, 6]); c.fill();
    c.fillStyle = '#80513a'; for (const x of [24, 340]) { c.beginPath(); c.roundRect(x, 456, 26, 44, 6); c.fill(); c.stroke(); }
    c.fillStyle = '#e8ecfa'; c.beginPath(); c.roundRect(20, 128, 350, EDGE - 118, 16); c.fill(); c.stroke();
    c.fillStyle = '#c6cde8'; c.beginPath(); c.roundRect(22, EDGE - 4, 346, 26, [0, 0, 14, 14]); c.fill();
    c.fillStyle = '#9a6544'; c.beginPath(); c.roundRect(14, EDGE + 18, 362, 18, 7); c.fill(); c.stroke();
    for (const x of [48, 208]) { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(x, 134, 134, 46, 20); c.fill(); c.lineWidth = 4; c.stroke(); }
  }

  text(t, x, y, size, color, align = 'center', edge = 7) {
    const { c } = this;
    c.font = `${size}px Jua, sans-serif`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    if (edge) { c.lineWidth = edge; c.strokeStyle = INK; c.strokeText(t, x, y); }
    c.fillStyle = color;
    c.fillText(t, x, y);
  }

  note(text, x, y, color, size) {
    this.notes = this.notes.filter((n) => Math.abs(n.y - y) > 40);
    this.notes.push({ text, x, y, color, size, age: 0 });
  }

  burst(x, y, n, colors) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = 60 + Math.random() * 170;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: 3 + Math.random() * 4, color: colors[i % colors.length], age: 0 });
    }
  }

  place(cat, i) {
    return { x: 195 + cat.x * 1.06, y: REST + (this.cats[i]?.slid ?? cat.slid) * UNIT };
  }

  react(e, game) {
    if (e.name === 'begin') { this.show = 0; this.coat = game.night; this.cats = game.cats.map(() => ({ slid: 0, cross: 0 })); }
    if (e.name === 'tug') {
      this.jerk = 1;
      if (e.share < 0.15) { this.note('쏙!', 195, 246, GOLD, 46); this.burst(195, EDGE, 10, [GOLD, '#ffffff', RED]); }
      else {
        this.shake = e.share;
        this.note(e.share > 0.55 ? '질질…' : '조금 딸려 왔다', 195, 246, '#ffb4a6', 32);
        game.cats.forEach((c, i) => { if (!c.free && this.cats[i]) this.cats[i].cross = 0.8; });
      }
    }
    if (e.name === 'free' && game.cats[e.id]) { const p = this.place(game.cats[e.id], e.id); this.burst(p.x, p.y, 16, [GOLD, '#ffffff']); }
    if (e.name === 'night') this.note('이불 확보!', 195, 246, GOLD, 50);
    if (e.name === 'fall') { this.fall = 0.001; this.shake = 1; }
  }

  draw(game, scene, dt, clock, app) {
    const { c } = this, { dpr, s, ox, oy } = this.g;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.jerk = Math.max(0, this.jerk - dt * 5);
    this.show += (game.pulled - this.show) * Math.min(1, dt * 34);
    if (this.fall) this.fall += dt;
    const cold = scene === 'title' ? 0.5 : 1 - clamp(game.left / RULE.nights[Math.min(game.night, RULE.nights.length - 1)].time);
    const done = game.state === 'rest' || game.state === 'clear', goal = done ? 1 : clamp(this.show / (RULE.need + 60)) * 0.8;
    this.warm += (goal - this.warm) * Math.min(1, dt * 8);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.back, 0, 0);
    c.setTransform(dpr * s, 0, 0, dpr * s, (ox + Math.sin(clock * 71) * this.shake * 6 * s) * dpr, (oy + Math.cos(clock * 83) * this.shake * 5 * s) * dpr);
    this.blanket(game, done, clock);
    this.me(game, cold, done, clock);
    game.cats.forEach((k, i) => {
      const v = this.cats[i] ??= { slid: 0, cross: 0 };
      v.slid += (k.slid - v.slid) * Math.min(1, dt * 34);
      v.cross = Math.max(0, v.cross - dt);
      const p = this.place(k, i), down = game.why === 'fall' && k.slid >= RULE.edge;
      let { x, y } = p, turn = 0;
      if (down) { const f = clamp(this.fall / 0.5); y += f * f * 74; turn = Math.sin(f * 3.14) * 0.5; }
      if (game.state === 'clear') { const f = clamp(app.age * 1.3 - i * 0.18); x += (195 + (i - 1) * 78 - x) * f; y += (532 - y) * f - Math.sin(f * 3.14) * 120; }
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      cat(c, k.size, COATS[(i + this.coat) % 3], { puff: down ? 0.3 : game.light(k), mood: down ? 'awake' : v.cross > 0 ? 'cross' : 'sleep', clock: clock + i });
      c.restore();
      if (!down && !k.free && k.slid > RULE.edge * 0.55 && clock % 0.4 < 0.26) this.text('!', x + 40, y - 50, 40, RED);
    });
    this.effects(dt);
    if (scene === 'play') this.hud(game, cold, clock);
    if (scene === 'title') this.title(app, clock);
    if (scene === 'over') this.result(game, app);
  }

  blanket(game, done, clock) {
    const { c } = this, top = TOP + this.show * UNIT;
    c.lineJoin = 'round';
    c.save();
    c.beginPath(); c.rect(LEFT - 8, 100, RIGHT - LEFT + 16, EDGE + 62 - 100); c.clip();
    if (top < EDGE + 40) {
      const wave = Math.sin(clock * 38) * this.jerk * 4;
      c.fillStyle = RED;
      c.beginPath(); c.roundRect(LEFT, top, RIGHT - LEFT, 700, 14); c.fill();
      c.save(); c.clip();
      c.fillStyle = DEEP;
      for (let y = top + 34; y < EDGE + 70; y += 44) c.fillRect(LEFT, y + wave, RIGHT - LEFT, 18);
      c.globalAlpha = 0.55;
      for (let x = LEFT + 16; x < RIGHT; x += 54) c.fillRect(x, top, 20, 700);
      c.globalAlpha = 1;
      c.fillStyle = '#ffe9d2'; c.fillRect(LEFT, top, RIGHT - LEFT, 13);
      c.fillStyle = '#2b214055'; c.fillRect(LEFT, EDGE, RIGHT - LEFT, 70);
      c.restore();
      c.strokeStyle = INK; c.lineWidth = 4;
      c.beginPath(); c.roundRect(LEFT, top, RIGHT - LEFT, 700, 14); c.stroke();
    }
    c.restore();
  }

  me(game, cold, done, clock) {
    const { c } = this, k = this.warm, frozen = game.why === 'cold', shiver = done ? 0 : (0.6 + cold * 2.4) * Math.sin(clock * 46), x = 195 + (frozen ? 0 : shiver), y = 566;
    c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 4;
    const wide = 78 + k * 92, high = 40 + k * 46;
    c.fillStyle = RED;
    c.beginPath(); c.moveTo(195 - wide, 660); c.quadraticCurveTo(195 - wide, y - high, 195, y - high - 12); c.quadraticCurveTo(195 + wide, y - high, 195 + wide, 660); c.closePath(); c.fill();
    c.save(); c.clip(); c.fillStyle = DEEP; for (let q = -200; q < 220; q += 48) c.fillRect(195 + q, 440, 18, 230); c.restore();
    c.stroke();
    const skin = mix([112, 178, 255], [255, 206, 170], clamp(done ? 1 : 1.1 - cold * 1.3 + k * 0.2));
    c.fillStyle = skin;
    c.beginPath(); c.ellipse(x, y, 40, 36, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#3b2a4c';
    c.beginPath(); c.moveTo(x - 40, y - 4); c.quadraticCurveTo(x - 38, y - 44, x, y - 42); c.quadraticCurveTo(x + 38, y - 44, x + 40, y - 4); c.quadraticCurveTo(x + 20, y - 24, x + 6, y - 20); c.quadraticCurveTo(x - 20, y - 18, x - 40, y - 4); c.fill();
    c.strokeStyle = INK; c.lineWidth = 3.4; c.lineCap = 'round';
    for (const m of [-1, 1]) {
      c.beginPath();
      if (done) c.arc(x + m * 15, y + 5, 6, Math.PI + 0.3, -0.3);
      else { c.moveTo(x + m * 21, y - 1); c.lineTo(x + m * 10, y + 4); c.lineTo(x + m * 20, y + 8); }
      c.stroke();
    }
    c.beginPath();
    if (done) c.arc(x, y + 14, 7, 0.2, Math.PI - 0.2);
    else for (let i = 0; i < 6; i++) c.lineTo(x - 10 + i * 4, y + 20 + (i % 2 ? -3 : 3));
    c.stroke();
    if (!done) for (const m of [-1, 1]) { c.fillStyle = skin; c.beginPath(); c.ellipse(195 + m * 64, 508 + this.jerk * 12, 14, 12, 0, 0, 7); c.fill(); c.lineWidth = 3.6; c.stroke(); }
    if (frozen) {
      c.fillStyle = '#a9e0ff88'; c.strokeStyle = '#ffffff'; c.lineWidth = 4;
      c.beginPath(); c.roundRect(130, 506, 130, 118, 14); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(146, 548); c.lineTo(172, 522); c.moveTo(146, 566); c.lineTo(188, 524); c.stroke();
    }
  }

  effects(dt) {
    const { c } = this;
    for (const b of this.bits) {
      b.age += dt; b.vy += 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      c.fillStyle = b.color; c.globalAlpha = clamp((0.8 - b.age) * 4);
      c.beginPath(); c.arc(b.x, b.y, b.r, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.age < 0.8);
    for (const n of this.notes) {
      n.age += dt;
      c.globalAlpha = clamp((0.9 - n.age) * 4);
      this.text(n.text, n.x, n.y - n.age * 34, n.size * (1 + 0.5 * clamp(1 - n.age * 9)), n.color);
    }
    c.globalAlpha = 1;
    this.notes = this.notes.filter((n) => n.age < 0.9);
  }

  hud(game, cold, clock) {
    const { c } = this, n = Math.min(game.night + 1, RULE.nights.length);
    this.text(`${n}번째 밤`, 24, 40, 28, CREAM, 'left');
    c.fillStyle = INK; c.beginPath(); c.roundRect(152, 28, 216, 24, 12); c.fill();
    const w = 208 * (1 - cold), hot = cold > 0.7;
    if (w > 16) { c.fillStyle = hot ? (clock % 0.3 < 0.15 ? '#ffffff' : ICE) : '#ff9d4d'; c.beginPath(); c.roundRect(156, 32, w, 16, 8); c.fill(); }
    this.text('체온', 260, 40, 17, '#ffffff', 'center', 4);
    if (game.night === 0 && game.state === 'play') {
      const go = game.light(game.cats[0]) > RULE.high;
      if (!this.notes.length) this.text(go ? '지금 확!' : '배가 빵빵해질 때까지 기다려', 195, 214, go ? 40 : 25, go ? GOLD : '#ffffff');
      this.arrow(go);
    }
  }

  arrow(go) {
    const { c } = this, y = go ? 414 : 400;
    c.fillStyle = go ? GOLD : '#ffffff66'; c.strokeStyle = INK; c.lineWidth = 4;
    c.beginPath(); c.moveTo(332, y); c.lineTo(332, y + 34); c.lineTo(322, y + 34); c.lineTo(341, y + 56); c.lineTo(360, y + 34); c.lineTo(350, y + 34); c.lineTo(350, y); c.closePath(); c.fill(); c.stroke();
  }

  title(app, clock) {
    this.text('이불 뺏기', 195, 48, 62, GOLD, 'center', 11);
    this.text('배가 빵빵할 때 이불을 아래로 확!', 195, 100, 23, '#ffffff');
    this.arrow(app.pose !== undefined && app.pose < 0.4);
    if (clock % 1.2 < 0.85) this.text('눌러서 시작', 195, 627, 30, CREAM, 'center', 9);
  }

  result(game, app) {
    const win = game.state === 'clear', { why } = game, k = 1 + 0.3 * clamp(1 - app.age * 5);
    if (app.age < 0.45 && !win) return;
    this.text(win ? '이불을 되찾았다!' : why === 'fall' ? '냐아앙!! 깼다' : '꽁꽁 얼었다', 195, 48, 46 * k, win ? GOLD : '#ffb4a6', 'center', 10);
    this.text(win ? '…고양이도 따라왔다' : `${game.night}밤 성공 · ${app.record ? '새 기록!' : `최고 ${app.best}밤`}`, 195, 98, 26, app.record ? GOLD : '#ffffff');
    if (app.age > AGAIN) this.text('눌러서 다시', 195, 224, 36, CREAM, 'center', 9);
  }
}

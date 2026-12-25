import { ITEMS } from './core.js';
import { HEIGHT, drawItem } from './items.js';

const INK = '#1b1430', CREAM = '#fff6df', RED = '#f2553d', GOLD = '#ffcf4a';
const COAT = '#e9a92c', FOLD = '#c98618', SKIN = '#f3b58c', HAT = '#2f6b5b';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v) => 1 - (1 - clamp(v)) ** 2;
export const wonText = (n) => n.toLocaleString('ko-KR') + '원';

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.turn = 0;
    this.lift = 0;
    this.sneeze = 0;
    this.peek = 1;
    this.notes = [];
    this.resize();
  }

  resize() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    const s = Math.min(W / 390, H / 720), cx = W / 2;
    this.g = { W, H, dpr, s, cx, headY: H * 0.335, shoulder: H * 0.335 + 56 * s, px: cx + 30 * s, slot: H * 0.625, wall: cx + 160 * s, mid: W < 520 * s ? (cx + 160 * s) / 2 : cx, tray: H - 104 * s };
    this.back = document.createElement('canvas');
    this.back.width = this.canvas.width;
    this.back.height = this.canvas.height;
    this.paintStreet(this.back.getContext('2d'));
  }

  paintStreet(c) {
    const { W, H, dpr, s, cx, tray } = this.g;
    c.scale(dpr, dpr);
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#14283d');
    sky.addColorStop(0.55, '#2c5a68');
    sky.addColorStop(1, '#3f7a78');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    let k = 7;
    const r = () => ((k = (k * 48271) % 2147483647) / 2147483647);
    const road = H * 0.7;
    for (let x = cx - 900 * s; x < cx + 900 * s;) {
      const w = (70 + r() * 60) * s, top = H * (0.2 + r() * 0.2);
      c.fillStyle = r() < 0.5 ? '#1c3a50' : '#21455a';
      c.fillRect(x, top, w + 1, road - top);
      for (let y = top + 16 * s; y < road - 60 * s; y += 34 * s) for (let q = x + 12 * s; q < x + w - 18 * s; q += 26 * s) {
        c.fillStyle = r() < 0.36 ? '#f7c667' : '#17303f';
        c.fillRect(q, y, 12 * s, 17 * s);
      }
      x += w;
    }
    c.fillStyle = '#28485a';
    c.fillRect(0, road, W, H - road);
    c.fillStyle = '#345b6b';
    c.fillRect(0, road, W, 9 * s);
    c.strokeStyle = '#1e3a4b';
    c.lineWidth = 2 * s;
    for (let i = -14; i <= 14; i++) {
      c.beginPath();
      c.moveTo(cx + i * 46 * s, road + 9 * s);
      c.lineTo(cx + i * 96 * s, H);
      c.stroke();
    }
    const lx = cx - 158 * s, ly = H * 0.3, glow = c.createRadialGradient(lx, ly, 4, lx, ly, 190 * s);
    glow.addColorStop(0, 'rgba(255,222,140,.75)');
    glow.addColorStop(0.3, 'rgba(255,207,110,.28)');
    glow.addColorStop(1, 'rgba(255,207,110,0)');
    c.fillStyle = INK;
    c.fillRect(lx - 4 * s, ly, 8 * s, tray - ly);
    c.fillStyle = glow;
    c.fillRect(lx - 190 * s, ly - 190 * s, 380 * s, 380 * s);
    c.fillStyle = '#ffe9a8';
    c.strokeStyle = INK;
    c.lineWidth = 4 * s;
    c.beginPath();
    c.roundRect(lx - 14 * s, ly - 26 * s, 28 * s, 38 * s, 8 * s);
    c.fill();
    c.stroke();
  }

  note(text, x, y, color = CREAM, size = 24) {
    this.notes.push({ text, x, y, color, size, age: 0 });
  }

  text(str, x, y, size, color = CREAM, edge = 6, max = 0) {
    const { c } = this;
    c.font = `${size}px Jua`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (max) {
      const w = c.measureText(str).width;
      if (w > max) c.font = `${size * max / w}px Jua`;
    }
    c.lineJoin = 'round';
    c.lineWidth = edge;
    c.strokeStyle = INK;
    if (edge) c.strokeText(str, x, y);
    c.fillStyle = color;
    c.fillText(str, x, y);
  }

  blob(fill, draw, width = 4) {
    const { c } = this, { s } = this.g;
    c.beginPath();
    draw(c);
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.lineWidth = width * s;
    c.strokeStyle = INK;
    c.stroke();
  }

  pose(game, dt) {
    const m = game.mode, quick = 1 - Math.exp(-dt * 26), soft = 1 - Math.exp(-dt * 14);
    const goal = game.state === 'caught' || game.state === 'clear' ? 1 : { nose: 0.4, look: 1 }[m] ?? 0;
    this.turn += (goal - this.turn) * (goal > this.turn ? quick : soft);
    this.lift += ((['lift', 'nose'].includes(m) ? 1 : 0) - this.lift) * quick;
    this.sneeze += ((m === 'feint' ? 1 : 0) - this.sneeze) * quick;
    const hide = game.state === 'play' && (m === 'look' || m === 'nose');
    this.peek += ((hide ? 0 : 1) - this.peek) * soft;
  }

  man(game, t) {
    const { c } = this, { s, cx, headY, shoulder, H } = this.g;
    const up = this.lift * 11 * s, sway = Math.sin(t * 1.7) * 1.6 * s, R = 60 * s;
    const top = shoulder - up;
    c.lineJoin = 'round';
    c.save();
    c.translate(cx - 98 * s, shoulder + 74 * s + Math.sin(t * 2.3) * 2 * s);
    c.rotate(-0.12);
    this.blob('#efe6d2', () => c.rect(-74 * s, -62 * s, 96 * s, 118 * s));
    c.fillStyle = '#8d8a92';
    for (let i = 0; i < 6; i++) c.fillRect(-64 * s, (-34 + i * 14) * s, (i % 3 === 2 ? 26 : 44) * s, 5 * s);
    c.fillRect(-64 * s, -52 * s, 48 * s, 11 * s);
    c.restore();
    this.blob(COAT, () => {
      c.moveTo(cx - 34 * s, top - 8 * s);
      c.quadraticCurveTo(cx - 104 * s, top, cx - 118 * s, top + 60 * s);
      c.lineTo(cx - 140 * s, H + 20);
      c.lineTo(cx + 142 * s, H + 20);
      c.lineTo(cx + 118 * s, top + 60 * s);
      c.quadraticCurveTo(cx + 104 * s, top, cx + 34 * s, top - 8 * s);
      c.closePath();
    }, 5);
    c.strokeStyle = FOLD;
    c.lineWidth = 5 * s;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(cx - 82 * s, top + 74 * s);
    c.quadraticCurveTo(cx - 92 * s, top + 160 * s, cx - 100 * s, H * 0.8);
    c.moveTo(cx + 96 * s, top + 66 * s);
    c.quadraticCurveTo(cx + 102 * s, top + 120 * s, cx + 104 * s, H * 0.56);
    c.moveTo(cx - 30 * s, H * 0.76);
    c.lineTo(cx - 32 * s, H);
    c.stroke();
    this.blob(FOLD, () => c.roundRect(cx - 62 * s, top + 92 * s, 124 * s, 20 * s, 8 * s));
    for (const x of [-46, 46]) this.blob(INK, () => c.arc(cx + x * s, top + 102 * s, 4 * s, 0, 7), 1);

    const caught = game.state === 'caught', happy = game.state === 'clear';
    const hop = this.lift * 9 * s, puff = this.sneeze * Math.abs(Math.sin(t * 13)) * 9 * s;
    c.save();
    c.translate(cx + sway, headY - up * 0.7 + puff);
    c.rotate(-this.sneeze * 0.3 + this.turn * 0.03);
    if (caught) c.scale(1.18, 1.18);
    this.blob(SKIN, () => c.rect(-20 * s, R * 0.6, 40 * s, 30 * s));
    const th = this.turn * Math.PI, at = (a, r = 1) => ({ x: Math.sin(th + a) * R * r, z: -Math.cos(th + a) });
    for (const a of [-Math.PI / 2, Math.PI / 2]) {
      const e = at(a);
      if (e.z < 0.3) this.blob(SKIN, () => c.ellipse(e.x * 1.05, 6 * s, 11 * s, 16 * s, 0, 0, 7));
    }
    const nose = at(0, 1.26);
    const drawNose = () => this.blob(RED, () => c.ellipse(nose.x, 9 * s, 17 * s, 15 * s, 0, 0, 7));
    if (nose.z < 0.5 && this.turn > 0.2) drawNose();
    this.blob(SKIN, () => c.arc(0, 0, R, 0, 7));
    c.save();
    c.beginPath();
    c.arc(0, 0, R - 2 * s, 0, 7);
    c.clip();
    c.fillStyle = '#5a3327';
    const hair = at(Math.PI, 1);
    if (hair.z > -0.2) {
      c.beginPath();
      c.ellipse(hair.x * 0.9, -4 * s, R * (0.55 + 0.55 * clamp(hair.z)), 42 * s, 0, 0, 7);
      c.fill();
    }
    for (const side of [-1, 1]) {
      const e = at(side * 0.42);
      if (e.z < 0.05) continue;
      const wide = (caught ? 21 : 16) * s;
      this.blob('#fff', () => c.ellipse(e.x, -7 * s, wide * Math.sqrt(e.z), wide * (happy ? 0.95 : 1.1), 0, 0, 7), 3);
      this.blob(INK, () => c.arc(e.x + (happy ? -2 : 4) * s, 0, (caught ? 4 : 6.5) * s, 0, 7), 1);
      c.lineWidth = 6 * s;
      c.beginPath();
      c.moveTo(e.x - 14 * s * e.z, (-29 - (happy ? 6 : 0) + (happy ? 0 : side * (e.x > 0 ? -4 : 4))) * s);
      c.lineTo(e.x + 14 * s * e.z, (-29 - (happy ? 6 : 0) - (happy ? 0 : side * (e.x > 0 ? -4 : 4))) * s);
      c.stroke();
    }
    c.restore();
    for (const a of [-Math.PI / 2, Math.PI / 2]) {
      const e = at(a);
      if (e.z >= 0.3) this.blob(SKIN, () => c.ellipse(e.x, 6 * s, 11 * s, 16 * s, 0, 0, 7));
    }
    if (nose.z >= 0.5) {
      this.blob('#5a3327', () => {
        c.moveTo(nose.x, 20 * s);
        c.quadraticCurveTo(nose.x - 34 * s, 16 * s, nose.x - 36 * s, 34 * s);
        c.quadraticCurveTo(nose.x - 14 * s, 38 * s, nose.x, 28 * s);
        c.quadraticCurveTo(nose.x + 14 * s, 38 * s, nose.x + 36 * s, 34 * s);
        c.quadraticCurveTo(nose.x + 34 * s, 16 * s, nose.x, 20 * s);
      }, 3);
      drawNose();
      if (caught || happy) this.blob('#7c2030', () => c.ellipse(nose.x, 45 * s, (happy ? 13 : 9) * s, (happy ? 7 : 10) * s, 0, 0, 7), 3);
    }
    const hat = -33 * s - hop - (caught ? 26 * s : 0);
    this.blob(HAT, () => {
      c.moveTo(-46 * s, hat);
      c.bezierCurveTo(-46 * s, hat - 58 * s, 46 * s, hat - 58 * s, 46 * s, hat);
      c.closePath();
    });
    this.blob(INK, () => c.rect(-46 * s, hat - 12 * s, 92 * s, 10 * s), 1);
    this.blob(HAT, () => c.ellipse(0, hat, 78 * s, 12 * s, 0, 0, 7));
    c.restore();
    if (this.sneeze > 0.3) {
      c.globalAlpha = clamp(this.sneeze);
      for (const [x, y, r] of [[-92, 6, 13], [-112, -8, 9], [-110, 18, 8]]) this.blob('#dff1ee', () => c.arc(cx + x * s, headY + y * s, r * s, 0, 7), 3);
      this.text('에취', cx - 124 * s, headY - 38 * s, 26 * s, '#dff1ee', 6 * s);
      c.globalAlpha = 1;
    }
  }

  pocket(game, t) {
    const { c } = this, { s, px, slot } = this.g, n = game.index, w = (56 + n * 2.4) * s;
    this.blob('#4d2f12', () => c.ellipse(px, slot, w, 13 * s, 0, 0, 7));
    const inside = ITEMS.slice(0, n).slice(-4);
    inside.forEach((item, i) => {
      const x = px + (i - (inside.length - 1) / 2) * 25 * s, out = item.id === 'goose' ? 52 : 20 + (i % 2) * 6;
      drawItem(c, item.id, x, slot - out * s + Math.sin(t * 3 + i) * 1.2 * s, 0.62 * s, t, (i - 1.5) * 0.12);
    });
  }

  patch(game) {
    const { c } = this, { s, px, slot } = this.g, n = game.index, w = (56 + n * 2.4) * s, h = (96 + n * 3) * s;
    this.blob('#f3bd48', () => {
      c.moveTo(px - w, slot);
      c.quadraticCurveTo(px, slot + 22 * s, px + w, slot);
      c.quadraticCurveTo(px + w + n * 2.6 * s, slot + h * 0.6, px + w * 0.82, slot + h);
      c.quadraticCurveTo(px, slot + h + (8 + n * 2) * s, px - w * 0.82, slot + h);
      c.quadraticCurveTo(px - w - n * 2.6 * s, slot + h * 0.6, px - w, slot);
      c.closePath();
    }, 5);
    c.setLineDash([9 * s, 7 * s]);
    c.lineWidth = 3 * s;
    c.strokeStyle = FOLD;
    c.beginPath();
    c.moveTo(px - w + 10 * s, slot + 17 * s);
    c.quadraticCurveTo(px, slot + 36 * s, px + w - 10 * s, slot + 17 * s);
    c.stroke();
    c.setLineDash([]);
  }

  grip(game) {
    const { s, px, slot, wall } = this.g, item = game.item ?? ITEMS.at(-1);
    const k = ease(game.hand), size = HEIGHT[item.id] * 0.86 * s, home = slot - size - 12 * s;
    const deep = game.fill * (size + 4 * s);
    return { x: wall + 74 * s + (px - wall - 74 * s) * k, y: home + deep + (game.empty ? size * 0.8 : 0) * k, item, size };
  }

  arm(game, t) {
    const { c } = this, { s, wall } = this.g;
    if (game.hand <= 0 || game.state === 'clear') return;
    const p = this.grip(game), jig = game.fill > 0 ? Math.sin(t * 34) * 1.4 * s : 0;
    const x = p.x + jig, y = p.y, sx = wall + 130 * s, sy = y - 26 * s;
    const line = () => { c.beginPath(); c.moveTo(x + 22 * s, y - 14 * s); c.quadraticCurveTo(wall, y - 44 * s, sx, sy); };
    c.lineCap = 'butt';
    c.strokeStyle = INK;
    c.lineWidth = 42 * s;
    line();
    c.stroke();
    c.strokeStyle = CREAM;
    c.lineWidth = 33 * s;
    line();
    c.stroke();
    c.strokeStyle = '#3b2f5c';
    c.setLineDash([12 * s, 12 * s]);
    line();
    c.stroke();
    c.setLineDash([]);
    this.blob('#ffffff', () => c.roundRect(x - 2 * s, y - 34 * s, 40 * s, 36 * s, 14 * s));
    for (const [dx, dy] of [[-13, -10], [-9, 1], [3, 7]]) this.blob('#ffffff', () => c.ellipse(x + dx * s, y + dy * s, 13 * s, 8 * s, 0.5, 0, 7), 3.5);
  }

  held(game, t) {
    if (game.hand <= 0 || game.empty) return;
    const { s } = this.g, p = this.grip(game);
    drawItem(this.c, p.item.id, p.x, p.y, 0.86 * s, t, game.fill > 0 ? Math.sin(t * 30) * 0.03 : (1 - game.hand) * 0.35);
  }

  corner(t) {
    const { c } = this, { s, W, H, wall, slot } = this.g;
    const x = wall + (26 - this.peek * 26) * s + Math.sin(t * 2.1) * 1.5 * s, y = slot - 150 * s;
    this.blob(SKIN, () => c.arc(x + 12 * s, y, 32 * s, 0, 7));
    c.fillStyle = INK;
    c.beginPath();
    c.arc(x + 12 * s, y - 4 * s, 33 * s, Math.PI, 0);
    c.fill();
    c.fillRect(x - 21 * s, y - 6 * s, 60 * s, 16 * s);
    this.blob('#fff', () => c.ellipse(x - 6 * s, y + 2 * s, 7 * s, 8 * s, 0, 0, 7), 2);
    c.fillStyle = INK;
    c.beginPath();
    c.arc(x - 9 * s, y + 3 * s, 3.4 * s, 0, 7);
    c.fill();
    c.fillStyle = '#8c4a4f';
    c.fillRect(wall, 0, W - wall, H);
    c.fillStyle = '#a45c5c';
    for (let r = 0, y0 = 0; y0 < H; r++, y0 += 26 * s) for (let q = wall - (r % 2) * 24 * s; q < W; q += 50 * s) {
      const a = Math.max(wall, q + 2 * s), b = Math.min(W, q + 48 * s);
      if (b > a) c.fillRect(a, y0 + 2 * s, b - a, 22 * s);
    }
    c.fillStyle = INK;
    c.fillRect(wall - 3 * s, 0, 5 * s, H);
  }

  tray(game, t) {
    const { c } = this, { s, W, H, cx, tray } = this.g;
    c.fillStyle = '#c23f3a';
    c.beginPath();
    c.moveTo(0, tray + 6 * s);
    for (let x = 0; x <= W; x += 26 * s) c.quadraticCurveTo(x + 13 * s, tray - 5 * s, x + 26 * s, tray + 6 * s);
    c.lineTo(W + 40, H);
    c.lineTo(0, H);
    c.fill();
    c.lineWidth = 5 * s;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = '#e2685a';
    for (let y = tray + 24 * s, r = 0; y < H; y += 22 * s, r++) for (let x = (r % 2) * 17 * s; x < W; x += 34 * s) { c.beginPath(); c.arc(x, y, 4 * s, 0, 7); c.fill(); }
    const gap = 53 * s;
    ITEMS.forEach((item, i) => {
      const x = cx + (i - 3) * gap, now = i === game.index && game.state !== 'clear', k = (now ? 0.62 : 0.42) * s, y = tray + 40 * s - HEIGHT[item.id] * k / 2;
      if (i < game.index) {
        c.lineCap = 'round';
        c.strokeStyle = CREAM;
        c.lineWidth = 6 * s;
        c.beginPath();
        c.moveTo(x - 10 * s, tray + 40 * s);
        c.lineTo(x - 2 * s, tray + 49 * s);
        c.lineTo(x + 12 * s, tray + 29 * s);
        c.stroke();
        return;
      }
      if (now) {
        c.fillStyle = 'rgba(27,20,48,.42)';
        c.beginPath();
        c.roundRect(x - 27 * s, tray + 4 * s, 54 * s, 74 * s, 14 * s);
        c.fill();
      }
      const gone = now && game.hand > 0 && !game.empty;
      c.globalAlpha = gone ? 0.35 : 1;
      drawItem(c, item.id, x, y + (now ? Math.sin(t * 5) * 2 * s : 0), k, t);
      c.globalAlpha = 1;
    });
    if (game.item) this.text(`${game.item.name}  ${wonText(game.item.won)}`, cx, tray + 88 * s, 18 * s, CREAM, 5 * s);
  }

  tram(game) {
    const { c } = this, { s, W, wall } = this.g, y = 26 * s, k = clamp(game.time / game.rule.limit), end = wall - 30 * s, start = 34 * s;
    c.strokeStyle = INK;
    c.lineWidth = 3 * s;
    c.beginPath();
    c.moveTo(0, y - 12 * s);
    c.lineTo(W, y - 12 * s);
    c.stroke();
    c.strokeStyle = 'rgba(255,246,223,.35)';
    c.lineWidth = 5 * s;
    c.beginPath();
    c.moveTo(start, y + 24 * s);
    c.lineTo(end, y + 24 * s);
    c.stroke();
    this.blob(CREAM, () => c.arc(end, y + 24 * s, 7 * s, 0, 7), 3);
    const x = start + (end - start - 22 * s) * k, late = game.rule.limit - game.time < 10;
    const shake = late && game.state === 'play' ? Math.sin(game.time * 40) * 1.5 * s : 0;
    this.blob(late ? RED : '#58c4c0', () => c.roundRect(x - 24 * s, y - 4 * s + shake, 48 * s, 26 * s, 7 * s));
    c.fillStyle = '#ffe9a8';
    for (const q of [-17, -5, 7]) c.fillRect(x + q * s, y + 2 * s + shake, 9 * s, 9 * s);
  }

  draw(game, scene, dt, t, info) {
    const { c } = this, { dpr, W, H, s, cx, px, slot, headY, tray, wall } = this.g;
    this.pose(game, dt);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.back, 0, 0);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.man(game, t);
    this.pocket(game, t);
    this.held(game, t);
    this.patch(game);
    this.arm(game, t);
    this.corner(t);
    this.tray(game, t);
    if (scene === 'title') {
      this.text('거꾸로 소매치기', this.g.mid, 62 * s, 48 * s, GOLD, 11 * s, Math.min(wall - 34 * s, 330 * s));
      this.text('훔친 물건, 몰래 돌려놓기', this.g.mid, 104 * s, 21 * s, CREAM, 6 * s);
      const b = Math.sin(t * 4) * 4 * s;
      c.strokeStyle = CREAM;
      c.lineWidth = 4 * s;
      c.setLineDash([10 * s, 8 * s]);
      c.beginPath();
      c.ellipse(px, slot + 4 * s, 68 * s + b, 26 * s + b * 0.5, 0, 0, 7);
      c.stroke();
      c.setLineDash([]);
      this.text('꾹 누르면 넣고, 떼면 숨기', cx - 14 * s, tray - 57 * s, 22 * s, CREAM, 7 * s);
      this.text('코가 보이면 떼!', cx - 14 * s, tray - 25 * s, 27 * s, '#ff9a80', 8 * s);
      return;
    }
    this.tram(game);
    if (game.state === 'play' && game.mode === 'nose' && info.looks <= 2) this.text('떼!', cx + 118 * s, headY - 40 * s, 40 * s, RED, 10 * s);
    for (const n of this.notes) {
      n.age += dt;
      c.globalAlpha = clamp((1.1 - n.age) * 3);
      this.text(n.text, n.x, n.y - ease(n.age) * 40 * s, n.size * s, n.color, 7 * s);
    }
    c.globalAlpha = 1;
    this.notes = this.notes.filter((n) => n.age < 1.1);
    if (scene !== 'over') return;
    const age = info.age, caught = game.state === 'caught', clear = game.state === 'clear';
    if (caught && age < 0.18) { c.fillStyle = `rgba(242,85,61,${0.5 - age * 2.7})`; c.fillRect(0, 0, W, H); }
    const pop = 1 + 0.35 * clamp(1 - age * 6), mid = cx - 14 * s;
    this.text(clear ? '전부 돌려놨다!' : caught ? '들켰다!' : '전차가 와 버렸다', this.g.mid, 92 * s, (clear ? 44 : 50) * s * pop, clear ? GOLD : RED, 11 * s, Math.min(wall - 34 * s, 330 * s));
    const y = slot + 34 * s;
    c.fillStyle = 'rgba(27,20,48,.86)';
    c.beginPath();
    c.roundRect(cx - 160 * s, y, 292 * s, 108 * s, 18 * s);
    c.fill();
    if (clear) this.text(`${game.time.toFixed(1)}초${info.record ? '  새 기록!' : info.best && info.best < game.time ? `  최고 ${info.best.toFixed(1)}초` : ''}`, mid, y + 26 * s, 25 * s, CREAM, 0, 270 * s);
    else this.text(`물건 ${game.index}/${ITEMS.length}  ${wonText(game.won)}`, mid, y + 26 * s, 24 * s, CREAM, 0, 270 * s);
    const line = clear ? `아슬아슬 ${game.close}번` : caught ? '손이 나와 있었다' : `남은 물건 ${ITEMS.length - game.index}개`;
    this.text(line, mid, y + 54 * s, 18 * s, '#a9d6d2', 0, 270 * s);
    if (age > 0.35) this.text(clear ? '눌러서 한 판 더' : '눌러서 바로 다시', mid, y + 84 * s, 24 * s, GOLD, 0, 270 * s);
  }
}

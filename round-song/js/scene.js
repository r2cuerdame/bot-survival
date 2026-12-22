import { BAR, JUMP } from './core.js';
import { pitchAt } from './stages.js';

const INK = '#22103a';
const CREAM = '#fff3d6';
const DAY = { sky: '#ffbe3d', orb: '#ffe08a', far: '#fb9a34', mid: '#ee6c2f', near: '#d2452b', soil: '#8f2a2a', cloud: '#fff3d6', edge: '#ffdf9a', log: '#0f7f70', logTop: '#8df0c4' };
const DUSK = { sky: '#7a62cf', orb: '#d9ccff', far: '#6850b8', mid: '#543c9f', near: '#402b83', soil: '#2a1960', cloud: '#e4daff', edge: '#cbbcff', log: '#12a08a', logTop: '#a7ffdb' };
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const back = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
const wrap = (v, n) => ((v % n) + n) % n;

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d', { alpha: false });
    this.bits = [];
    this.fx = [];
    this.shake = 0;
    this.resize();
  }

  resize() {
    const w = innerWidth;
    const h = innerHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    const col = Math.min(w, h * 0.72);
    this.ppb = col * 0.118;
    this.k = this.ppb / 46;
    this.shX = (w - col) / 2 + col * 0.125;
    this.meX = this.shX + this.ppb * BAR;
    this.topY = Math.round(h * 0.465);
    this.lowY = Math.round(h * 0.835);
    this.soilH = Math.round(16 * this.k + 6);
    this.leap = Math.min(104 * this.k, this.topY - 60 - 56 * this.k);
  }

  x(col, t) {
    return this.meX + (col - t) * this.ppb;
  }

  burst(x, y, colors, n, power = 1, life = 0.55) {
    for (let i = 0; i < n; i += 1) {
      const a = -Math.PI * (0.1 + 0.8 * ((i + 0.5) / n));
      const v = (70 + (Math.abs(Math.sin(i * 7.3 + x * 1.7) * 9973) % 1) * 120) * power;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: (2.5 + (i % 3)) * this.k, c: colors[i % colors.length], life, max: life });
    }
  }

  ring(x, y, color, big = 1) {
    this.fx.push({ x, y, color, big, t: 0 });
  }

  hills(p, base, top, dist, t, amp, len, color, seed, beat) {
    const { g, w, k } = this;
    const step = Math.max(8, w / 40);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(-4, base);
    for (let x = -4; x <= w + step; x += step) {
      const u = (x + dist) / (len * k) + seed;
      const y = Math.sin(u) * 0.55 + Math.sin(u * 2.3 + seed) * 0.28 + Math.sin(u * 0.41 + 2) * 0.3;
      g.lineTo(x, base - top - amp * k * (0.6 + y * 0.5) * (1 + beat));
    }
    g.lineTo(w + step, base);
    g.fill();
  }

  trees(base, dist, color, trunk, gap, size, beat) {
    const { g, w } = this;
    const first = Math.floor(dist / gap) - 1;
    for (let i = first; i * gap - dist < w + gap; i += 1) {
      const j = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const x = i * gap - dist + j * gap * 0.5;
      const s = size * (0.7 + j * 0.6);
      g.fillStyle = trunk;
      g.fillRect(x - s * 0.05, base - s * 0.6, s * 0.1, s * 0.6);
      g.fillStyle = color;
      g.beginPath();
      if (i % 2) g.ellipse(x, base - s * 0.85, s * 0.34, s * 0.46 * (1 + beat), 0, 0, TAU);
      else {
        g.moveTo(x - s * 0.36, base - s * 0.34);
        g.quadraticCurveTo(x, base - s * (2 + beat * 2), x + s * 0.36, base - s * 0.34);
      }
      g.fill();
    }
  }

  world(p, top, base, scroll, pulse, orbX) {
    const { g, w, k } = this;
    const tall = base - top;
    g.save();
    g.beginPath();
    g.rect(0, top, w, tall);
    g.clip();
    g.fillStyle = p.sky;
    g.fillRect(0, top, w, tall);
    g.fillStyle = p.orb;
    g.globalAlpha = 0.45;
    g.beginPath();
    g.arc(orbX, base - tall * 0.5, tall * 0.36 * (1 + pulse * 0.06), 0, TAU);
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(orbX, base - tall * 0.5, tall * 0.27 * (1 + pulse * 0.03), 0, TAU);
    g.fill();
    this.hills(p, base, tall * 0.2, scroll * 0.18, 0, 70, 74, p.far, 1.4, pulse * 0.03);
    this.trees(base - tall * 0.12, scroll * 0.34, p.mid, p.near, 92 * k, tall * 0.24, pulse * 0.05);
    this.hills(p, base, tall * 0.06, scroll * 0.34, 0, 44, 58, p.mid, 4.2, pulse * 0.04);
    this.hills(p, base, 0, scroll * 0.6, 0, 26, 40, p.near, 2.1, pulse * 0.05);
    g.restore();
  }

  sticker(path, fill, line = CREAM, width = 5) {
    const { g } = this;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = line;
    g.lineWidth = width;
    g.stroke(path);
    g.fillStyle = fill;
    g.fill(path);
  }

  log(o, x, y, p, t) {
    const { g, k } = this;
    const bad = o.doomed && !o.passed;
    g.save();
    g.translate(x + (bad ? Math.sin(t * 46) * 1.6 : 0), y);
    g.scale(k, k);
    const b = new Path2D();
    b.roundRect(-8, -31, 16, 34, [7, 7, 2, 2]);
    this.sticker(b, bad ? '#ff3b4e' : p.log);
    g.fillStyle = bad ? '#ffd0d4' : p.logTop;
    g.beginPath();
    g.ellipse(0, -26, 5.5, 3, 0, 0, TAU);
    g.fill();
    g.fillRect(-4.5, -17, 9, 2.4);
    g.fillRect(-4.5, -10, 6, 2.4);
    g.restore();
    if (bad) this.alarm(x, y - 58 * k, t);
  }

  spike(o, x, y, top, p, t) {
    const { g, k } = this;
    const bad = o.doomed && !o.passed;
    const tip = y - 62 * k;
    const sway = bad ? Math.sin(t * 46) * 1.8 : Math.sin(t * Math.PI + o.col) * 1.2;
    const cy = Math.max(top + 10 * k, tip - 84 * k);
    g.lineCap = 'round';
    g.strokeStyle = CREAM;
    g.lineWidth = 6 * k;
    g.beginPath();
    g.moveTo(x, cy);
    g.lineTo(x + sway, tip - 34 * k);
    g.stroke();
    g.strokeStyle = INK;
    g.lineWidth = 2.6 * k;
    g.stroke();
    g.fillStyle = p.cloud;
    g.beginPath();
    g.ellipse(x, cy, 21 * k, 8 * k, 0, 0, TAU);
    g.ellipse(x - 7 * k, cy - 6 * k, 10 * k, 9 * k, 0, 0, TAU);
    g.ellipse(x + 7 * k, cy - 4 * k, 8 * k, 7 * k, 0, 0, TAU);
    g.fill();
    g.save();
    g.translate(x + sway, tip);
    g.scale(k, k);
    const b = new Path2D();
    b.moveTo(0, 0);
    b.lineTo(6, -15);
    b.lineTo(15, -11);
    b.lineTo(11, -23);
    b.lineTo(19, -31);
    b.lineTo(7, -34);
    b.lineTo(0, -44);
    b.lineTo(-7, -34);
    b.lineTo(-19, -31);
    b.lineTo(-11, -23);
    b.lineTo(-15, -11);
    b.lineTo(-6, -15);
    b.closePath();
    this.sticker(b, bad ? '#ff3b4e' : INK);
    g.fillStyle = bad ? '#ffd0d4' : '#ff5a6b';
    g.beginPath();
    g.arc(0, -25, 4.6, 0, TAU);
    g.fill();
    g.restore();
    if (bad) this.alarm(x, tip + 18 * k, t);
  }

  alarm(x, y, t) {
    const { g, k } = this;
    const s = 1 + Math.sin(t * 18) * 0.12;
    g.save();
    g.translate(x, y);
    g.scale(k * s, k * s);
    g.fillStyle = CREAM;
    g.beginPath();
    g.arc(0, 0, 11, 0, TAU);
    g.fill();
    g.fillStyle = '#e0142c';
    g.fillRect(-2, -7, 4, 8);
    g.fillRect(-2, 3, 4, 4);
    g.restore();
  }

  singer(x, y, height, o) {
    const { g, k } = this;
    const air = height > 0.02;
    const vy = o.u > 0 && o.u < 1 ? 1 - 2 * o.u : 0;
    const land = clamp(1 - o.since / 0.28) * (o.since >= 0 ? 1 : 0);
    const step = air ? 0 : Math.abs(Math.sin(o.t * Math.PI));
    let sy = 1 + Math.abs(vy) * 0.13 * (air ? 1 : 0) - land * 0.2 + step * 0.05;
    if (o.sleep) sy = 0.74 + Math.sin(o.t * 1.4) * 0.03;
    if (o.hit) sy = 0.62;
    g.save();
    g.fillStyle = 'rgba(20,4,40,.28)';
    g.beginPath();
    g.ellipse(x, y + 1, (17 - height * 7) * k, 3.4 * k, 0, 0, TAU);
    g.fill();
    g.translate(x, y - height * this.leap - step * 3 * k);
    g.rotate(o.hit ? -0.5 : (air ? -vy * 0.16 : Math.sin(o.t * Math.PI) * 0.05));
    g.scale(k / Math.sqrt(sy), k * sy);
    const foot = air ? 5 : Math.sin(o.t * Math.PI * 2) * 4;
    g.lineCap = 'round';
    for (const [c, w] of [[o.line, 9], [o.dark, 5]]) {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(-6, -4);
      g.lineTo(-6 - foot * 0.6, -1 + (air ? 3 : 0));
      g.moveTo(6, -4);
      g.lineTo(6 + foot * 0.6, -1 + (air ? 3 : 0));
      g.stroke();
    }
    const b = new Path2D();
    b.moveTo(-17, -5);
    b.quadraticCurveTo(-13, -20, -13, -31);
    b.bezierCurveTo(-13, -51, 13, -51, 13, -31);
    b.quadraticCurveTo(13, -20, 17, -5);
    b.quadraticCurveTo(0, 1, -17, -5);
    b.closePath();
    this.sticker(b, o.body, o.line);
    const tuft = new Path2D();
    tuft.moveTo(-1, -46);
    tuft.quadraticCurveTo(-9 - vy * 5, -58, -15 - vy * 3, -52);
    g.strokeStyle = o.body;
    g.lineWidth = 4;
    g.stroke(tuft);
    g.fillStyle = o.collar;
    g.beginPath();
    g.moveTo(-13.4, -22);
    g.quadraticCurveTo(0, -15, 13.4, -22);
    g.lineTo(14.6, -16);
    g.quadraticCurveTo(0, -7, -14.6, -16);
    g.fill();
    g.fillStyle = o.eye;
    if (o.sleep) {
      g.strokeStyle = o.eye;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(-1, -33, 3, 0.2, Math.PI - 0.2);
      g.moveTo(11, -33);
      g.arc(8, -33, 3, 0.2, Math.PI - 0.2);
      g.stroke();
    } else {
      const e = o.scared ? 4.6 : 3;
      g.beginPath();
      g.ellipse(-1, -34, e, o.hit ? 1 : e * 1.25, 0, 0, TAU);
      g.ellipse(8, -34, e, o.hit ? 1 : e * 1.25, 0, 0, TAU);
      g.fill();
      if (o.scared) {
        g.fillStyle = o.body;
        g.beginPath();
        g.arc(0, -33, 1.7, 0, TAU);
        g.arc(9, -33, 1.7, 0, TAU);
        g.fill();
      }
    }
    const open = o.sleep ? 0 : air || o.sing ? 1 : 0;
    g.fillStyle = o.mouth;
    g.beginPath();
    g.ellipse(4, -26.5, open ? 4 : 2.6, open ? 4.8 : 1, 0, 0, TAU);
    g.fill();
    g.restore();
  }

  note(x, y, size, color, lit) {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    g.lineCap = 'round';
    const draw = (c, extra) => {
      g.fillStyle = c;
      g.strokeStyle = c;
      g.lineWidth = 2.2 + extra;
      g.beginPath();
      g.ellipse(0, 0, 5.4 + extra / 2, 4.1 + extra / 2, -0.35, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(4.6, -1);
      g.lineTo(4.6, -19);
      g.quadraticCurveTo(12, -15, 9.6, -8);
      g.stroke();
    };
    if (lit) draw('#ffffff', 5);
    draw(color, 0);
    g.restore();
  }

  staff(run, t, p) {
    const { g, w, k, lowY } = this;
    const gap = 6.4 * k;
    const y0 = lowY + 12 * k;
    g.fillStyle = p.soil;
    g.fillRect(0, lowY, w, this.h - lowY);
    g.fillStyle = p.edge;
    g.fillRect(0, lowY, w, 4 * k);
    g.strokeStyle = 'rgba(203,188,255,.42)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < 5; i += 1) {
      g.moveTo(0, y0 + i * gap);
      g.lineTo(w, y0 + i * gap);
    }
    g.stroke();
    g.strokeStyle = 'rgba(203,188,255,.8)';
    g.lineWidth = 2;
    g.beginPath();
    for (let b = Math.ceil((t - 6) / BAR); this.x(b * BAR, t) < w + 10; b += 1) {
      const x = this.x(b * BAR - 0.25, t);
      g.moveTo(x, y0);
      g.lineTo(x, y0 + 4 * gap);
    }
    g.stroke();
    for (const s of run.jumps) {
      const x = this.x(s, t);
      if (x < -20 || s > t + 0.02) continue;
      const pitch = pitchAt(run.stage, s) - run.stage.key;
      const y = y0 + 4 * gap - clamp((pitch - 62) / 21) * 4 * gap;
      const pop = back(clamp((t - s) / 0.35));
      const sung = run.stage.echo && t - s >= BAR;
      this.note(x, y, k * 0.95 * pop, sung ? '#ffd45c' : '#ff8a5c', sung && t - s < BAR + 0.5);
    }
  }

  draw(run, t, o) {
    const { g, w, h, k, topY, lowY, meX, shX, ppb, dpr } = this;
    const { stage } = run;
    const pulse = t > -BAR ? (1 - wrap(t, 1)) ** 2 : 0;
    const dt = o.dt;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.shake > 0.2) {
      g.translate(Math.sin(o.ms * 0.09) * this.shake, Math.cos(o.ms * 0.13) * this.shake * 0.7);
      this.shake *= Math.exp(-dt * 9);
    }
    const scroll = (t + 40) * ppb;
    this.world(DAY, 0, topY, scroll, pulse, w * 0.72);
    const roof = topY + this.soilH;
    this.world(DUSK, roof, lowY, scroll - BAR * ppb + 1000, pulse, w * 0.3);
    if (stage.echo) {
      g.fillStyle = 'rgba(255,243,214,.13)';
      g.fillRect(meX - ppb * 0.5, roof, ppb, lowY - roof);
    }
    this.staff(run, t, DUSK);
    g.fillStyle = DAY.soil;
    g.fillRect(-20, topY, w + 40, this.soilH);
    g.fillStyle = DAY.edge;
    g.fillRect(-20, topY, w + 40, 4 * k);

    const pads = (lane, y, color) => {
      g.fillStyle = color;
      for (const i of run.items) {
        if (i.lane !== lane || i.kind !== 'log') continue;
        const x = this.x(i.col, t);
        if (x < meX - ppb * 4.6 || x > w + 20) continue;
        g.beginPath();
        g.moveTo(x - 8 * k, y + 1);
        g.lineTo(x + 8 * k, y + 1);
        g.lineTo(x, y + 10 * k);
        g.fill();
      }
    };
    pads('me', topY, '#fff');
    pads('echo', lowY, '#fff');

    const tm = Math.min(t, run.fail ? run.fail.t : t);
    const last = run.jumps.filter((s) => s <= tm).at(-1) ?? -99;
    if (stage.echo) {
      const age = (tm - last) / 0.55;
      g.strokeStyle = `rgba(255,243,214,${0.5 + 0.5 * clamp(1 - age)})`;
      g.lineWidth = (age < 1 ? 5 - 3 * age : 2) * k;
      g.setLineDash([3 * k, 8 * k]);
      g.lineDashOffset = -t * 22;
      g.beginPath();
      g.moveTo(meX, topY + this.soilH + 6);
      g.lineTo(meX, lowY - 8 * k);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = CREAM;
      g.lineWidth = 2.5 * k;
      g.beginPath();
      g.ellipse(meX, lowY, 15 * k * (1 + pulse * 0.12), 5 * k, 0, 0, TAU);
      g.stroke();
    }

    let threat = null;
    for (const i of run.items) {
      const x = this.x(i.at, t);
      if (x < -40 || x > w + 40) continue;
      const mine = i.lane === 'me';
      const p = mine ? DAY : DUSK;
      const y = mine ? topY : lowY;
      if (i.kind === 'log') this.log(i, x, y, p, t);
      else this.spike(i, x, y, mine ? 52 : roof, p, t);
      if (i.doomed && !i.passed) threat = threat || i;
    }

    const pose = (at) => {
      const s = run.jumps.filter((j) => j <= at).at(-1);
      return s === undefined ? { u: -1, since: -1 } : { u: (at - s) / JUMP, since: at - s - JUMP };
    };
    const hitLane = run.fail?.item.lane;
    const hop = (d) => 4 * wrap(tm + d, 1) * (1 - wrap(tm + d, 1)) * 0.42;
    const eh = o.party ? hop(0.5) : run.echoHeight(tm);
    this.singer(shX, lowY, eh, { t: tm, ...pose(tm - (stage.echo ? BAR : 1e6)), body: '#1b0c38', dark: '#1b0c38', line: '#d9ccff', collar: '#7a62cf', eye: '#fff', mouth: '#ffd45c', sleep: !stage.echo && !o.awake, scared: !!threat && !run.fail, hit: hitLane === 'echo', sing: o.party });
    if (!stage.echo && !o.awake) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 3; i += 1) {
        const u = wrap(o.ms / 2400 + i / 3, 1);
        g.globalAlpha = Math.sin(u * Math.PI);
        g.font = `${(11 + u * 12) * k}px Display`;
        g.fillText('z', shX + (16 + u * 26) * k, lowY - (40 + u * 46) * k);
      }
      g.globalAlpha = 1;
    }
    this.singer(meX, topY, o.party ? hop(0) : run.height(tm), { t: tm, ...pose(tm), body: '#2356e8', dark: '#132f8f', line: CREAM, collar: '#fff', eye: '#fff', mouth: '#ff6b5e', hit: hitLane === 'me', sing: o.party });

    for (const f of this.fx) {
      f.t += dt;
      const u = f.t / 0.5;
      g.globalAlpha = clamp(1 - u);
      g.strokeStyle = f.color;
      g.lineWidth = 5 * k * (1 - u) + 1;
      g.beginPath();
      g.arc(f.x, f.y, (12 + 44 * f.big * (1 - (1 - clamp(u)) ** 3)) * k, 0, TAU);
      g.stroke();
    }
    g.globalAlpha = 1;
    this.fx = this.fx.filter((f) => f.t < 0.5);
    for (const b of this.bits) {
      b.life -= dt;
      b.x += (b.vx - ppb * 0.8) * dt;
      b.y += b.vy * dt;
      b.vy += 520 * dt;
      g.fillStyle = b.c;
      g.globalAlpha = clamp((b.life / b.max) * 1.6);
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.life > 0);

    if (o.count && t < 0 && t >= -BAR) {
      const n = Math.floor(t) + BAR;
      const u = wrap(t, 1);
      g.save();
      g.translate(w / 2, topY * 0.52);
      g.scale(1 + 0.35 * (1 - clamp(u * 4)), 1 + 0.35 * (1 - clamp(u * 4)));
      g.globalAlpha = clamp((1 - u) * 3);
      g.font = `${Math.min(76 * k, h * 0.13)}px Display`;
      g.textAlign = 'center';
      g.lineJoin = 'round';
      g.lineWidth = 12 * k;
      g.strokeStyle = CREAM;
      g.strokeText(['하나', '둘', '셋', '넷'][n], 0, 0);
      g.fillStyle = '#2356e8';
      g.fillText(['하나', '둘', '셋', '넷'][n], 0, 0);
      g.restore();
      g.textAlign = 'left';
    }
  }
}


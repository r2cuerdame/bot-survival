import { BOX, CYCLE, ITEMS, LEFTOVER, LOOT, STRIKES, TUNE, VOICES, windowsFor } from './core.js';

const INK = '#140c26';
const PAPER = '#f3dfb4';
const TINT = { candlestick: '#c3d0ff', glasses: '#4fe3dc', clock: '#ffa63d', musicbox: '#ff5f9a' };
export const STICK = { soft: 30, max: 52 };
const SERIF = 'Hahmlet, serif';

function glyph(g, kind, x, y, s, color) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = 0.16;
  g.lineCap = 'round';
  g.beginPath();
  if (kind === 'clock') {
    g.moveTo(-0.5, -0.62);
    g.lineTo(0, -1);
    g.lineTo(0.5, -0.62);
    g.fill();
    g.fillRect(-0.46, -0.62, 0.92, 0.72);
    g.fillRect(-0.32, 0.1, 0.64, 0.68);
    g.fillRect(-0.48, 0.72, 0.96, 0.18);
    g.fillStyle = color === INK ? TINT.clock : INK;
    g.beginPath();
    g.arc(0, -0.26, 0.25, 0, 6.3);
    g.fill();
    g.fillRect(-0.05, 0.14, 0.1, 0.34);
    g.beginPath();
    g.arc(0, 0.5, 0.13, 0, 6.3);
    g.fill();
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(0, -0.42);
    g.lineTo(0, -0.26);
    g.lineTo(0.13, -0.2);
    g.stroke();
  } else if (kind === 'glasses') {
    for (const x of [-0.42, 0.42]) {
      g.beginPath();
      g.moveTo(x - 0.34, -0.78);
      g.lineTo(x + 0.34, -0.78);
      g.quadraticCurveTo(x + 0.32, 0.08, x, 0.1);
      g.quadraticCurveTo(x - 0.32, 0.08, x - 0.34, -0.78);
      g.fill();
      g.fillRect(x - 0.05, 0, 0.1, 0.7);
      g.fillRect(x - 0.26, 0.66, 0.52, 0.13);
    }
  } else if (kind === 'candlestick') {
    g.fillRect(-0.07, -0.3, 0.14, 0.95);
    g.fillRect(-0.42, 0.62, 0.84, 0.18);
    g.lineWidth = 0.13;
    g.arc(0, -0.3, 0.55, 0, Math.PI);
    g.stroke();
    for (const x of [-0.55, 0, 0.55]) {
      g.fillRect(x - 0.1, -0.62, 0.2, 0.36);
      g.beginPath();
      g.ellipse(x, -0.8, 0.09, 0.16, 0, 0, 6.3);
      g.fill();
    }
  } else {
    g.fillRect(-0.7, 0.1, 1.4, 0.66);
    g.beginPath();
    g.moveTo(-0.7, 0);
    g.lineTo(-0.52, -0.42);
    g.lineTo(0.88, -0.42);
    g.lineTo(0.7, 0);
    g.fill();
    g.beginPath();
    g.ellipse(-0.12, -0.6, 0.15, 0.11, -0.3, 0, 6.3);
    g.fill();
    g.fillRect(-0.02, -0.98, 0.08, 0.4);
    g.fillRect(-0.02, -0.98, 0.28, 0.1);
  }
  g.restore();
}

export class Hud {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.hint = { text: '', t: 0 };
    this.flash = 0;
  }

  resize(w, h) {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    this.w = w;
    this.h = h;
    this.c.width = Math.round(w * d);
    this.c.height = Math.round(h * d);
    this.g.setTransform(d, 0, 0, d, 0, 0);
    const css = getComputedStyle(document.documentElement);
    this.top = parseFloat(css.getPropertyValue('--safe-top')) || 0;
  }

  say(text, seconds = 3.6) {
    this.hint = { text, t: seconds, full: seconds };
  }

  plate(x, y, w, h) {
    const g = this.g;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.6)';
    g.shadowBlur = 14;
    g.shadowOffsetY = 4;
    const brass = g.createLinearGradient(0, y, 0, y + h);
    brass.addColorStop(0, '#f4c873');
    brass.addColorStop(0.45, '#a8692a');
    brass.addColorStop(1, '#5e3416');
    g.fillStyle = brass;
    g.beginPath();
    g.roundRect(x, y, w, h, 10);
    g.fill();
    g.restore();
    g.fillStyle = '#1a0f2c';
    g.beginPath();
    g.roundRect(x + 4, y + 4, w - 8, h - 8, 7);
    g.fill();
  }

  bag(sim, now) {
    const g = this.g;
    const x = 14;
    const y = this.top + 14;
    const cell = Math.min(54, (this.w - 100) / 4);
    this.plate(x, y, cell * 4 + 10, 58);
    LOOT.forEach((s, i) => {
      const cx = x + 5 + cell * (i + 0.5);
      const cy = y + 29;
      const got = sim.stolen.includes(s);
      if (got) {
        const loud = s === 'musicbox' && sim.box !== 'rest';
        const shake = loud ? Math.sin(now * 50) * 1.6 : 0;
        g.fillStyle = TINT[s];
        g.beginPath();
        g.roundRect(cx - cell / 2 + 3, y + 7, cell - 6, 44, 5);
        g.fill();
        glyph(g, s, cx + shake, cy - 6, 12, INK);
      } else {
        g.globalAlpha = 0.5;
        glyph(g, s, cx, cy - 6, 11.5, '#8d7bb0');
        g.globalAlpha = 1;
      }
      g.fillStyle = got ? INK : '#a693bd';
      g.font = `13px Limelight, ${SERIF}`;
      g.textAlign = 'center';
      g.fillText(ITEMS[s].value, cx, y + 47);
    });
  }

  tape(sim) {
    const g = this.g;
    const x = 14;
    const y = this.top + 80;
    const w = Math.min(this.w - 28, 340);
    const h = 46;
    const beat = ((sim.beat % CYCLE) + CYCLE) % CYCLE;
    const left = x + 5;
    const inner = w - 10;
    const px = inner / CYCLE;
    const head = left + px * 1.2;
    const rows = LOOT.filter((k) => ITEMS[k].voice);
    const alive = rows.filter((k) => !sim.stolen.includes(k));
    const rh = (h - 12) / rows.length;
    this.plate(x, y, w, h);
    g.save();
    g.beginPath();
    g.rect(left, y + 5, inner, h - 10);
    g.clip();
    for (let k = -1; k <= 1; k += 1) {
      const off = head + (k * CYCLE - beat) * px;
      g.fillStyle = PAPER;
      for (const [a, b] of windowsFor(sim.stolen)) g.fillRect(off + a * px, y + 5, (b - a) * px + 0.6, h - 10);
      rows.forEach((s, i) => {
        if (!alive.includes(s)) return;
        for (const [a, b] of VOICES[ITEMS[s].voice]) {
          g.fillStyle = TINT[s];
          g.beginPath();
          g.roundRect(off + a * px + 1.5, y + 6 + i * rh + 1, (b - a) * px - 3, rh - 2, 4);
          g.fill();
          glyph(g, s, off + a * px + 11, y + 6 + (i + 0.5) * rh, 4.6, INK);
        }
      });
      if (!alive.length) {
        g.fillStyle = '#8fb0ff';
        for (const [a, b] of LEFTOVER) g.fillRect(off + a * px + 2, y + h / 2 - 4, (b - a) * px - 4, 8);
      }
    }
    g.restore();
    g.fillStyle = sim.music.loud ? '#ffffff' : '#ff3a2e';
    g.fillRect(head - 1.5, y - 1, 3, h + 2);
    g.beginPath();
    g.moveTo(head - 7, y - 4);
    g.lineTo(head + 7, y - 4);
    g.lineTo(head, y + 6);
    g.fill();
  }

  lamps(sim, now) {
    const g = this.g;
    const y = this.top + (sim.level.music ? 144 : 90);
    for (let i = 0; i < STRIKES; i += 1) {
      const x = 28 + i * 25;
      const lit = i < sim.heardCount;
      const age = lit && i === sim.heardCount - 1 ? sim.time - sim.lastStrike : 9;
      const r = 7.5 + Math.max(0, 0.5 - age) * 16;
      if (lit) {
        const a = g.createRadialGradient(x, y, 1, x, y, r * 2.6);
        a.addColorStop(0, 'rgba(255,90,60,.75)');
        a.addColorStop(1, 'rgba(255,58,46,0)');
        g.fillStyle = a;
        g.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
      }
      g.fillStyle = lit ? '#ff5a46' : 'rgba(20,10,34,.8)';
      g.strokeStyle = '#c98f42';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r, 0, 6.3);
      g.fill();
      g.stroke();
      g.fillStyle = '#c98f42';
      g.fillRect(x - 4, y + r, 8, 4);
      if (lit) {
        g.fillStyle = `rgba(255,240,210,${0.7 + 0.3 * Math.sin(now * 9 + i)})`;
        g.beginPath();
        g.arc(x - 1.5, y - 2, 2.6, 0, 6.3);
        g.fill();
      }
    }
  }

  marks(sim, world, now) {
    const g = this.g;
    for (const q of sim.guards) {
      const at = world.project(q.x, 1.95, q.z);
      if (q.mode === 'asleep') {
        g.fillStyle = 'rgba(200,190,255,.7)';
        g.font = `700 12px Limelight, ${SERIF}`;
        g.textAlign = 'center';
        g.fillText('z', at.x + 4 + Math.sin(now * 2) * 2, at.y - ((now * 9) % 14));
        g.fillText('Z', at.x + 11 + Math.sin(now * 2 + 1) * 2, at.y - 8 - ((now * 9 + 6) % 14));
        continue;
      }
      const eye = Math.min(1, q.eye);
      const show = eye > 0.04 ? '!' : q.mode === 'search' || q.ear > 0.12 ? '?' : null;
      if (!show) continue;
      const r = 13 + (show === '!' ? eye * 5 : 0);
      g.fillStyle = 'rgba(20,10,34,.9)';
      g.beginPath();
      g.arc(at.x, at.y - 10, r, 0, 6.3);
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = show === '!' ? '#ff3a2e' : '#ffa63d';
      g.beginPath();
      g.arc(at.x, at.y - 10, r - 1, -1.57, -1.57 + 6.283 * (show === '!' ? eye : q.mode === 'search' ? 1 : Math.min(1, q.ear)));
      g.stroke();
      g.fillStyle = '#fff4dc';
      g.font = `${Math.round(r * 1.35)}px Limelight, ${SERIF}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(show, at.x, at.y - 9);
      g.textBaseline = 'alphabetic';
    }
  }

  pull(sim, world) {
    if (!sim.pull.item) return;
    const g = this.g;
    const p = world.project(sim.player.x, 1.5, sim.player.z);
    const k = sim.pull.t / TUNE.stealTime;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(20,10,34,.85)';
    g.beginPath();
    g.arc(p.x, p.y - 14, 17, 0, 6.3);
    g.stroke();
    g.strokeStyle = TINT[sim.pull.item];
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p.x, p.y - 14, 17, -1.57, -1.57 + 6.283 * k);
    g.stroke();
    glyph(g, sim.pull.item, p.x, p.y - 14, 9, '#fff4dc');
  }

  warn(sim, world, now) {
    if (sim.box === 'rest') return;
    const g = this.g;
    const wind = sim.box === 'wind';
    const p = world.project(sim.player.x, 1.5, sim.player.z);
    const r = 21;
    const x = Math.max(r + 6, Math.min(this.w - r - 6, p.x));
    const y = Math.max(this.top + (sim.level.music ? 190 : 136), p.y - (sim.pull.item ? 62 : 26));
    const left = sim.boxLeft() / BOX[sim.box];
    const pop = !wind ? 2 * Math.sin(now * 30) : left > 0.8 ? 4 : 0;
    g.fillStyle = wind ? 'rgba(20,10,34,.92)' : TINT.musicbox;
    g.beginPath();
    g.arc(x, y, r + pop, 0, 6.3);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = wind ? TINT.musicbox : '#fff4dc';
    g.beginPath();
    g.arc(x, y, r + pop - 2, -1.57, -1.57 + 6.283 * left);
    g.stroke();
    glyph(g, 'musicbox', x + Math.sin(now * 45) * 1.5, y, 10, wind ? '#fff4dc' : INK);
  }

  stick(s) {
    if (!s) return;
    const g = this.g;
    const d = Math.hypot(s.dx, s.dy);
    g.fillStyle = 'rgba(20,10,34,.35)';
    g.beginPath();
    g.arc(s.ox, s.oy, STICK.max, 0, 6.3);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = s.fast ? 'rgba(255,120,70,.9)' : 'rgba(244,200,115,.35)';
    g.stroke();
    g.setLineDash([4, 5]);
    g.strokeStyle = s.fast ? 'rgba(244,200,115,.3)' : 'rgba(244,200,115,.9)';
    g.beginPath();
    g.arc(s.ox, s.oy, STICK.soft, 0, 6.3);
    g.stroke();
    g.setLineDash([]);
    const k = d > STICK.max ? STICK.max / d : 1;
    const [x, y] = [s.ox + s.dx * k, s.oy + s.dy * k];
    g.fillStyle = s.fast ? '#ff8a4a' : 'rgba(244,200,115,.95)';
    g.beginPath();
    g.arc(x, y, s.fast ? 19 : 15, 0, 6.3);
    g.fill();
    if (s.x || s.y) {
      g.font = `700 15px ${SERIF}`;
      g.textAlign = 'center';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(16,8,30,.85)';
      g.strokeText(s.fast ? '뛰기' : '걷기', s.ox, s.oy - STICK.max - 10);
      g.fillText(s.fast ? '뛰기' : '걷기', s.ox, s.oy - STICK.max - 10);
    }
    g.fillStyle = INK;
    g.beginPath();
    g.arc(x, y, 5, 0, 6.3);
    g.fill();
  }

  line(dt) {
    const q = this.hint;
    if (q.t <= 0) return;
    q.t -= dt;
    const g = this.g;
    const a = Math.min(1, q.t * 3, (q.full - q.t) * 6);
    g.globalAlpha = Math.max(0, a);
    const size = this.w < 350 ? 15 : 17;
    g.font = `700 ${size}px ${SERIF}`;
    g.textAlign = 'center';
    const w = g.measureText(q.text).width + 34;
    const y = this.h - Math.max(34, this.h * 0.06);
    g.fillStyle = 'rgba(16,8,30,.88)';
    g.beginPath();
    g.moveTo(this.w / 2 - w / 2, y - size - 5);
    g.lineTo(this.w / 2 + w / 2, y - size - 5);
    g.lineTo(this.w / 2 + w / 2 - 9, y - 5);
    g.lineTo(this.w / 2 + w / 2, y + 12);
    g.lineTo(this.w / 2 - w / 2, y + 12);
    g.lineTo(this.w / 2 - w / 2 + 9, y - 5);
    g.fill();
    g.fillStyle = '#ffe9bd';
    g.fillText(q.text, this.w / 2, y);
    g.globalAlpha = 1;
  }

  edge(sim, mode) {
    const g = this.g;
    const quiet = mode === 'play' && sim.level.music && !sim.music.loud;
    this.flash += ((quiet ? 1 : 0) - this.flash) * 0.25;
    const danger = mode === 'caught' ? 1 : Math.min(1, Math.max(...sim.guards.map((q) => q.eye)));
    const vig = g.createRadialGradient(this.w / 2, this.h * 0.52, this.h * 0.28, this.w / 2, this.h * 0.52, this.h * 0.68);
    vig.addColorStop(0, 'rgba(5,3,16,0)');
    vig.addColorStop(1, `rgba(${Math.round(5 + danger * 130)},3,${16 + Math.round(danger * 8)},${0.42 + this.flash * 0.25 + danger * 0.18})`);
    g.fillStyle = vig;
    g.fillRect(0, 0, this.w, this.h);
  }

  draw(sim, world, dt, now, mode, stick) {
    this.g.clearRect(0, 0, this.w, this.h);
    this.edge(sim, mode);
    if (mode !== 'play') return;
    this.marks(sim, world, now);
    this.pull(sim, world);
    this.warn(sim, world, now);
    this.bag(sim, now);
    if (sim.level.music) this.tape(sim);
    this.lamps(sim, now);
    this.stick(stick);
    this.line(dt);
  }
}

export function haul(canvas, stolen, now) {
  const g = canvas.getContext('2d');
  const s = canvas.width;
  g.clearRect(0, 0, s, s);
  g.save();
  g.translate(s / 2, s / 2);
  g.fillStyle = '#0d0818';
  g.beginPath();
  g.arc(0, 0, s * 0.49, 0, 6.3);
  g.fill();
  g.strokeStyle = '#c98f42';
  g.lineWidth = s * 0.02;
  g.stroke();
  LOOT.forEach((k, i) => {
    const got = stolen.includes(k);
    const a = (i / LOOT.length) * Math.PI * 2 - Math.PI * 0.75;
    const x = Math.cos(a) * s * 0.25;
    const y = Math.sin(a) * s * 0.25;
    g.fillStyle = got ? TINT[k] : '#231a38';
    g.beginPath();
    g.arc(x, y, s * (0.165 + (got ? 0.008 * Math.sin(now * 6 + i) : 0)), 0, 6.3);
    g.fill();
    glyph(g, k, x + (got ? Math.sin(now * 14 + i * 2) * s * 0.004 : 0), y, s * 0.095, got ? INK : '#4a3a68');
  });
  g.restore();
}

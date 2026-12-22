import { CYCLE, LOOT, SPOTS, STEMS, STRIKES, TUNE, WINDOWS, windowsFor } from './core.js';

const INK = '#140c26';
const PAPER = '#f3dfb4';
const TINT = { drums: '#ffa63d', bass: '#ff4d86', lead: '#35cfc9', clock: '#ffe2a8', glasses: '#a9c8ff', parrot: '#7fe05a' };
export const NAME = { clock: '괘종시계', glasses: '유리잔', parrot: '앵무새' };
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
  if (kind === 'drums') {
    g.ellipse(0, -0.15, 0.7, 0.24, 0, 0, 6.3);
    g.fill();
    g.beginPath();
    g.moveTo(-0.7, 0.02);
    g.quadraticCurveTo(0, 0.42, 0.7, 0.02);
    g.lineTo(0.58, 0.55);
    g.quadraticCurveTo(0, 0.9, -0.58, 0.55);
    g.fill();
    g.beginPath();
    g.moveTo(-0.75, -0.85);
    g.lineTo(-0.15, -0.4);
    g.moveTo(0.75, -0.85);
    g.lineTo(0.15, -0.4);
    g.stroke();
  } else if (kind === 'bass') {
    g.moveTo(-0.7, 0.6);
    g.quadraticCurveTo(0.05, 0.4, 0.2, -0.75);
    g.lineTo(0.85, 0.1);
    g.quadraticCurveTo(0, 0.3, -0.55, 0.78);
    g.fill();
    g.beginPath();
    g.ellipse(0.55, -0.35, 0.16, 0.56, -0.65, 0, 6.3);
    g.fill();
  } else if (kind === 'lead') {
    [0.5, 0.85, 1.2, 0.95, 0.6].forEach((h, i) => g.fillRect(-0.72 + i * 0.3, 0.6 - h, 0.2, h));
    g.fillRect(-0.8, 0.66, 1.6, 0.18);
  } else if (kind === 'clock') {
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
  } else {
    g.moveTo(0.1, 0.1);
    g.lineTo(-0.5, 1);
    g.lineTo(-0.12, 1);
    g.lineTo(0.42, 0.4);
    g.fill();
    g.beginPath();
    g.ellipse(0.06, 0.12, 0.36, 0.56, 0.35, 0, 6.3);
    g.fill();
    g.beginPath();
    g.arc(0.24, -0.5, 0.36, 0, 6.3);
    g.fill();
    g.beginPath();
    g.moveTo(0.5, -0.74);
    g.quadraticCurveTo(1.02, -0.62, 0.72, -0.16);
    g.lineTo(0.48, -0.32);
    g.fill();
    g.beginPath();
    g.moveTo(0.1, -0.78);
    g.lineTo(-0.28, -1);
    g.lineTo(-0.1, -0.56);
    g.fill();
    g.fillRect(-0.8, 0.56, 1.6, 0.13);
    g.fillStyle = INK;
    g.beginPath();
    g.arc(0.32, -0.56, 0.09, 0, 6.3);
    g.fill();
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

  tape(sim) {
    const g = this.g;
    const w = Math.min(this.w - 76, 330);
    const x = 14;
    const y = this.top + 12;
    const h = 62;
    const beat = ((sim.beat % CYCLE) + CYCLE) % CYCLE;
    const left = x + 32;
    const inner = w - 40;
    const px = inner / CYCLE;
    const head = left + px * 1.2;
    const loud = sim.cover ? sim.cover.loud : true;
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
    g.save();
    g.beginPath();
    g.rect(left, y + 5, inner, h - 10);
    g.clip();
    const merged = windowsFor(sim.music);
    const rh = (h - 14) / STEMS.length;
    for (let k = -1; k <= 1; k += 1) {
      const off = head + (k * CYCLE - beat) * px;
      g.fillStyle = PAPER;
      for (const [a, b] of merged) g.fillRect(off + a * px, y + 5, (b - a) * px + 0.6, h - 10);
      STEMS.forEach((s, i) => {
        g.fillStyle = TINT[s];
        for (const [a, b] of WINDOWS[s]) {
          g.beginPath();
          g.roundRect(off + a * px + 1.5, y + 7 + i * rh + 1.5, (b - a) * px - 3, rh - 3, 4);
          g.fill();
        }
      });
    }
    g.restore();
    STEMS.forEach((s, i) => glyph(g, s, x + 18, y + 7 + i * rh + rh / 2, 6.6, TINT[s]));
    g.fillStyle = loud ? '#ffffff' : '#ff3a2e';
    g.fillRect(head - 1.5, y - 1, 3, h + 2);
    g.beginPath();
    g.moveTo(head - 7, y - 4);
    g.lineTo(head + 7, y - 4);
    g.lineTo(head, y + 6);
    g.fill();
  }

  lamps(sim, now) {
    const g = this.g;
    const y = this.top + 94;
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
      const show = eye > 0.04 ? '!' : q.mode === 'search' || q.ear > 0.3 ? '?' : null;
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

  names(sim, world) {
    const g = this.g;
    g.font = `700 ${this.w < 350 ? 12 : 13}px ${SERIF}`;
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const s of LOOT) {
      if (sim.stolen.includes(s) || sim.pull.item === s) continue;
      const at = world.project(SPOTS[s].x, 0, SPOTS[s].z + 0.55);
      const half = g.measureText(NAME[s]).width / 2 + 8;
      const x = Math.max(half, Math.min(this.w - half, at.x));
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(16,8,30,.9)';
      g.strokeText(NAME[s], x, at.y + 12);
      g.fillStyle = TINT[s];
      g.fillText(NAME[s], x, at.y + 12);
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

  stick(s) {
    if (!s) return;
    const g = this.g;
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(244,200,115,.55)';
    g.fillStyle = 'rgba(20,10,34,.35)';
    g.beginPath();
    g.arc(s.ox, s.oy, 44, 0, 6.3);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(244,200,115,.9)';
    g.beginPath();
    g.arc(s.ox + s.x * 34, s.oy + s.y * 34, 17, 0, 6.3);
    g.fill();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(s.ox + s.x * 34, s.oy + s.y * 34, 5, 0, 6.3);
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
    const quiet = mode === 'play' && sim.cover && !sim.cover.loud;
    this.flash += ((quiet ? 1 : 0) - this.flash) * 0.25;
    const danger = mode === 'caught' ? 1 : Math.min(1, Math.max(...sim.guards.map((q) => q.eye)));
    const vig = g.createRadialGradient(this.w / 2, this.h * 0.52, this.h * 0.28, this.w / 2, this.h * 0.52, this.h * 0.68);
    vig.addColorStop(0, 'rgba(5,3,16,0)');
    vig.addColorStop(1, `rgba(${Math.round(5 + danger * 130)},3,${16 + Math.round(danger * 8)},${0.5 + this.flash * 0.28 + danger * 0.15})`);
    g.fillStyle = vig;
    g.fillRect(0, 0, this.w, this.h);
  }

  draw(sim, world, dt, now, mode, stick) {
    this.g.clearRect(0, 0, this.w, this.h);
    this.edge(sim, mode);
    if (mode !== 'play') return;
    this.names(sim, world);
    this.marks(sim, world, now);
    this.pull(sim, world);
    this.tape(sim);
    this.lamps(sim, now);
    this.stick(stick);
    this.line(dt);
  }
}

export function record(canvas, stolen, beat) {
  const g = canvas.getContext('2d');
  const s = canvas.width;
  g.clearRect(0, 0, s, s);
  g.save();
  g.translate(s / 2, s / 2);
  g.fillStyle = '#0d0818';
  g.beginPath();
  g.arc(0, 0, s * 0.49, 0, 6.3);
  g.fill();
  for (let i = 0; i < 5; i += 1) {
    g.lineWidth = s * 0.004;
    g.strokeStyle = 'rgba(244,200,115,.2)';
    g.beginPath();
    g.arc(0, 0, s * (0.24 + i * 0.055), 0, 6.3);
    g.stroke();
  }
  LOOT.forEach((k, i) => {
    const a = 2.36 + i * 1.57;
    const on = stolen.includes(k);
    const pop = on ? 1 + 0.12 * (1 - (beat % 1)) ** 2 : 1;
    glyph(g, k, Math.cos(a) * s * 0.345, Math.sin(a) * s * 0.345, s * 0.095 * pop, on ? TINT[k] : '#2c2145');
  });
  g.fillStyle = '#f3dfb4';
  g.beginPath();
  g.arc(0, 0, s * 0.2, 0, 6.3);
  g.fill();
  g.fillStyle = '#7a1f3c';
  g.font = `${s * 0.085}px Limelight`;
  g.textAlign = 'center';
  g.fillText('STEM', 0, -s * 0.045);
  g.fillText('THIEF', 0, s * 0.105);
  g.fillStyle = '#0d0818';
  g.beginPath();
  g.arc(0, 0, s * 0.018, 0, 6.3);
  g.fill();
  g.restore();
}

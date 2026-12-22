import { CYCLE, STRIKES, TUNE, safeBeats, trim } from './core.js';
import { TREASURE } from './stages.js';

const INK = '#140c26';
const PAPER = '#f3dfb4';
const AMBER = '#ffa63d';
const CYAN = '#35cfc9';
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const tint = (kind) => hex(TREASURE[kind].tint);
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
  } else if (kind === 'horn') {
    g.moveTo(-0.7, 0.6);
    g.quadraticCurveTo(0.05, 0.4, 0.2, -0.75);
    g.lineTo(0.85, 0.1);
    g.quadraticCurveTo(0, 0.3, -0.55, 0.78);
    g.fill();
    g.beginPath();
    g.ellipse(0.55, -0.35, 0.16, 0.56, -0.65, 0, 6.3);
    g.fill();
  } else if (kind === 'ruby') {
    for (const [x, y] of [[-0.5, -0.65], [0.5, -0.65], [0.9, -0.15], [0, 0.85], [-0.9, -0.15]]) g.lineTo(x, y);
    g.fill();
  } else if (kind === 'painting') {
    g.rect(-0.75, -0.8, 1.5, 1.6);
    g.rect(-0.5, -0.55, 1, 1.1);
    g.fill('evenodd');
    g.beginPath();
    g.arc(0, -0.05, 0.27, 0, 6.3);
    g.fill();
  } else if (kind === 'vase') {
    g.moveTo(-0.35, -0.85);
    g.lineTo(0.35, -0.85);
    g.quadraticCurveTo(0.15, -0.45, 0.6, -0.1);
    g.quadraticCurveTo(0.7, 0.5, 0.28, 0.85);
    g.lineTo(-0.28, 0.85);
    g.quadraticCurveTo(-0.7, 0.5, -0.6, -0.1);
    g.quadraticCurveTo(-0.15, -0.45, -0.35, -0.85);
    g.fill();
  } else if (kind === 'statue') {
    g.ellipse(0, 0.42, 0.6, 0.48, 0, 0, 6.3);
    g.fill();
    g.beginPath();
    g.arc(0, -0.28, 0.42, 0, 6.3);
    g.fill();
    g.beginPath();
    for (const [x, y] of [[-0.42, -0.3], [-0.38, -0.95], [0, -0.6], [0.38, -0.95], [0.42, -0.3]]) g.lineTo(x, y);
    g.fill();
  } else if (kind === 'crown') {
    for (const [x, y] of [[-0.75, 0.6], [-0.9, -0.55], [-0.4, 0], [0, -0.8], [0.4, 0], [0.9, -0.55], [0.75, 0.6]]) g.lineTo(x, y);
    g.fill();
  } else {
    g.ellipse(-0.25, 0.55, 0.36, 0.27, -0.35, 0, 6.3);
    g.fill();
    g.fillRect(0, -0.85, 0.16, 1.4);
    g.beginPath();
    g.moveTo(0.08, -0.85);
    g.quadraticCurveTo(0.2, -0.35, 0.65, -0.2);
    g.stroke();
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
    const loud = sim.cover.loud;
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
    const bands = trim(sim.def.windows, sim.weight);
    const rh = (h - 14) / 2;
    const block = (from, to, row, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.roundRect(from + 1.5, y + 7 + row * rh + 1.5, Math.max(1, to - from - 3), rh - 3, 4);
      g.fill();
    };
    for (let k = -1; k <= 1; k += 1) {
      const off = head + (k * CYCLE - beat) * px;
      bands.forEach(([a, b], i) => {
        const full = sim.def.windows[i][1];
        g.fillStyle = PAPER;
        g.fillRect(off + a * px, y + 5, (b - a) * px + 0.6, h - 10);
        block(off + a * px, off + b * px, 0, AMBER);
        if (full - b < 0.01) return;
        g.save();
        g.beginPath();
        g.rect(off + b * px + 1, y + 8, (full - b) * px - 1, h - 16);
        g.clip();
        g.strokeStyle = 'rgba(255,90,70,.75)';
        g.lineWidth = 2.5;
        g.beginPath();
        for (let q = -h; q < (full - b) * px + h; q += 8) {
          g.moveTo(off + b * px + q, y + h);
          g.lineTo(off + b * px + q + h, y);
        }
        g.stroke();
        g.restore();
      });
    }
    if (sim.until > 0) {
      const [from, to] = [head + (sim.from - sim.beat) * px, head + (sim.until - sim.beat) * px];
      g.fillStyle = PAPER;
      g.fillRect(from, y + 5, to - from, h - 10);
      for (let k = -1; k <= 1; k += 1) {
        const off = head + (k * CYCLE - beat) * px;
        for (const [a, b] of bands) block(off + a * px, off + b * px, 0, AMBER);
      }
      block(from, to, 1, CYAN);
    }
    g.restore();
    const playing = sim.until > 0;
    glyph(g, 'drums', x + 18, y + 7 + rh / 2, 8, AMBER);
    g.globalAlpha = playing || sim.horns.some((q) => q.state === 'ready') ? 1 : 0.22;
    glyph(g, 'horn', x + 18, y + 7 + rh * 1.5, 8, playing ? CYAN : '#8f86b8');
    g.globalAlpha = 1;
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

  loot(sim, now) {
    const g = this.g;
    const y = this.top + 95;
    sim.items.forEach((i, n) => {
      const x = 120 + n * 29;
      g.strokeStyle = i.main ? '#f4c873' : 'rgba(201,143,66,.45)';
      g.lineWidth = i.main ? 2.5 : 1.5;
      g.fillStyle = 'rgba(20,10,34,.8)';
      g.beginPath();
      g.arc(x, y, i.main ? 13 : 11, 0, 6.3);
      g.fill();
      g.stroke();
      g.globalAlpha = i.taken ? 1 : i.main ? 0.55 + 0.2 * Math.sin(now * 4) : 0.4;
      glyph(g, i.kind, x, y, i.main ? 7.5 : 6.5, i.taken ? tint(i.kind) : '#e9dcff');
      g.globalAlpha = 1;
    });
    const safe = safeBeats(sim.def.windows, sim.weight);
    const text = sim.tempo > 1 ? `빠르기 ${sim.tempo.toFixed(2)}` : `안전 ${safe}박`;
    g.font = `700 13px ${SERIF}`;
    g.textAlign = 'right';
    g.fillStyle = sim.tempo > 1 || sim.weight >= 3 ? '#ff8a6a' : '#f1dcae';
    g.fillText(text, Math.min(this.w - 14, 330), y + 5);
  }

  horns(sim, world, now) {
    const g = this.g;
    for (const h of sim.horns) {
      if (h.state === 'dead') continue;
      const at = world.project(h.x, 1.95, h.z);
      const on = h.state === 'on';
      const y = at.y - 8 + Math.sin(now * 3 + h.x) * 2.5;
      g.fillStyle = 'rgba(20,10,34,.88)';
      g.beginPath();
      g.arc(at.x, y, 14, 0, 6.3);
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = on ? (h.shut && Math.sin(now * 16) > 0 ? '#ff5a46' : CYAN) : 'rgba(79,227,220,.4)';
      g.beginPath();
      g.arc(at.x, y, 13, -1.57, -1.57 + 6.283 * (on ? Math.max(0, (sim.until - sim.beat) / TUNE.hornBeats) : 1));
      g.stroke();
      glyph(g, 'note', at.x, y, 7.5, on ? '#ffffff' : CYAN);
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
      if (q.mode === 'shut' && eye <= 0.04) {
        g.fillStyle = 'rgba(20,10,34,.9)';
        g.beginPath();
        g.arc(at.x, at.y - 10, 12, 0, 6.3);
        g.fill();
        glyph(g, 'note', at.x, at.y - 10, 7, CYAN);
        continue;
      }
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

  pull(sim, world) {
    if (!sim.pull.id) return;
    const item = sim.items.find((i) => i.id === sim.pull.id);
    const g = this.g;
    const p = world.project(sim.player.x, 1.5, sim.player.z);
    const k = sim.pull.t / sim.pull.need;
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(20,10,34,.85)';
    g.beginPath();
    g.arc(p.x, p.y - 14, 17, 0, 6.3);
    g.stroke();
    g.strokeStyle = item ? tint(item.kind) : CYAN;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(p.x, p.y - 14, 17, -1.57, -1.57 + 6.283 * k);
    g.stroke();
    glyph(g, item ? item.kind : 'note', p.x, p.y - 14, 9, '#fff4dc');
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
    this.horns(sim, world, now);
    this.marks(sim, world, now);
    this.pull(sim, world);
    const shade = this.g.createLinearGradient(0, 0, 0, this.top + 128);
    shade.addColorStop(0, 'rgba(7,4,20,.92)');
    shade.addColorStop(0.82, 'rgba(7,4,20,.8)');
    shade.addColorStop(1, 'rgba(7,4,20,0)');
    this.g.fillStyle = shade;
    this.g.fillRect(0, 0, this.w, this.top + 128);
    this.tape(sim);
    this.lamps(sim, now);
    this.loot(sim, now);
    this.stick(stick);
    this.line(dt);
  }
}

export function trophy(canvas, items, now) {
  const g = canvas.getContext('2d');
  const s = canvas.width;
  g.clearRect(0, 0, s, s);
  g.save();
  g.translate(s / 2, s / 2);
  g.fillStyle = '#0d0818';
  g.beginPath();
  g.arc(0, 0, s * 0.49, 0, 6.3);
  g.fill();
  g.rotate(now * 0.25);
  g.strokeStyle = '#c98f42';
  g.lineWidth = s * 0.018;
  g.setLineDash([s * 0.03, s * 0.022]);
  g.beginPath();
  g.arc(0, 0, s * 0.455, 0, 6.3);
  g.stroke();
  g.setLineDash([]);
  g.rotate(-now * 0.25);
  g.fillStyle = '#f3dfb4';
  g.beginPath();
  g.arc(0, 0, s * 0.42, 0, 6.3);
  g.fill();
  const main = items.find((i) => i.main);
  const rest = items.filter((i) => !i.main);
  const put = (i, x, y, r) => {
    g.fillStyle = i.taken ? '#1a0f2c' : 'rgba(26,15,44,.12)';
    g.beginPath();
    g.arc(x, y, r * 1.55, 0, 6.3);
    g.fill();
    glyph(g, i.kind, x, y, r, i.taken ? tint(i.kind) : 'rgba(26,15,44,.32)');
  };
  put(main, 0, -s * 0.08, s * 0.125);
  rest.forEach((i, n) => put(i, (n - (rest.length - 1) / 2) * s * 0.27, s * 0.225, s * 0.07));
  g.restore();
}

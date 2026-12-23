import { SLOTS, AIR, SETS, LAPS, slotDur } from './core.js';
import { VIEWS, cameraFor, mixCamera, wrap, brake } from './view.js';

export const INK = '#3b1d3f';
export const PAPER = '#fff4dc';
export const CORAL = '#ff5d45';
export const SUN = '#ffc53a';
export const LEAF = '#2f9e6e';
export const PINK = '#ff9fb2';
export const SKY = [
  { top: '#f7a7a0', low: '#ffe0b0', ray: '#ffd08f', cloud: '#fff0dc' },
  { top: '#69c9d6', low: '#d9f3dc', ray: '#a5e2dc', cloud: '#fffdf0' },
  { top: '#ffc53a', low: '#fff0a8', ray: '#ffdb6b', cloud: '#fffbe6' },
  { top: '#ff6a4d', low: '#ffc46b', ray: '#ff8a5a', cloud: '#ffe2b8' },
  { top: '#2c1a4a', low: '#7a3f7d', ray: '#3d2560', cloud: '#5a3673' },
];
const TAU = Math.PI * 2;
const PETAL = [CORAL, SUN, PINK, PAPER];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const back = (x) => {
  const u = clamp(x) - 1;
  return Math.max(0, 1 + 2.7 * u * u * u + 1.7 * u * u);
};

function seeded(a) {
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

export function createStage(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const v = { W: 0, H: 0, dpr: 1, cx: 0, cy: 0, R: 0, u: 1, rot: 0, spin: false, view: 'b', scene: 'title', marks: null };
  let skies = [];
  let planets = {};
  let cam = null;
  let line = null;
  let speed = 0;
  let parts = [];
  let bloom = [];
  const rnd = seeded(77);

  function layer(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * v.dpr);
    c.height = Math.ceil(h * v.dpr);
    const g = c.getContext('2d');
    g.scale(v.dpr, v.dpr);
    paint(g);
    return c;
  }

  function grain(g, w, h, n, r) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(59,29,63,.055)' : 'rgba(255,255,255,.1)';
      const s = 0.5 + r() * 1.3;
      g.fillRect(r() * w, r() * h, s, s);
    }
  }

  function cloud(g, x, y, s, color) {
    const p = new Path2D();
    p.arc(x - s * 0.55, y, s * 0.34, 0, TAU);
    p.arc(x - s * 0.12, y - s * 0.2, s * 0.46, 0, TAU);
    p.arc(x + s * 0.42, y - s * 0.04, s * 0.36, 0, TAU);
    p.rect(x - s * 0.6, y, s * 1.1, s * 0.33);
    g.fillStyle = 'rgba(59,29,63,.13)';
    g.save();
    g.translate(s * 0.05, s * 0.1);
    g.fill(p);
    g.restore();
    g.fillStyle = color;
    g.fill(p);
  }

  function paintSky(k) {
    const S = SKY[k];
    return layer(v.W, v.H, (g) => {
      const q = g.createLinearGradient(0, 0, 0, v.H);
      q.addColorStop(0, S.top);
      q.addColorStop(1, S.low);
      g.fillStyle = q;
      g.fillRect(0, 0, v.W, v.H);
      grain(g, v.W, v.H, 5200, seeded(5 + k));
    });
  }

  function wob(rad, amp, n, seed) {
    const p = new Path2D();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * TAU;
      const q = rad + Math.sin(a * n + seed) * amp + Math.sin(a * (n + 3) - seed) * amp * 0.6;
      i ? p.lineTo(Math.cos(a) * q, Math.sin(a) * q) : p.moveTo(q, 0);
    }
    p.closePath();
    return p;
  }

  function paintPlanet(R) {
    const S = R * 2.5;
    const r = seeded(91);
    return layer(S, S, (g) => {
      g.translate(S / 2, S / 2);
      g.fillStyle = INK;
      g.beginPath();
      g.arc(0, 0, R + 1.5, 0, TAU);
      g.fill();
      g.fillStyle = LEAF;
      g.beginPath();
      g.arc(0, 0, R - 1, 0, TAU);
      g.fill();
      g.fillStyle = '#58bd7e';
      g.beginPath();
      g.arc(0, 0, R - 1, 0, TAU);
      g.arc(0, 0, R * 0.95, 0, TAU, true);
      g.fill('evenodd');
      g.fillStyle = '#9a4a3c';
      g.fill(wob(R * 0.845, R * 0.018, 17, 1));
      g.fillStyle = '#b85c45';
      g.fill(wob(R * 0.74, R * 0.016, 9, 2));
      g.fillStyle = '#7b3440';
      g.fill(wob(R * 0.575, R * 0.014, 7, 4));
      for (let i = 0; i < 26; i++) {
        const a = r() * TAU;
        const q = R * (0.6 + r() * 0.2);
        g.save();
        g.translate(Math.cos(a) * q, Math.sin(a) * q);
        g.rotate(r() * 3);
        g.fillStyle = r() < 0.5 ? '#e9a06d' : '#6b2c3a';
        g.beginPath();
        g.ellipse(0, 0, R * (0.012 + r() * 0.02), R * (0.01 + r() * 0.012), 0, 0, TAU);
        g.fill();
        g.restore();
      }
      for (let i = 0; i < 9; i++) {
        const a = ((i + 0.62) / 9) * TAU;
        g.save();
        g.rotate(a);
        g.translate(0, -R * 0.9);
        const s = R * (0.085 + (i % 3) * 0.02);
        g.fillStyle = i % 3 === 1 ? PINK : '#ff8a3c';
        g.strokeStyle = INK;
        g.lineWidth = Math.max(1, R * 0.012);
        g.beginPath();
        g.moveTo(-s * 0.42, 0);
        g.quadraticCurveTo(-s * 0.4, s * 1.1, 0, s * 1.75);
        g.quadraticCurveTo(s * 0.4, s * 1.1, s * 0.42, 0);
        g.quadraticCurveTo(0, -s * 0.35, -s * 0.42, 0);
        g.fill();
        g.stroke();
        g.restore();
      }
      for (let i = 0; i < 84; i++) {
        const a = (i / 84) * TAU + r() * 0.04;
        g.save();
        g.rotate(a);
        g.translate(0, -R + 1);
        g.strokeStyle = r() < 0.6 ? LEAF : '#58bd7e';
        g.lineWidth = R * 0.018;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(0, 2);
        g.lineTo((r() - 0.5) * R * 0.05, -R * (0.018 + r() * 0.03));
        g.stroke();
        g.restore();
      }
    });
  }

  function paintCave(R) {
    const S = R;
    return layer(S, S, (g) => {
      g.translate(S / 2, S / 2);
      const cave = wob(R * 0.44, R * 0.012, 6, 3);
      g.fillStyle = INK;
      g.save();
      g.scale(1.05, 1.05);
      g.fill(cave);
      g.restore();
      const q = g.createRadialGradient(0, R * 0.1, 0, 0, 0, R * 0.46);
      q.addColorStop(0, '#ffe7a6');
      q.addColorStop(1, '#f2a65a');
      g.fillStyle = q;
      g.fill(cave);
    });
  }

  function resize() {
    v.W = innerWidth;
    v.H = innerHeight;
    v.dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(v.W * v.dpr);
    canvas.height = Math.round(v.H * v.dpr);
    skies = SKY.map((_, i) => paintSky(i));
    const far = cameraFor('a', 'play', v.W, v.H).R;
    const near = cameraFor('c', 'play', v.W, v.H).R;
    planets = { far: { R: far, body: paintPlanet(far), cave: paintCave(far) }, near: { R: near, body: paintPlanet(near), cave: paintCave(near) } };
    cam = null;
    aim(0);
  }

  function aim(now) {
    const key = v.view + v.scene;
    if (!cam || cam.key !== key) {
      const to = cameraFor(v.view, v.scene, v.W, v.H);
      const from = cam && !(v.view === 'a' && cam.view === 'a') ? { cx: v.cx, cy: v.cy, R: v.R, u: v.u } : to;
      cam = { key, view: v.view, from, to, at: now };
    }
    Object.assign(v, mixCamera(cam.from, cam.to, clamp((now - cam.at) / 0.4)));
  }

  function turn(s, k) {
    const G = s.game.state;
    const d = slotDur(G.set);
    v.spin = VIEWS[v.view].spin;
    const dead = G.phase === 'dead';
    const kd = dead ? s.game.phaseAt(G.deadAt) : 0;
    const base = v.spin && G.phase !== 'idle' ? -angle(dead ? kd + brake(s.t - G.deadAt, d) : k) : 0;
    speed = !v.spin ? 0 : dead ? 0 : TAU / SLOTS / d;
    const same = line && line.game === s.game && line.t0 === G.t0 && line.view === v.view;
    if (!same) {
      const gap = line ? wrap(v.rot - base) : 0;
      const flip = line && line.view !== v.view;
      line = { game: s.game, t0: G.t0, view: v.view, at: s.now, gap: v.spin || flip ? gap : 0, all: flip, keep: 0.15 + 0.3 * Math.min(1, Math.abs(gap)) };
    }
    const q = clamp((s.now - line.at) / line.keep);
    const left = line.gap * (1 - q) * (1 - q) * (1 + 2 * q);
    v.rot = base + left;
    v.lean = (v.spin && dead ? -angle(kd) : base) + (line.all ? left : 0);
  }

  const angle = (k) => (k / SLOTS) * TAU;

  function onRim(k, h, fn, rot = v.rot) {
    ctx.save();
    ctx.translate(v.cx, v.cy);
    ctx.rotate(angle(k) + rot);
    ctx.translate(0, -v.R - h);
    fn(ctx);
    ctx.restore();
  }

  function spot(k, h) {
    const a = angle(k) + v.rot - Math.PI / 2;
    return [v.cx + Math.cos(a) * (v.R + h), v.cy + Math.sin(a) * (v.R + h), a];
  }

  function burst(k, h, n, colors = PETAL, speed = 1, spread = TAU) {
    const [x, y, a] = spot(k, h);
    const drag = speed * v.R * 0.7;
    for (let i = 0; i < n && parts.length < 260; i++) {
      const b = a + (rnd() - 0.5) * spread;
      const s = (60 + rnd() * 170) * speed * v.u;
      parts.push({ x, y, vx: Math.cos(b) * s + Math.sin(a) * drag, vy: Math.sin(b) * s - Math.cos(a) * drag, r: rnd() * TAU, w: (rnd() - 0.5) * 12, life: 0, max: 0.5 + rnd() * 0.9, s: (3 + rnd() * 5) * v.u, c: colors[(rnd() * colors.length) | 0] });
    }
  }

  function flowerAt(g, x, y, s, n, rot, color, core = SUN) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.lineWidth = Math.max(1, s * 0.09);
    g.strokeStyle = INK;
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate((i / n) * TAU);
      g.beginPath();
      g.ellipse(0, -s * 0.62, s * 0.34, s * 0.48, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.restore();
    }
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, s * 0.34, 0, TAU);
    g.fill();
    g.stroke();
    g.restore();
  }

  function thorn(sp, k0, scale, sing, hurt, ahead) {
    onRim(k0, -2 * v.u, (g) => {
      const s = v.u * 27 * scale * (1 + sing * 0.22);
      const wdt = s * (0.44 - sing * 0.05);
      g.fillStyle = 'rgba(59,29,63,.22)';
      g.beginPath();
      g.ellipse(s * 0.08, s * 0.05, wdt * 1.25, s * 0.12, 0, 0, TAU);
      g.fill();
      g.lineWidth = 2.1 * v.u;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.fillStyle = hurt ? CORAL : ahead ? '#a2307a' : '#7a2a72';
      g.beginPath();
      g.moveTo(-wdt, s * 0.08);
      g.quadraticCurveTo(-wdt * 0.62, -s * 0.45, s * 0.06, -s * 1.12);
      g.quadraticCurveTo(wdt * 0.72, -s * 0.45, wdt, s * 0.08);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = PINK;
      g.beginPath();
      g.moveTo(-wdt * 0.17, -s * 0.72);
      g.lineTo(s * 0.06, -s * 1.08);
      g.lineTo(wdt * 0.36, -s * 0.66);
      g.closePath();
      g.fill();
      const e = s * 0.075;
      g.fillStyle = PAPER;
      g.beginPath();
      g.arc(-s * 0.13, -s * 0.36, e * 1.45, 0, TAU);
      g.arc(s * 0.15, -s * 0.36, e * 1.45, 0, TAU);
      g.fill();
      g.fillStyle = INK;
      g.beginPath();
      g.arc(-s * 0.12, -s * 0.36, e * 0.85, 0, TAU);
      g.arc(s * 0.16, -s * 0.36, e * 0.85, 0, TAU);
      g.fill();
      g.beginPath();
      if (sing > 0.08) g.ellipse(s * 0.01, -s * 0.15, s * 0.1, s * (0.05 + sing * 0.12), 0, 0, TAU);
      else g.ellipse(s * 0.01, -s * 0.17, s * 0.08, s * 0.025, 0, 0, TAU);
      g.fill();
      if (sing > 0.15) {
        g.strokeStyle = PAPER;
        g.lineWidth = 2.4 * v.u;
        g.globalAlpha = sing;
        for (const q of [1.5, 1.85]) {
          g.beginPath();
          g.arc(0, -s * 0.5, s * q * (1.15 - sing * 0.3), -Math.PI * 0.68, -Math.PI * 0.32);
          g.stroke();
        }
        g.globalAlpha = 1;
      }
    });
  }

  function lantern(slot, off, k, now, faint) {
    const wait = ((slot - (((k % SLOTS) + SLOTS) % SLOTS) + SLOTS) % SLOTS) || SLOTS;
    const near = faint ? 0 : clamp(1 - wait / 3);
    const pulse = 0.5 + 0.5 * Math.sin(now * 7);
    onRim(slot, 0, (g) => {
      g.globalAlpha = faint ? 0.4 : 1;
      g.fillStyle = PAPER;
      g.strokeStyle = INK;
      g.lineWidth = 2 * v.u;
      g.beginPath();
      g.ellipse(0, -1 * v.u, 13 * v.u, 4.6 * v.u, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = CORAL;
      g.beginPath();
      g.ellipse(0, -1 * v.u, 7 * v.u, 2.4 * v.u, 0, 0, TAU);
      g.fill();
      if (near > 0) {
        g.strokeStyle = PAPER;
        g.lineWidth = 3.4 * v.u;
        g.beginPath();
        g.arc(0, -12 * v.u, (12 + (1 - near) * 34) * v.u, 0, TAU);
        g.stroke();
      }
    });
    onRim(slot + off, 47 * v.u, (g) => {
      g.globalAlpha = faint ? 0.42 : 1;
      const q = g.createRadialGradient(0, 0, 0, 0, 0, 30 * v.u);
      q.addColorStop(0, 'rgba(255,250,220,.95)');
      q.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = q;
      g.beginPath();
      g.arc(0, 0, 30 * v.u, 0, TAU);
      g.fill();
      flowerAt(g, 0, 0, (faint ? 9 : 12 + pulse * 2) * v.u, 5, now * 1.4, PINK);
    });
    onRim(slot + off * 0.5, 0, (g) => {
      g.globalAlpha = faint ? 0.25 : 0.85;
      g.strokeStyle = PAPER;
      g.lineCap = 'round';
      g.lineWidth = 3 * v.u;
      g.setLineDash([0.1, 7 * v.u]);
      g.lineDashOffset = -now * 20 * v.u;
      g.beginPath();
      g.moveTo(-10 * v.u, -10 * v.u);
      g.quadraticCurveTo(-4 * v.u, -34 * v.u, 8 * v.u, -42 * v.u);
      g.stroke();
      g.setLineDash([]);
    });
  }

  function rabbit(k, h, vel, run, look, spin = 0, dead = 0) {
    onRim(k, h, (g) => {
      const s = v.u * 1.02;
      if (h > 1 || dead) {
        g.save();
        g.translate(0, h);
        g.fillStyle = 'rgba(59,29,63,.22)';
        g.beginPath();
        g.ellipse(0, 0, 13 * s * (1 - clamp(h / (120 * s)) * 0.5), 3 * s, 0, 0, TAU);
        g.fill();
        g.restore();
      }
      g.scale(s, s);
      g.translate(0, -15);
      g.rotate(spin + clamp(-vel * 0.22, -0.35, 0.35));
      const sq = 1 + clamp(Math.abs(vel) * 0.16, 0, 0.16);
      const bob = h > 1 ? 0 : Math.abs(Math.sin(run * Math.PI)) * 3;
      g.translate(0, -bob);
      g.scale(1 / sq, sq);
      g.strokeStyle = INK;
      g.lineWidth = 2.2;
      g.lineJoin = g.lineCap = 'round';
      const leg = h > 1 ? 0.9 : Math.sin(run * TAU);
      g.fillStyle = '#e9d7c0';
      for (const [x, p] of [[-8, leg], [6, -leg]]) {
        g.beginPath();
        g.ellipse(x + p * 5, 11 + (h > 1 ? 1 : -Math.max(0, p) * 2), 5.6, 3.4, h > 1 ? 0.7 : 0, 0, TAU);
        g.fill();
        g.stroke();
      }
      g.fillStyle = PAPER;
      g.beginPath();
      g.arc(-15, 2, 5, 0, TAU);
      g.fill();
      g.stroke();
      const flop = -0.5 - clamp(vel * 0.45, -0.5, 0.75) + Math.sin(run * TAU) * 0.07;
      for (const [x, tilt, c] of [[5, -0.16, '#e9d7c0'], [9, 0.1, PAPER]]) {
        g.save();
        g.translate(x, -12);
        g.rotate(flop + tilt);
        g.fillStyle = c;
        g.beginPath();
        g.ellipse(0, -12, 4.4, 13, 0, 0, TAU);
        g.fill();
        g.stroke();
        g.fillStyle = PINK;
        g.beginPath();
        g.ellipse(0.4, -11, 1.8, 8.4, 0, 0, TAU);
        g.fill();
        g.restore();
      }
      g.fillStyle = PAPER;
      g.beginPath();
      g.ellipse(-3, 2, 13.5, 10.5, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(9, -6, 10, 9, 0, 0, TAU);
      g.fill();
      g.stroke();
      g.fillStyle = CORAL;
      g.beginPath();
      g.moveTo(1, 0);
      g.quadraticCurveTo(8, 7, 16, 2);
      g.lineTo(14, 6.5);
      g.quadraticCurveTo(7, 10.5, 0, 5);
      g.closePath();
      g.fill();
      g.stroke();
      const wave = Math.sin(run * TAU * 1.5) * 3;
      g.beginPath();
      g.moveTo(1, 3);
      g.quadraticCurveTo(-9, 1 + wave, -17, -4 + wave);
      g.lineTo(-15, 3 + wave);
      g.quadraticCurveTo(-7, 6, 1, 6);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = INK;
      if (dead) {
        g.lineWidth = 2;
        for (const x of [8, 14]) {
          g.beginPath();
          g.moveTo(x - 2, -9);
          g.lineTo(x + 2, -5);
          g.moveTo(x + 2, -9);
          g.lineTo(x - 2, -5);
          g.stroke();
        }
      } else {
        g.beginPath();
        if (look) {
          g.lineWidth = 2;
          g.arc(12, -6, 2.6, Math.PI, 0);
          g.stroke();
        } else {
          g.arc(12, -7, 2.1, 0, TAU);
          g.fill();
        }
      }
      g.fillStyle = PINK;
      g.beginPath();
      g.arc(18.4, -5, 1.9, 0, TAU);
      g.arc(7, -2.6, 2.3, 0, TAU);
      g.fill();
    }, v.lean);
  }

  function word(text, x, y, size, fill, o = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    if (o.scale) ctx.scale(o.scale, o.scale);
    ctx.globalAlpha *= o.alpha ?? 1;
    ctx.font = `${size}px Jua`;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (o.shadow !== false) {
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      ctx.lineWidth = size * 0.2;
      ctx.strokeText(text, 0, size * 0.05);
      ctx.fillText(text, 0, size * 0.09);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, 0, 0);
    if (v.marks) v.marks.push({ text, x, y, w: ctx.measureText(text).width * (o.scale || 1), h: size * (o.scale || 1) });
    ctx.restore();
  }

  function backdrop(s, now) {
    const a = SKY[s.sky];
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    const base = s.mix < 1 ? s.prev : s.sky;
    ctx.drawImage(skies[base], 0, 0, v.W, v.H);
    if (s.mix < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(v.cx, v.cy, Math.hypot(v.W, v.H) * s.mix * s.mix, 0, TAU);
      ctx.clip();
      ctx.drawImage(skies[s.sky], 0, 0, v.W, v.H);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(v.cx, v.cy);
    ctx.rotate(s.turn);
    ctx.fillStyle = a.ray;
    ctx.globalAlpha = 0.5 + s.party * 0.5;
    const L = Math.hypot(v.W, v.H);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const q = (i / 12) * TAU;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(q) * L, Math.sin(q) * L);
      ctx.lineTo(Math.cos(q + 0.26) * L, Math.sin(q + 0.26) * L);
      ctx.closePath();
    }
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const w = v.W + 160;
      const x = ((i * 127 + now * (5 + i * 2.4)) % w) - 80;
      const y = v.H * [0.13, 0.27, 0.8, 0.9, 0.2][i];
      cloud(ctx, x, y, (34 + (i % 3) * 13) * v.u, a.cloud);
    }
    if (s.sky === 4) {
      ctx.fillStyle = SUN;
      for (let i = 0; i < 26; i++) {
        const x = (i * 97.3) % v.W;
        const y = (i * 61.7) % v.H;
        const r = (1 + (i % 3)) * (0.6 + 0.4 * Math.sin(now * 2 + i));
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.3, r), 0, TAU);
        ctx.fill();
      }
    }
  }

  function petals(dt) {
    for (const p of parts) {
      p.life += dt;
      p.vy += 240 * v.u * dt;
      p.vx *= 1 - dt * 1.6;
      p.vy *= 1 - dt * 1.2;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.w * dt;
      const z = clamp((p.max - p.life) / 0.25);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.s * z, p.s * 0.55 * z, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    parts = parts.filter((p) => p.life < p.max);
  }

  function render(s) {
    const { game, t, now, dt } = s;
    const G = game.state;
    const d = slotDur(G.set);
    const k = game.phaseAt(t);
    const off = AIR / 2 / d;
    const calm = VIEWS[v.view].calm;
    if (v.marks) v.marks.length = 0;
    aim(now);
    turn(s, k);
    backdrop(s, now);
    ctx.save();
    v.jolt = s.shake > 0 ? [(rnd() - 0.5) * s.shake * 14 * v.u * calm, (rnd() - 0.5) * s.shake * 14 * v.u * calm] : [0, 0];
    ctx.translate(...v.jolt);
    const zoom = 1 + s.kick * (0.018 + s.party * 0.035) * calm;
    v.zoom = zoom;
    ctx.translate(v.cx, v.cy);
    ctx.scale(zoom, zoom);
    ctx.translate(-v.cx, -v.cy);

    if (s.party > 0.02) {
      ctx.save();
      ctx.globalAlpha = s.party * 0.75;
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 7 * v.u;
      ctx.beginPath();
      ctx.arc(v.cx, v.cy, v.R * (1.28 + (1 - s.kick) * 0.85), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const S = v.R * 2.5;
    const skin = v.R > planets.far.R * 1.15 ? planets.near : planets.far;
    ctx.fillStyle = 'rgba(59,29,63,.2)';
    ctx.beginPath();
    ctx.arc(v.cx + v.R * 0.05, v.cy + v.R * 0.09, v.R * 1.02, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(v.cx, v.cy);
    ctx.rotate(v.rot);
    ctx.drawImage(skin.body, -S / 2, -S / 2, S, S);
    ctx.restore();
    ctx.drawImage(skin.cave, v.cx - v.R / 2, v.cy - v.R / 2, v.R, v.R);

    bloom = bloom.filter((b) => now - b.t < b.keep);
    for (const b of bloom) {
      const q = now - b.t;
      const z = back(q / 0.3) * clamp((b.keep - q) / 0.3);
      onRim(b.k, 9 * v.u * z, (g) => {
        g.strokeStyle = LEAF;
        g.lineWidth = 3.4 * v.u;
        g.beginPath();
        g.moveTo(0, 10 * v.u * z);
        g.lineTo(0, 0);
        g.stroke();
        flowerAt(g, 0, -4 * v.u, b.s * v.u * z * (1 + s.kick * 0.18), 6, Math.sin(now * 3 + b.k) * 0.25, b.c, b.c === SUN ? CORAL : SUN);
      });
    }

    const core = v.R * 0.2;
    for (let i = 0; i < LAPS; i++) {
      const on = i < s.petals;
      ctx.save();
      ctx.translate(v.cx, v.cy);
      ctx.rotate((i / LAPS) * TAU);
      const z = on ? back((now - s.petalAt[i]) / 0.3) : 1;
      ctx.beginPath();
      ctx.ellipse(0, -core * 1.05, core * 0.62 * z, core * 0.78 * z, 0, 0, TAU);
      ctx.fillStyle = on ? [CORAL, PINK, SUN, PAPER][i] : 'rgba(59,29,63,.16)';
      ctx.fill();
      if (on) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2 * v.u;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = SUN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2 * v.u;
    ctx.beginPath();
    ctx.arc(v.cx, v.cy, core * (0.62 + s.kick * 0.08), 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(v.cx - core * 0.2, v.cy - core * 0.06, core * 0.075, 0, TAU);
    ctx.arc(v.cx + core * 0.2, v.cy - core * 0.06, core * 0.075, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(v.cx, v.cy + core * 0.2, core * (0.1 + s.party * 0.1), core * (0.05 + s.kick * s.party * 0.16), 0, 0, TAU);
    ctx.fill();

    if (G.phase === 'run' || G.phase === 'dead') {
      const bar = Math.floor(k / SLOTS);
      for (const sp of G.spikes.values()) {
        const grow = sp.pre ? clamp((k + SLOTS) * 0.5) : back((t - sp.at - 0.04) / 0.22);
        if (grow <= 0) continue;
        const kk = ((k % SLOTS) + SLOTS) % SLOTS;
        const since = ((kk - sp.slot + SLOTS) % SLOTS) * d;
        const fresh = sp.born > k - 1.2 && sp.born > 0 ? 1 : 0;
        const sing = k > 0 || fresh ? clamp(1 - since / 0.26) : 0;
        const ahead = (sp.slot - kk + SLOTS) % SLOTS < 1.6;
        thorn(sp, sp.slot + off, grow, sing, G.phase === 'dead' && s.hurt === sp.slot, ahead);
      }
      if (G.phase === 'run' && G.dropAt === null) {
        const faint = bar < G.offerBar && k > 0;
        for (const o of G.offers) lantern(o, off, k, now, faint);
      }
    }

    if (v.spin) petals(dt);
    const run = k * 1;
    if (G.phase === 'dead') {
      const q = t - G.deadAt;
      const kd = game.phaseAt(G.deadAt);
      rabbit(kd - q * (v.spin ? 0.6 : 1.6), 26 * v.u + (q * 330 - q * q * 520) * v.u, 0, 0, false, -q * 11, 1);
    } else if (G.phase !== 'idle') {
      let h = game.height(t);
      let last = G.taps[G.taps.length - 1];
      let spin = 0;
      if (s.auto !== undefined && s.auto > last) last = s.auto;
      if (G.phase === 'drop' || G.phase === 'done') {
        const q = (t - last) / (AIR * 1.25);
        h = q >= 0 && q <= 1 ? 4 * q * (1 - q) * 1.35 : 0;
        spin = q >= 0 && q <= 1 ? q * TAU : 0;
      }
      const q = clamp((t - last) / AIR);
      const vel = h > 0 ? (1 - 2 * q) * 1.6 : 0;
      rabbit(k, h * 52 * v.u, vel, run, G.phase === 'drop' || G.phase === 'done' || s.smile > now, spin);
    }

    if (!v.spin) petals(dt);
    ctx.restore();
    if (VIEWS[v.view].map && v.scene === 'play' && G.phase === 'run') chart(G, off);
    if (s.flash > 0) {
      ctx.fillStyle = PAPER;
      ctx.globalAlpha = s.flash * 0.75;
      ctx.fillRect(0, 0, v.W, v.H);
      ctx.globalAlpha = 1;
    }
  }

  function chart(G, off) {
    const x = v.W - 42;
    const y = v.H * 0.3;
    const r = Math.min(v.W * 0.066, 26);
    const dot = (k, size, color) => {
      const a = angle(k) + v.rot - Math.PI / 2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, size, 0, TAU);
      ctx.fill();
      ctx.stroke();
    };
    ctx.save();
    ctx.fillStyle = 'rgba(255,244,220,.55)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.5;
    if (G.dropAt === null) for (const o of G.offers) dot(o + off, r * 0.17, PINK);
    for (const sp of G.spikes.values()) dot(sp.slot + off, r * 0.2, '#7a2a72');
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(x, y - r + 3);
    ctx.lineTo(x - 6, y - r - 9);
    ctx.lineTo(x + 6, y - r - 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function tabs(at, on) {
    const w = at.w / 3;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.roundRect(at.x, at.y, at.w, at.h, at.h / 2);
    ctx.fill();
    ctx.stroke();
    Object.keys(VIEWS).forEach((id, i) => {
      if (id === on) {
        ctx.fillStyle = SUN;
        ctx.beginPath();
        ctx.roundRect(at.x + i * w + 2, at.y + 2, w - 4, at.h - 4, at.h / 2 - 2);
        ctx.fill();
      }
      word(VIEWS[id].label, at.x + (i + 0.5) * w, at.y + at.h / 2, 13, INK, { shadow: false, alpha: id === on ? 1 : 0.7 });
    });
    ctx.restore();
  }

  function icon(kind, x, y, on) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(59,29,63,.25)';
    ctx.beginPath();
    ctx.arc(1.5, 3, 20, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.lineCap = ctx.lineJoin = 'round';
    if (kind === 'buzz') {
      ctx.strokeRect(-4.5, -8, 9, 16);
      if (on) {
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.lineTo(-9, 4);
        ctx.moveTo(9, -4);
        ctx.lineTo(9, 4);
        ctx.stroke();
      } else {
        ctx.strokeStyle = CORAL;
        ctx.beginPath();
        ctx.moveTo(-10, 10);
        ctx.lineTo(10, -10);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(-7, 9);
      ctx.lineTo(-3.5, -9);
      ctx.lineTo(3.5, -9);
      ctx.lineTo(7, 9);
      ctx.closePath();
      ctx.moveTo(0, 4);
      ctx.lineTo(7, -7);
      ctx.stroke();
    }
    ctx.restore();
  }

  function hand(x, y, down) {
    ctx.save();
    const z = Math.min(v.u, 1.3);
    ctx.translate(x, y + (down ? 0 : 9 * z));
    ctx.scale(z * (down ? 0.94 : 1), z * (down ? 0.94 : 1));
    if (v.marks) v.marks.push({ text: 'hand', x, y: y + 17 * z, w: 34 * z, h: 50 * z });
    if (down) {
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -4, 22, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.fillStyle = PAPER;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.roundRect(-6, -4, 12, 30, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-13, 16, 32, 26, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-4.6, 12, 9.2, 10);
    ctx.restore();
  }

  function loopRing(loop, x, y, r, now, hue) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 3;
    ctx.strokeStyle = PAPER;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
    for (const s of loop) {
      const a = angle(s) - Math.PI / 2;
      flowerAt(ctx, Math.cos(a) * r, Math.sin(a) * r, r * 0.3, 5, now, hue);
    }
    ctx.restore();
  }

  return {
    v,
    resize,
    render,
    burst,
    spot,
    tabs,
    word,
    icon,
    hand,
    loopRing,
    clearParts() {
      parts = [];
      bloom = [];
    },
    look(view, scene) {
      v.view = view;
      v.scene = scene;
    },
    bloomAll(slots, off, now, keep) {
      bloom = [];
      for (let i = 0; i < 24; i++) bloom.push({ k: i / 3 + 0.1, t: now + i * 0.012, keep, s: i % 3 === 0 ? 11 : 7.5, c: PETAL[i % 4] });
      for (const s of slots) bloom.push({ k: s + off, t: now, keep, s: 17, c: PINK });
    },
    setName: (i) => SETS[i].name,
  };
}

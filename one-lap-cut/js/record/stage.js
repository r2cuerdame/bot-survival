import { AIR, SLOT, BAR, GOAL, STEPS, worth } from '../core.js';
import { paintDisc, dots, radius, NOTE } from './disc.js';
import { near, far, mix, growth, smooth, wrap, brake } from './view.js';
import { lowLens, trackLens } from './lens.js';

export const INK = '#3b1d3f';
export const PAPER = '#fff4dc';
export const CORAL = '#ff5d45';
export const SUN = '#ffc53a';
export const LEAF = '#2f9e6e';
export const PINK = '#ff9fb2';
export const SOIL = ['#b85c45', '#d9824f', '#f0b06a'];
export const SKY = [
  { top: '#f7a7a0', low: '#ffe0b0', ray: '#ffd08f', cloud: '#fff0dc' },
  { top: '#69c9d6', low: '#d9f3dc', ray: '#a5e2dc', cloud: '#fffdf0' },
  { top: '#ffc53a', low: '#fff0a8', ray: '#ffdb6b', cloud: '#fffbe6' },
  { top: '#ff6a4d', low: '#ffc46b', ray: '#ff8a5a', cloud: '#ffe2b8' },
  { top: '#2c1a4a', low: '#7a3f7d', ray: '#3d2560', cloud: '#5a3673' },
];
const TAU = Math.PI * 2;
const PETAL = [CORAL, SUN, PINK, PAPER];
export const OFF = AIR / 2 / SLOT;
export const LAYER = 11;
export const TALL = 3;
export const DIP = 0.55;
export const JUMP = 52;
export const SLOPE = JUMP * 0.15;

export const WAKE = 1.6;
export const BIG = 0.16;
const SLEEP = '#5b1f5c';
const MARK = [5.5, 13];
const NEXT = [10, 24];
const HOT = ['#f0332b', PAPER];

const TERRACE_DROP = 34;
const TERRACE_EDGE = 11;
const TERRACE_REACH = [0.86, 0.45, 0.17];
const DEEP = [[30, '#86404a'], [62, '#6d2f42'], [112, '#7d3a48'], [168, '#914a4c'], [228, '#a85c4c']];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const back = (x) => {
  const u = clamp(x) - 1;
  return Math.max(0, 1 + 2.7 * u * u * u + 1.7 * u * u);
};
const pounce = (x) => {
  const u = clamp(x);
  return u < 0.6 ? 1.2 * smooth(u / 0.6) : 1.2 - 0.2 * smooth((u - 0.6) / 0.4);
};
const mod = (a, n) => ((a % n) + n) % n;

function seeded(a) {
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}

export function slopes(layers) {
  const h = layers.map((n) => Math.min(n, TALL) * LAYER);
  const n = h.length;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) h[i] = Math.max(h[i], h[mod(i - 1, n)] - SLOPE);
    for (let i = n - 1; i >= 0; i--) h[i] = Math.max(h[i], h[mod(i + 1, n)] - SLOPE);
  }
  return h;
}

export function heightAt(h, x) {
  const n = h.length;
  const q = x - OFF;
  const i = Math.floor(q);
  const f = q - i;
  const a = h[mod(i, n)];
  const b = h[mod(i + 1, n)];
  return a + (b - a) * smooth(f) - Math.min(a, b) * DIP * smooth((0.5 - Math.abs(f - 0.5)) / 0.42 - 0.19);
}

export const swell = (size, sing) => Math.max(1 + sing * 0.22, 1 + size * BIG);

export function fang(size) {
  const q = clamp(size);
  const side = [[1, -0.08], [0.72 + q * 0.83, 0.34 + q * 0.24], [0.5, 0.36]];
  return [...side.map(([x, y]) => [-x, y]), [0, 1.12], ...side.reverse()];
}

export function createStage(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const v = { W: 0, H: 0, dpr: 1, cx: 0, cy: 0, R: 0, u: 1, N: 8, pos: 0, rot: 0, core: 0, wide: 0, scene: 'title', marks: null };
  let skies = [];
  let cam = null;
  let line = null;
  let speed = 0;
  let parts = [];
  let bloom = [];
  let sinks = [];
  let shown = [];
  let owner = null;
  let hills = [0];
  let trackHills = null;
  let trackPaths = null;
  let terraceTrack = null;
  let tiers = [];
  let tierByBars = new Map();
  let laps = [[1, 1]];
  let ease = 1;
  let from = 8;
  let gauge = 0;
  const rnd = seeded(77);
  const decor = (() => {
    const r = seeded(91);
    return Array.from({ length: 32 }, (_, i) => ({
      carrot: i % 3 === 1 ? { x: r() * 0.6 + 0.2, s: 8 + r() * 4, c: i % 2 ? '#ff8a3c' : PINK } : null,
      stones: [26, 26, 150, 190].map((q, j) => ({ x: r(), d: (j < 2 ? 20 : 60) + r() * q, deep: j > 1, a: (j < 2 ? 1.4 : 3) + r() * 2.6, b: (j < 2 ? 1.1 : 2.4) + r() * 1.8, t: r() * 3, c: r() < 0.5 ? '#e9a06d' : '#6b2c3a' })),
      grass: Array.from({ length: 9 }, (_, j) => ({ x: (j + r() * 0.6) / 9, l: 2 + r() * 3.4, t: (r() - 0.5) * 4 })),
    }));
  })();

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

  function ring(rad, amp, n, seed) {
    const p = new Path2D();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * TAU;
      const q = rad + Math.sin(a * n + seed) * amp + Math.sin(a * (n + 3) - seed) * amp * 0.6;
      i ? p.lineTo(Math.cos(a) * q, Math.sin(a) * q) : p.moveTo(q, 0);
    }
    p.closePath();
    return p;
  }

  function resize() {
    v.W = innerWidth;
    v.H = innerHeight;
    v.dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(v.W * v.dpr);
    canvas.height = Math.round(v.H * v.dpr);
    skies = SKY.map((_, i) => paintSky(i));
    cam = null;
    trackPaths = null;
  }

  function aim(s) {
    const G = s.game.state;
    const k = s.game.phaseAt(s.t);
    const slots = G.phase === 'idle' ? BAR : s.game.slots();
    const p = G.phase === 'drop' || G.phase === 'done' ? G.plan : null;
    const go = growth(p, k);
    from = p ? p.from * BAR : slots;
    ease = go.e;
    v.N = from + (slots - from) * ease;
    const to = v.scene === 'play' ? mix(near(v.W, v.H, v.N), far(v.W, v.H, v.N, 'play'), go.wide) : far(v.W, v.H, v.N, v.scene);
    v.wide = v.scene === 'play' ? go.wide : 1;
    if (!cam || cam.scene !== v.scene || v.N < cam.N) cam = { scene: v.scene, from: cam ? { cx: v.cx, cy: v.cy, R: v.R, u: v.u } : to, at: s.now };
    cam.N = v.N;
    Object.assign(v, mix(cam.from, to, smooth((s.now - cam.at) / 0.5)));
    v.low = v.scene === 'play' && v.lowEnabled ? lowLens(v.W, v.H, v.N, !!s.game.track) : null;
    v.track = v.low ? s.game.track : null;
    if (v.low) v.u = v.low.u;
  }

  function aimTerraced(s) {
    const { game } = s;
    const { track, state } = game;
    if (terraceTrack !== track) {
      terraceTrack = track;
      const rings = [...track.terrain.keys()].sort((a, b) => a - b);
      tiers = rings.map((bars, i) => ({
        n: bars * BAR,
        r: bars / rings.at(-1),
        lift: (rings.length - 1 - i) * TERRACE_DROP,
        i,
        hills: slopes(track.terrain.get(bars)),
      }));
      tierByBars = new Map(rings.map((bars, i) => [bars, tiers[i]]));
    }
    const k = state.phase === 'dead' ? game.phaseAt(state.deadAt) + brake(s.t - state.deadAt) : game.phaseAt(s.t);
    const low = trackLens(v.W, v.H, BAR, track, k, tiers[0].r);
    Object.assign(v, { track, low, u: low.u, R: low.wide, cx: low.cx, cy: low.cy, pos: k, rot: 0, slip: 0, wide: 1, N: game.slots() });
    owner = game;
  }

  const tall = (tier, turn) => heightAt(tier.hills, turn * tier.n);
  const baseHeight = (tier, turn) => tier.lift + tall(tier, turn);

  function terracedSpot(k, jump = 0) {
    const p = v.track.point(k);
    const a = tierByBars.get(p.from);
    const b = tierByBars.get(p.bars);
    const hill = tall(a, p.turn) * (1 - p.radial) + tall(b, p.turn) * p.radial;
    const f = smooth(p.radial / 0.72);
    const lift = a.lift * (1 - f) + b.lift * f;
    return v.low.at(p.turn, p.radius, (hill + lift) * v.u + jump);
  }

  function terracedThorn(k, drop) {
    const turn = v.track.point(k).turn;
    const tier = tierByBars.get(v.track.barsAt(k - OFF));
    return v.low.at(turn, tier.r, baseHeight(tier, turn) * v.u + drop);
  }

  function soil(s) {
    const G = s.game.state;
    const n = G.phase === 'idle' ? BAR : s.game.slots();
    if (owner !== s.game) {
      trackHills = v.track && new Map([...v.track.terrain].map(([bars, levels]) => [bars, slopes(levels)]));
      trackPaths = null;
    }
    if (owner !== s.game || shown.length > n) shown = Array.from({ length: n }, (_, i) => (G.phase === 'idle' ? 0 : s.game.layer(i)));
    owner = s.game;
    while (shown.length < n) shown.push(0);
    const q = 1 - Math.exp(-s.dt * 15);
    shown = shown.map((h, i) => {
      const to = G.phase === 'idle' ? 0 : s.game.layer(i);
      const x = h + (to - h) * q;
      return Math.abs(to - x) < 0.004 ? to : x;
    });
    hills = slopes(shown);
    laps = ease >= 1 ? [[n, 1]] : [[from, 1 - ease], [n, ease]];
  }

  function ground(x) {
    let h = 0;
    for (const [n, weight] of laps) h += heightAt(hills, v.pos + ((x - v.pos) * n) / v.N) * weight;
    return h * v.u;
  }

  const place = (i, n) => v.pos + ((i - v.pos) * v.N) / n;

  function turn(s) {
    const G = s.game.state;
    const k = G.phase === 'idle' ? 0 : s.game.phaseAt(s.t);
    const dead = G.phase === 'dead';
    const kd = dead ? s.game.phaseAt(G.deadAt) : 0;
    if (v.track) {
      v.pos = dead ? kd + brake(s.t - G.deadAt) : k;
      v.rot = v.slip = 0;
      return;
    }
    const was = v.pos;
    const seen = v.rot;
    v.pos = (G.s0 || 0) + (dead ? kd + brake(s.t - G.deadAt) : k);
    const base = -angle(v.pos);
    speed = dead || G.phase === 'idle' ? 0 : TAU / v.N / SLOT;
    if (!line || line.game !== s.game || line.t0 !== G.t0) {
      const gap = line ? wrap(v.rot - base) : 0;
      line = { game: s.game, t0: G.t0, at: s.now, gap: Math.abs(gap) > 0.12 ? gap : 0, keep: 0.15 + 0.3 * Math.min(1, Math.abs(gap)) };
    }
    const q = clamp((s.now - line.at) / line.keep);
    v.slip = line.gap * (1 - q) * (1 - q) * (1 + 2 * q);
    if (v.low) v.slip = 0;
    v.rot = base + v.slip;
    v.core += ease < 1 ? -angle(v.pos - was) : wrap(v.rot - seen);
  }

  const angle = (k) => (k / v.N) * TAU;

  function onRim(k, h, fn, rot = v.rot, outer = false, thorn = false) {
    ctx.save();
    if (v.low) {
      const [x, y, size] = thorn && v.terraced && v.track ? terracedThorn(k, h) : outer ? outerSpot(k, h, rot) : lowSpot(k, h, rot);
      ctx.translate(x, y);
      ctx.scale(size, size);
    } else {
      ctx.translate(v.cx, v.cy);
      ctx.rotate(angle(k) + rot);
      ctx.translate(0, -v.R - ground(k) - h);
    }
    fn(ctx);
    ctx.restore();
  }

  function outerSpot(k, h = 0, rot = v.rot) {
    const height = v.track ? trackHeight(v.N / BAR, k / v.N) : ground(k);
    return v.low.at(angle(k) + rot, 1, height + h);
  }

  function trackHeight(bars, turn) {
    return heightAt(trackHills.get(bars), turn * bars * BAR) * v.u;
  }

  function lowSpot(k, h = 0, rot = v.rot) {
    if (!v.track) return outerSpot(k, h, rot);
    if (v.terraced) return terracedSpot(k, h);
    const p = v.track.point(k);
    const a = trackHeight(p.from, p.turn);
    const b = trackHeight(p.bars, p.turn);
    return v.low.at(p.turn * TAU, p.radius, a + (b - a) * p.radial + h);
  }

  function spot(k, h) {
    if (v.low) {
      const [x, y] = lowSpot(k, h);
      return [x, y, -Math.PI / 2];
    }
    const a = angle(k) + v.rot - Math.PI / 2;
    const r = v.R + ground(k) + h;
    return [v.cx + Math.cos(a) * r, v.cy + Math.sin(a) * r, a];
  }

  function burst(k, h, n, colors = PETAL, force = 1, spread = TAU) {
    const [x, y, a] = spot(k, h);
    const drag = speed * v.R * 0.7;
    for (let i = 0; i < n && parts.length < 260; i++) {
      const b = a + (rnd() - 0.5) * spread;
      const s = (60 + rnd() * 170) * force * v.u;
      parts.push({ x, y, vx: Math.cos(b) * s + Math.sin(a) * drag, vy: Math.sin(b) * s - Math.cos(a) * drag, r: rnd() * TAU, w: (rnd() - 0.5) * 12, life: 0, max: 0.5 + rnd() * 0.9, s: (3 + rnd() * 5) * v.u, c: colors[(rnd() * colors.length) | 0] });
    }
  }

  function flowerAt(g, x, y, s, n, rot, color, core = SUN) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.lineWidth = Math.min(Math.max(1, s * 0.09), s * 0.18);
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

  function comes(sp, k, n) {
    if (owner.state.take) return { wait: sp.k - k - (owner.state.t0 - owner.state.origin) / SLOT, back: true };
    const wait = mod(sp.slot - (owner.state.s0 || 0) - k, n);
    const back = sp.born < k - 1;
    return { wait: back && wait > n - OFF - 0.05 ? wait - n : wait, back };
  }

  function awake(sp, k, n) {
    const { wait, back } = comes(sp, k, n);
    return !back || wait >= WAKE ? { on: 0, size: 0 } : { on: 1, size: pounce((WAKE - wait) / 0.4) * smooth(wait / 0.3) };
  }

  function thorn(k0, scale, sing, hurt, wake, sink = 0) {
    const { on, size } = wake;
    const fangShape = on && !v.track;
    onRim(k0, (-2 - sink * 20) * v.u, (g) => {
      const s = v.u * 27 * scale * swell(size, sing);
      const wdt = s * (0.44 - sing * 0.05);
      g.fillStyle = 'rgba(59,29,63,.22)';
      g.beginPath();
      g.ellipse(s * 0.08, s * 0.05, wdt * 1.25, s * 0.12, 0, 0, TAU);
      g.fill();
      g.lineJoin = 'round';
      const body = new Path2D();
      if (fangShape) {
        for (const [x, y] of fang(size)) body.lineTo(x * wdt, -y * s);
      } else {
        body.moveTo(-wdt, s * 0.08);
        body.quadraticCurveTo(-wdt * 0.62, -s * 0.45, s * 0.06, -s * 1.12);
        body.quadraticCurveTo(wdt * 0.72, -s * 0.45, wdt, s * 0.08);
      }
      body.closePath();
      const thick = Math.min(1, size);
      if (!on && !v.track) {
        g.strokeStyle = PAPER;
        g.lineWidth = 5.4 * v.u;
        g.stroke(body);
      }
      if (thick > 0.02) {
        g.strokeStyle = PAPER;
        g.lineWidth = (5.4 + 2.4 * thick) * v.u;
        g.stroke(body);
      }
      g.lineWidth = (2.1 + 1.3 * thick) * v.u;
      g.strokeStyle = INK;
      g.stroke(body);
      g.fillStyle = hurt ? CORAL : on ? HOT[0] : SLEEP;
      g.fill(body);
      g.fillStyle = on ? HOT[1] : PINK;
      g.beginPath();
      if (fangShape) {
        g.moveTo(-wdt * 0.27, -s * 0.78);
        g.lineTo(0, -s * 1.08);
        g.lineTo(wdt * 0.27, -s * 0.78);
      } else {
        g.moveTo(-wdt * 0.17, -s * 0.72);
        g.lineTo(s * 0.06, -s * 1.08);
        g.lineTo(wdt * 0.36, -s * 0.66);
      }
      g.closePath();
      g.fill();
      if (fangShape) {
        g.fillStyle = PAPER;
        for (const q of [-1, 1]) {
          g.beginPath();
          g.moveTo(q * s * 0.04, -s * 0.2);
          g.lineTo(q * s * 0.25, -s * 0.38);
          g.quadraticCurveTo(q * s * 0.28, -s * 0.12, q * s * 0.04, -s * 0.2);
          g.fill();
        }
      } else if (v.track) {
        for (const [color, factor] of [[PAPER, 1.45], [INK, 0.85]]) {
          g.fillStyle = color;
          g.beginPath();
          for (const x of [-0.13, 0.15]) {
            g.moveTo(s * (x + 0.075 * factor), -s * 0.36);
            g.arc(x * s, -s * 0.36, s * 0.075 * factor, 0, TAU);
          }
          g.fill();
        }
        g.fillStyle = PAPER;
      } else {
        g.strokeStyle = PAPER;
        g.lineWidth = s * 0.06;
        g.lineCap = 'round';
        for (const q of [-0.15, 0.15]) {
          g.beginPath();
          g.arc(q * s, -s * 0.36, s * 0.085, 0.2, Math.PI - 0.2);
          g.stroke();
        }
        g.fillStyle = PAPER;
      }
      g.beginPath();
      if (sing > 0.08) g.ellipse(s * 0.01, -s * (on ? 0.06 : 0.15), s * 0.1, s * (0.05 + sing * (on ? 0.05 : 0.12)), 0, 0, TAU);
      else g.ellipse(s * 0.01, -s * (on ? 0.05 : 0.17), s * 0.08, s * 0.025, 0, 0, TAU);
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
    }, v.rot, false, true);
  }

  const rock = [ring(1, 0.012, 17, 1), ring(1, 0.016, 9, 2)];

  function rim(add, cap = Infinity) {
    const p = new Path2D();
    const n = Math.round(v.N * 14);
    for (let i = 0; i < n; i++) {
      const x = (i / n) * v.N;
      const a = angle(x) - Math.PI / 2;
      const r = v.R + Math.min(ground(x), cap) + add;
      i ? p.lineTo(Math.cos(a) * r, Math.sin(a) * r) : p.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    p.closePath();
    return p;
  }

  const turnOf = (map, k) => {
    const m = map.parts.find((q) => k >= q.k && k < q.k + q.len) || map.parts[0];
    return { ring: Math.min(m.ring, map.count - 1), turn: (k - m.k) / (m.bars * BAR) };
  };

  function disc(s) {
    const G = s.game.state;
    const n = G.rings.length;
    G.map.count = n;
    const done = G.show === 'full' ? n : G.show === 'raw' ? 0 : s.game.needle(s.t);
    paintDisc(ctx, v.cx, v.cy, v.R, v.rot, G, {
      done,
      kick: s.kick,
      marks: G.show ? null : G.marks.map((m) => turnOf(G.map, m.k)),
      crack: G.phase === 'dead' && !G.show ? turnOf(G.map, G.failK).turn : null,
    });
    const q = G.show ? s.game.needle(s.t) : done;
    if (q >= n) return;
    const y = v.cy - radius(q, n) * v.R;
    ctx.lineCap = 'round';
    for (const [c, w] of [[INK, 5], [PAPER, 2.2]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * v.u;
      ctx.beginPath();
      ctx.moveTo(v.cx, v.cy - v.R - 2 * v.u);
      ctx.lineTo(v.cx, y);
      ctx.stroke();
    }
    ctx.fillStyle = CORAL;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2 * v.u;
    ctx.beginPath();
    ctx.arc(v.cx, y, (5 + s.kick * 1.5) * v.u, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  function grooves(s) {
    const rings = s.game.state.rings;
    if (!rings || !rings.length) return;
    const lo = Math.min(v.R * 0.36, 40 * v.u) * 1.15 + 8 * v.u;
    const hi = v.R - 20 * v.u;
    if (hi - lo < 6 * v.u) return;
    const wide = Math.min(15 * v.u, (hi - lo) / rings.length);
    ctx.save();
    ctx.translate(v.cx, v.cy);
    ctx.rotate(v.rot);
    const pop = clamp((s.now - (s.pressed || 0)) / 0.5);
    dots(ctx, rings, lo, wide, (i) => {
      const hot = i === rings.length - 1 ? 1 - pop : 0;
      return { line: hot ? PAPER : 'rgba(255,226,190,.34)', thin: Math.max(0.6, wide * (0.09 + hot * 0.4)), fat: Math.max(1.2, wide * (0.42 + hot * 0.5)), note: hot > 0.4 ? PAPER : NOTE[i % NOTE.length] };
    });
    ctx.restore();
  }

  const BANDS = [[1, LEAF], [0.978, '#58bd7e'], [0.945, SOIL[2]], [0.8, SOIL[1]], [0.63, SOIL[0]], [0.48, '#9a4a3c'], [0.36, '#86404a']];

  function lowPlanet(s) {
    const count = 224;
    const steps = Array.from({ length: count }, (_, i) => (i / count) * v.N);
    const trace = (radius, lift, depth = 0) => {
      const path = new Path2D();
      for (const k of steps) {
        const h = v.track && lift === 1 ? trackHeight(v.N / BAR, k / v.N) : ground(k) * lift;
        const [x, y] = v.low.at(angle(k) + v.rot, radius, h, depth);
        path.lineTo(x, y);
      }
      path.closePath();
      return path;
    };
    const under = trace(1, 0, 40 * v.u);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5 * v.u;
    ctx.stroke(under);
    const wall = steps.map((k) => [outerSpot(k), v.low.at(angle(k) + v.rot, 1, 0, 40 * v.u)]);
    const band = (from, to, color) => {
      const path = new Path2D();
      for (let i = 0; i < count; i++) {
        const [a, b] = wall[i], [c, d] = wall[(i + 1) % count];
        const at = (p, q, z) => [p[0] + (q[0] - p[0]) * z, p[1] + (q[1] - p[1]) * z];
        for (const [j, q] of [at(a, b, from), at(a, b, to), at(c, d, to), at(c, d, from)].entries()) j ? path.lineTo(...q) : path.moveTo(...q);
        path.closePath();
      }
      ctx.fillStyle = color;
      ctx.fill(path);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke(path);
    };
    ctx.fillStyle = '#7d3a48';
    ctx.fill(under);
    band(0, 1, '#7d3a48');
    band(0, 0.66, SOIL[0]);
    band(0, 0.3, SOIL[1]);
    BANDS.forEach(([radius, color], i) => {
      const path = trace(radius, clamp((radius - 0.55) / 0.45));
      if (!i) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5 * v.u;
        ctx.stroke(path);
      }
      ctx.fillStyle = color;
      ctx.fill(path);
    });
    for (let i = 0; i < v.N; i++) for (const [j, b] of decor[i].stones.entries()) {
      const radius = [0.88, 0.71, 0.55, 0.42][j];
      const [x, y, size] = v.low.at(angle(i + b.x) + v.rot, radius, 0);
      ctx.fillStyle = j ? b.c : '#c98147';
      ctx.beginPath();
      ctx.ellipse(x, y, (b.a + 1.6) * v.u * size, (b.b + 1) * v.u * size * 0.55, 0, 0, TAU);
      ctx.fill();
    }
    const face = v.low.wide * 0.17;
    ctx.save();
    ctx.translate(v.low.cx, v.low.cy);
    ctx.scale(1, 0.5);
    ctx.fillStyle = SUN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * v.u;
    ctx.beginPath();
    ctx.arc(0, 0, face * (1 + s.kick * 0.05), 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-face * 0.34, -face * 0.1, face * 0.12, 0, TAU);
    ctx.arc(face * 0.34, -face * 0.1, face * 0.12, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, face * 0.32, face * 0.2, face * (0.08 + s.kick * 0.1), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (v.track) drawTracks();
    garden(s);
  }

  function strip(list, top, low) {
    const p = new Path2D();
    list.forEach((q, i) => (i ? p.lineTo(...top(q)) : p.moveTo(...top(q))));
    for (let i = list.length - 1; i >= 0; i--) p.lineTo(...low(list[i]));
    p.closePath();
    return p;
  }

  function terrace(tier) {
    const u = v.u;
    const { at, me, S } = v.low;
    const last = tier.i === tiers.length - 1;
    const inner = tiers[tier.i - 1];
    const count = tier.n * 8;
    const base = tier.lift * u;
    const foot = last ? 0 : tiers[tier.i + 1].lift * u;
    const round = Array.from({ length: count }, (_, i) => {
      const turn = i / count;
      return { turn, h: tall(tier, turn) * u };
    });
    const loop = (r, lift) => {
      const p = new Path2D();
      round.forEach((q, i) => {
        const [x, y] = at(q.turn, r, base + q.h * lift);
        i ? p.lineTo(x, y) : p.moveTo(x, y);
      });
      p.closePath();
      return p;
    };
    const span = 100;
    const front = Array.from({ length: span + 1 }, (_, i) => {
      const turn = me.turn + ((i / span) * 2 - 1) * 0.262;
      return { turn, h: tall(tier, turn) * u };
    });
    const on = (d) => (q) => at(q.turn, tier.r, base + q.h - d * u).slice(0, 2);
    const flat = (d) => (q) => at(q.turn, tier.r, Math.min(base + q.h - 6 * u, base - d * u)).slice(0, 2);
    const DEEPEST = 560;
    const taper = (d) => (last ? tier.r * Math.sqrt(Math.max(0, 1 - (Math.max(0, d) / DEEPEST) ** 2)) : tier.r);
    const deep = (q, d) => at(q.turn, taper(d), base - d * u).slice(0, 2);
    const sole = (q) => (last ? deep(q, DEEPEST) : at(q.turn, tier.r, foot).slice(0, 2));
    const skirt = (top) => {
      if (!last) return strip(front, top, sole);
      const p = new Path2D();
      front.forEach((q, i) => (i ? p.lineTo(...top(q)) : p.moveTo(...top(q))));
      for (let i = 1; i <= 24; i++) p.lineTo(...deep(front[span], Math.sin((i / 24) * Math.PI / 2) * DEEPEST));
      for (let i = 24; i >= 1; i--) p.lineTo(...deep(front[0], Math.sin((i / 24) * Math.PI / 2) * DEEPEST));
      p.closePath();
      return p;
    };

    ctx.lineJoin = 'round';
    const body = skirt(on(0));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.6 * u;
    ctx.stroke(body);
    const rim = loop(tier.r, 1);
    ctx.stroke(rim);
    ctx.fillStyle = LEAF;
    ctx.fill(rim);
    ctx.fillStyle = '#58bd7e';
    ctx.fill(loop(tier.r - (TERRACE_EDGE * 0.4 * u) / S, 0.96));
    ctx.fillStyle = SOIL[2];
    ctx.fill(loop(tier.r - (TERRACE_EDGE * u) / S, 0.86));
    ctx.fillStyle = '#e59a59';
    ctx.fill(loop(tier.r - (TERRACE_EDGE * 2.1 * u) / S, 0.6));
    const inside = inner ? inner.r : 0;
    if (inner) {
      ctx.fillStyle = SOIL[1];
      ctx.fill(loop(inside + (tier.r - inside) * 0.42, 0));
    }
    for (let i = 0; i < tier.n; i++) for (const [j, b] of decor[i % 32].stones.entries()) {
      if (j > 1 && tier.i) continue;
      const r = inside + (tier.r - inside) * (0.28 + 0.5 * ((b.d * 7.3) % 1));
      const [x, y, f] = at((i + b.x) / tier.n, r, base);
      if (x < -8 || x > v.W + 8) continue;
      ctx.fillStyle = b.c === '#6b2c3a' ? '#a9563f' : '#f6c383';
      ctx.beginPath();
      ctx.ellipse(x, y, (b.a + 1.4) * u * f, (b.b + 0.8) * u * f * 0.5, 0, 0, TAU);
      ctx.fill();
    }
    if (inner) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = INK;
      const p = new Path2D();
      for (let i = 0; i <= 120; i++) {
        const [x, y] = at(i / 120, inside + (13 * u) / S, base);
        i ? p.lineTo(x + 3 * u, y) : p.moveTo(x + 3 * u, y);
      }
      ctx.fill(p);
      ctx.restore();
    }

    ctx.save();
    ctx.clip(body);
    const coat = (path, color) => {
      ctx.fillStyle = color;
      ctx.fill(path);
    };
    coat(skirt(on(-1)), LEAF);
    coat(skirt(on(3)), '#58bd7e');
    coat(skirt(on(6)), SOIL[2]);
    coat(skirt(flat(-LAYER * 2)), SOIL[1]);
    coat(skirt(flat(-LAYER)), SOIL[0]);
    coat(skirt(flat(0)), '#9a4a3c');
    if (last) DEEP.forEach(([d, color], i) => coat(skirt((q) => {
      const w = Math.sin(q.turn * TAU * 9 + i * 2) * 3 + Math.sin(q.turn * TAU * 14 - i) * 2.4;
      return deep(q, d + w);
    }), color));
    for (let i = 0; i < tier.n; i++) {
      const D = decor[i % 32];
      const put = (x, d, fn) => {
        const [px, py, f, c] = at((i + x) / tier.n, taper(d), base - d * u);
        if (c < 0.06) return;
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(f * (0.3 + 0.7 * c), f);
        fn();
        ctx.restore();
      };
      for (const b of D.stones) if (last || b.d < 40) put(b.x, last ? b.d : b.d * 0.6, () => {
        ctx.rotate(b.t);
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.a * u, b.b * u, 0, 0, TAU);
        ctx.fill();
      });
      if (D.carrot) put(D.carrot.x, last ? 12 : 8, () => {
        const q = D.carrot.s * u * (last ? 1 : 0.72);
        ctx.fillStyle = D.carrot.c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3 * u;
        ctx.beginPath();
        ctx.moveTo(-q * 0.42, 0);
        ctx.quadraticCurveTo(-q * 0.4, q * 1.1, 0, q * 1.75);
        ctx.quadraticCurveTo(q * 0.4, q * 1.1, q * 0.42, 0);
        ctx.quadraticCurveTo(0, -q * 0.35, -q * 0.42, 0);
        ctx.fill();
        ctx.stroke();
      });
    }
    ctx.restore();

    ctx.strokeStyle = '#1f7a57';
    ctx.lineWidth = 1.8 * u;
    ctx.beginPath();
    front.forEach((q, i) => (i ? ctx.lineTo(...on(0)(q)) : ctx.moveTo(...on(0)(q))));
    ctx.stroke();
    const blade = new Path2D();
    for (let i = 0; i < tier.n; i++) for (const b of decor[i % 32].grass) {
      const turn = (i + b.x) / tier.n;
      const [x, y, f] = at(turn, tier.r, base + tall(tier, turn) * u);
      blade.moveTo(x, y + 1);
      blade.lineTo(x + b.t * u * f, y - (b.l + 1.2) * u * f);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = LEAF;
    ctx.lineWidth = 1.9 * u;
    ctx.stroke(blade);
  }

  function drawTracks() {
    if (!trackPaths) {
      trackPaths = [];
      for (const [bars] of trackHills) {
        const path = new Path2D();
        for (let i = 0; i < 128; i++) {
          const turn = i / 128;
          const [x, y] = v.low.at(turn * TAU, (bars * BAR) / v.N, trackHeight(bars, turn));
          path.lineTo(x, y);
        }
        path.closePath();
        trackPaths.push(path);
      }
      for (const part of v.track.turns) {
        const path = new Path2D();
        for (let i = 0; i <= part.len * 4; i++) {
          const [x, y] = lowSpot(part.k + i / 4);
          path.lineTo(x, y);
        }
        trackPaths.push(path);
      }
    }
    for (const path of trackPaths) {
      ctx.strokeStyle = 'rgba(59,29,63,.58)';
      ctx.lineWidth = 5 * v.u;
      ctx.stroke(path);
      ctx.strokeStyle = '#f0b06a';
      ctx.lineWidth = 2 * v.u;
      ctx.stroke(path);
    }
  }

  function strokeGuide(color, width) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = width + 2.5;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function guide(k) {
    const start = Math.max(0, k) + 0.55;
    const end = start + 1.65;
    const [x, y] = lowSpot(end);
    const [px, py] = lowSpot(end - 0.1);
    if (Math.hypot(x - px, y - py) <= 0.1) return;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const [x, y] = lowSpot(start + (end - start) * i / 12);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const a = Math.atan2(y - py, x - px);
    const size = 7 * v.u;
    ctx.moveTo(x - Math.cos(a - 0.65) * size, y - Math.sin(a - 0.65) * size);
    ctx.lineTo(x, y);
    ctx.lineTo(x - Math.cos(a + 0.65) * size, y - Math.sin(a + 0.65) * size);
    strokeGuide(PAPER, 2.5 * v.u);
    ctx.restore();
  }

  function markThorn(k) {
    const [x, base, scale] = lowSpot(k + OFF);
    const y = base - 39 * v.u * scale - 9;
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(x, y, 6.5, 6.5, 0, 0, TAU);
    strokeGuide(SUN, 3);
    ctx.beginPath();
    ctx.moveTo(x, y - 23);
    ctx.lineTo(x, y - 10);
    ctx.moveTo(x - 5, y - 15);
    ctx.lineTo(x, y - 10);
    ctx.lineTo(x + 5, y - 15);
    strokeGuide(PAPER, 2.5);
    ctx.restore();
  }

  function planet(s) {
    if (v.low) return lowPlanet(s);
    if (s.game.state.take) return disc(s);
    const u = v.u;
    const lid = -6 * u;
    ctx.fillStyle = 'rgba(59,29,63,.2)';
    ctx.beginPath();
    ctx.arc(v.cx + v.R * 0.04, v.cy + 9 * u, v.R + 2 * u, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(v.cx, v.cy);
    ctx.rotate(v.rot);
    const blade = new Path2D();
    for (const [count, z] of laps) for (let i = 0; i < count; i++) {
      if (z < 0.05) continue;
      for (const b of decor[i].grass) {
        const x = place(i + b.x, count);
        const a = angle(x) - Math.PI / 2;
        const r = v.R + ground(x);
        const c = Math.cos(a);
        const q = Math.sin(a);
        blade.moveTo(c * (r - 1), q * (r - 1));
        blade.lineTo(c * (r + b.l * u * z) - q * b.t * u, q * (r + b.l * u * z) + c * b.t * u);
      }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = LEAF;
    ctx.lineWidth = 1.9 * u;
    ctx.stroke(blade);
    const coat = (add, cap, color) => {
      ctx.fillStyle = color;
      ctx.fill(rim(add, cap));
    };
    coat(1.8 * u, Infinity, INK);
    coat(0, Infinity, LEAF);
    coat(-3 * u, Infinity, '#58bd7e');
    coat(lid, Infinity, SOIL[2]);
    coat(lid, LAYER * 2 * u, SOIL[1]);
    coat(lid, LAYER * u, SOIL[0]);
    coat(lid, 0, '#9a4a3c');
    const own = v.R / u;
    DEEP.forEach(([d, color], i) => {
      const q = i < 2 ? Math.min(d, own * [0.27, 0.42][i]) : d;
      if (own - q < 44) return;
      ctx.save();
      ctx.rotate(i * 1.3 + v.core - v.rot);
      ctx.scale(v.R - q * u, v.R - q * u);
      ctx.fillStyle = color;
      ctx.fill(rock[i % 2]);
      ctx.restore();
    });
    const lamp = Math.min(v.R * 0.8, 150 * u);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, lamp);
    glow.addColorStop(0, 'rgba(255,197,58,.42)');
    glow.addColorStop(1, 'rgba(255,197,58,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, lamp, 0, TAU);
    ctx.fill();
    for (const [count, z] of laps) for (let i = 0; i < count; i++) {
      if (z < 0.05) continue;
      const D = decor[i];
      for (const b of D.stones) {
        if (b.deep && b.d > own - 70) continue;
        ctx.save();
        ctx.rotate(angle(place(i + b.x, count)));
        ctx.translate(0, -v.R + Math.min(b.d * u, v.R * 0.5));
        ctx.rotate(b.t);
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.a * u * z, b.b * u * z, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      if (D.carrot) {
        ctx.save();
        ctx.rotate(angle(place(i + D.carrot.x, count)));
        ctx.translate(0, -v.R + 12 * u);
        const q = D.carrot.s * u * z;
        ctx.fillStyle = D.carrot.c;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3 * u;
        ctx.beginPath();
        ctx.moveTo(-q * 0.42, 0);
        ctx.quadraticCurveTo(-q * 0.4, q * 1.1, 0, q * 1.75);
        ctx.quadraticCurveTo(q * 0.4, q * 1.1, q * 0.42, 0);
        ctx.quadraticCurveTo(0, -q * 0.35, -q * 0.42, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
    grooves(s);
    garden(s);
  }

  function garden(s) {
    const G = s.game.state;
    for (const [count, z] of laps) for (let i = 0; i < count; i++) {
      const extra = Math.min(3, Math.floor(shown[i] + 0.02) - TALL);
      if (extra < 1 || z < 0.05) continue;
      const busy = (G.spikes && G.spikes.has(i) ? 0.55 : 1) * z;
      for (let j = 0; j < extra; j++) onRim(place(i + OFF + [-0.24, 0.24, 0.02][j], count), 5 * v.u * busy, (g) => {
        g.strokeStyle = LEAF;
        g.lineWidth = 2 * v.u * z;
        g.beginPath();
        g.moveTo(0, 6 * v.u);
        g.lineTo(0, 0);
        g.stroke();
        flowerAt(g, 0, -2 * v.u, (5.2 + s.kick * 0.8) * v.u * busy, 5, i + j, PETAL[(i + j) % 4], j ? SUN : CORAL);
      }, v.rot, true);
    }
  }

  const share = (total) => {
    const lo = [0, ...STEPS].filter((x) => total >= x).pop();
    const hi = [...STEPS, GOAL].find((x) => total < x) ?? GOAL;
    return { lo, hi, at: (x) => clamp((x - lo) / (hi - lo)) };
  };

  function heart(s) {
    const G = s.game.state;
    if (G.take) return;
    const r = Math.min(v.R * 0.36, 40 * v.u);
    const w = r * 0.3;
    v.heart = v.low ? v.H * 0.73 : Math.min(v.cy, v.H - r - w * 0.5 - (NEXT[1] + 8) * v.u);
    gauge += ((G.total || 0) - gauge) * Math.min(1, s.dt * 4);
    if (Math.abs((G.total || 0) - gauge) < 0.02) gauge = G.total || 0;
    const full = G.phase === 'done' || gauge >= GOAL;
    const q = share(Math.min(gauge, GOAL - 0.001));
    ctx.save();
    ctx.translate(v.low ? v.W * 0.19 : v.cx, v.heart);
    ctx.lineCap = 'butt';
    const arc = (a, b, color, width, alpha = 1) => {
      if (b - a < 0.002) return;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI / 2 + a * TAU, -Math.PI / 2 + b * TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    arc(0, 1, INK, w + 4 * v.u);
    arc(0, 1, '#8d5a63', w);
    const now = full ? 1 : q.at(gauge);
    if (G.phase === 'run') {
      const got = q.at(G.total + worth(G.cleared));
      const may = q.at(G.total + worth(G.cleared + G.spikes.size));
      arc(got, may, PAPER, w * 0.62, 0.45 + 0.2 * Math.sin(s.now * 8));
      arc(now, got, CORAL, w * (1 + s.kick * 0.25));
    }
    arc(0, now, SUN, w);
    if (G.phase === 'run' && G.bars > 1) {
      const k = s.game.phaseAt(s.t);
      const line = [...G.spikes.values()].map((sp) => ({ sp, wait: comes(sp, k, s.game.slots()).wait })).sort((a, b) => b.wait - a.wait);
      line.forEach(({ sp }, i) => {
        const next = i === line.length - 1;
        const [x, y] = next ? NEXT : MARK;
        ctx.save();
        ctx.rotate(angle(sp.slot + OFF) + v.rot);
        ctx.translate(0, -r - w * 0.5 - 3 * v.u);
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-x * v.u, 0);
        ctx.lineTo(0, -y * v.u);
        ctx.lineTo(x * v.u, 0);
        ctx.closePath();
        ctx.strokeStyle = PAPER;
        ctx.lineWidth = (next ? 7 : 3.4) * v.u;
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = (next ? 3.6 : 0) * v.u;
        if (next) ctx.stroke();
        ctx.fillStyle = next ? HOT[0] : SLEEP;
        ctx.fill();
        ctx.restore();
      });
    }
    ctx.fillStyle = SUN;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2 * v.u;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.6 + s.kick * 0.05), 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.07, r * 0.08, 0, TAU);
    ctx.arc(r * 0.22, -r * 0.07, r * 0.08, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    const fear = G.phase === 'run' ? clamp((G.spikes.size - 3) / 5) : 0;
    ctx.ellipse(0, r * 0.2, r * (0.12 + s.party * 0.1), r * (0.05 + s.kick * s.party * 0.16 + fear * 0.12), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function alarm(s) {
    const G = s.game.state;
    if (G.phase !== 'run') return;
    for (let b = 0; b < G.bars; b++) {
      const n = s.game.crowd(b);
      if (n < 6) continue;
      ctx.save();
      if (!v.low) {
        ctx.translate(v.cx, v.cy);
        ctx.rotate(v.rot);
      }
      ctx.strokeStyle = CORAL;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(s.now * (n > 6 ? 24 : 14));
      ctx.lineWidth = (n > 6 ? 8 : 5) * v.u;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const x = b * BAR + (i / 80) * (BAR - 0.05);
        if (v.low) {
          const [px, py] = lowSpot(x, -4 * v.u);
          ctx.lineTo(px, py);
        } else {
          const a = angle(x) - Math.PI / 2;
          const r = v.R + ground(x) - 4 * v.u;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function rabbit(k, h, vel, run, look, spin = 0, dead = 0) {
    onRim(k, h, (g) => {
      if (v.track && lowSpot(k + 0.04)[0] < lowSpot(k - 0.04)[0]) g.scale(-1, 1);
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
    });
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
    if (v.low) ctx.translate(v.low.cx, v.low.cy);
    else ctx.translate(v.cx, v.cy);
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

  function trackDecoration(k, paint) {
    const turn = v.track.point(k + OFF).turn;
    const tier = tierByBars.get(v.track.barsAt(k));
    return { turn, tier, depth: tier.r * Math.cos((turn - v.low.me.turn) * TAU), paint };
  }

  function render(s) {
    const { game, t, now, dt } = s;
    const G = game.state;
    if (v.marks) v.marks.length = 0;
    if (v.terraced && game.track) aimTerraced(s);
    else {
      aim(s);
      soil(s);
      turn(s);
    }
    backdrop(s, now);
    if (s.still) {
      paintDisc(ctx, v.cx, v.cy, v.R, s.still.spin, s.still.rec, { kick: s.kick, crack: s.still.crack });
      return;
    }
    ctx.save();
    const calm = 0.4;
    v.jolt = s.shake > 0 ? [(rnd() - 0.5) * s.shake * 14 * v.u * calm, (rnd() - 0.5) * s.shake * 14 * v.u * calm] : [0, 0];
    ctx.translate(...v.jolt);
    const zoom = v.low ? 1 : 1 + s.kick * (0.018 + s.party * 0.035) * calm;
    v.zoom = zoom;
    const hold = v.R * (1 - v.wide);
    ctx.translate(v.cx, v.cy - hold);
    ctx.scale(zoom, zoom);
    ctx.translate(-v.cx, -v.cy + hold);
    if (!v.low && s.party > 0.02) {
      ctx.save();
      ctx.globalAlpha = s.party * 0.6;
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 7 * v.u;
      ctx.beginPath();
      ctx.arc(v.cx, v.cy, v.R + (40 + (1 - s.kick) * 80) * v.u, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    const terraced = v.terraced && v.track;
    if (!terraced) {
      planet(s);
      alarm(s);
      heart(s);
    }
    const decorations = [];
    let foreground;

    bloom = bloom.filter((b) => now - b.t < b.keep);
    for (const b of bloom) {
      const q = now - b.t;
      const bloomSize = back(q / 0.3) * clamp((b.keep - q) / 0.3);
      for (const [count, weight] of laps) {
        const z = bloomSize * weight;
        if (z < 0.02) continue;
        onRim(place(b.k, count), 8 * v.u * z, (g) => {
          g.strokeStyle = LEAF;
          g.lineWidth = 3 * v.u * Math.min(1, z);
          g.beginPath();
          g.moveTo(0, 9 * v.u * z);
          g.lineTo(0, 0);
          g.stroke();
          flowerAt(g, 0, -4 * v.u, b.s * v.u * z * (1 + s.kick * 0.18), 6, Math.sin(now * 3 + b.k) * 0.25, b.c, b.c === SUN ? CORAL : SUN);
        });
      }
    }

    sinks = sinks.filter((q) => now - q.t < 0.2);
    for (const q of sinks) {
      const age = now - q.t;
      const paint = () => thorn(q.slot + OFF, 1 - age / 0.25, 0, false, { on: 1, size: 0 }, age / 0.2);
      if (terraced) {
        if (age < 0.09) decorations.push(trackDecoration(q.slot, paint));
      } else paint();
    }
    let nextThorn;
    if ((G.phase === 'run' || G.phase === 'dead' || (G.take && G.phase === 'drop')) && !G.show) {
      const k = game.phaseAt(t);
      const still = G.phase === 'dead' ? game.phaseAt(G.deadAt) : k;
      const spikes = [...G.spikes.values()];
      const next = v.track && G.phase === 'run' ? spikes.find((sp) => sp.k + OFF >= k && (terraced || sp.k - k <= 4)) : null;
      if (!terraced && next) nextThorn = next.k;
      else if (!terraced && v.track && G.phase === 'run') guide(k);
      if (v.low && !terraced) spikes.sort((a, b) => lowSpot(a.slot + OFF)[2] - lowSpot(b.slot + OFF)[2]);
      for (const sp of spikes) {
        const grow = back((t - sp.at - 0.04) / 0.22);
        if (grow <= 0) continue;
        const wait = mod(sp.slot - G.s0 - k, game.slots());
        const since = v.track ? (k >= sp.k ? (k - sp.k) * SLOT : Infinity) : (game.slots() - wait) * SLOT;
        const sing = clamp(1 - since / 0.26);
        const shiver = game.crowd(Math.floor(sp.slot / BAR)) >= 6 ? Math.sin(now * 60 + sp.slot * 2) * 0.02 : 0;
        const hurt = G.phase === 'dead' && s.hurt === sp.slot;
        const cue = hurt ? { on: 1, size: pounce((t - G.deadAt) / 0.2) } : awake(sp, still, game.slots());
        if (sp === next) cue.on = 1;
        if (terraced) {
          const p = trackDecoration(sp.k);
          const ahead = sp.k - k;
          const reach = TERRACE_REACH[p.tier.i];
          const show = ahead > 10 ? 0 : back(((reach - (p.turn - v.low.me.turn)) * p.tier.n) / 0.8);
          const scale = grow * show;
          if (!scale) continue;
          const highlight = sp === next || hurt ? cue : { on: 0, size: 0 };
          p.paint = () => thorn(sp.k + OFF, scale, sing, hurt, highlight);
          if (sp === next && p.depth >= 0) foreground = p.paint;
          else decorations.push(p);
          continue;
        }
        ctx.save();
        const ahead = comes(sp, k, game.slots()).wait;
        if (v.low && !cue.on) ctx.globalAlpha = 1 - 0.25 * smooth((ahead - 6.65) / 3);
        const scale = v.track ? grow * (0.7 + 0.3 * v.track.point(sp.slot).radius) : grow;
        thorn(sp.slot + OFF + shiver, scale, sing, hurt, cue);
        ctx.restore();
      }
    }
    if (terraced) {
      decorations.sort((a, b) => a.depth - b.depth);
      for (let i = tiers.length - 1; i >= 0; i--) {
        terrace(tiers[i]);
        for (const q of decorations) if (q.tier === tiers[i] && q.depth < 0) q.paint();
      }
      for (const q of decorations) if (q.depth >= 0) q.paint();
    }
    petals(dt);
    if (G.phase === 'dead') {
      const q = t - G.deadAt;
      rabbit(G.s0 + game.phaseAt(G.deadAt) - q * 0.6, 26 * v.u + (q * 330 - q * q * 520) * v.u, 0, 0, false, -q * 11, 1);
    } else if (G.phase !== 'idle') {
      let h = game.height(t);
      let last = G.taps[G.taps.length - 1];
      let spin = 0;
      const party = G.phase === 'drop' || G.phase === 'done';
      if (party) {
        if (s.auto !== undefined && !(s.auto < last)) last = s.auto;
        const q = (t - last) / (AIR * 1.1);
        h = q >= 0 && q <= 1 ? 4 * q * (1 - q) * 1.25 : 0;
        spin = q >= 0 && q <= 1 ? q * TAU : 0;
      }
      const q = clamp((t - last) / AIR);
      const vel = h > 0 ? (1 - 2 * q) * 1.6 : 0;
      v.hop = h * JUMP * v.u;
      ctx.save();
      ctx.translate(v.cx, v.cy);
      ctx.rotate(-v.slip);
      ctx.translate(-v.cx, -v.cy);
      rabbit(v.pos, v.hop, vel, v.pos, party || s.smile > now, spin);
      ctx.restore();
    }
    if (foreground) foreground();
    if (nextThorn !== undefined) markThorn(nextThorn);
    ctx.restore();
    if (s.flash > 0) {
      ctx.fillStyle = PAPER;
      ctx.globalAlpha = s.flash * 0.6;
      ctx.fillRect(0, 0, v.W, v.H);
      ctx.globalAlpha = 1;
    }
  }

  function tally(live, done, y) {
    const n = live + done;
    if (!n) return;
    const gap = Math.min(24, (v.W - 130) / n);
    for (let i = 0; i < n; i++) {
      const x = v.W / 2 + (i - (n - 1) / 2) * gap;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (i < done) {
        ctx.fillStyle = SOIL[1];
        ctx.moveTo(-10, 6);
        ctx.quadraticCurveTo(-8, -7, 0, -7);
        ctx.quadraticCurveTo(8, -7, 10, 6);
      } else {
        ctx.fillStyle = '#7a2a72';
        ctx.moveTo(-6, 6);
        ctx.quadraticCurveTo(-4, -3, 0.5, -11);
        ctx.quadraticCurveTo(4, -3, 6, 6);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function pill(text, x, y, size, fill, ink = PAPER) {
    ctx.save();
    ctx.font = `${size}px Jua`;
    const w = ctx.measureText(text).width + size * 1.7;
    const h = size * 2;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 9, h / 2 + 3);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.restore();
    word(text, x, y, size, ink, { shadow: ink === PAPER });
    return { x: x - w / 2 - 4, y: y - h / 2 - 4, w: w + 8, h: h + 12 };
  }

  function mini(rec, x, y, r, spin, o = {}) {
    if (o.plank) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(x - r * 1.55, y + r * 0.92, r * 3.1, r * 0.36, r * 0.1);
      ctx.fill();
      ctx.fillStyle = SOIL[1];
      ctx.beginPath();
      ctx.roundRect(x - r * 1.5, y + r * 0.96, r * 3, r * 0.24, r * 0.08);
      ctx.fill();
    }
    paintDisc(ctx, x, y, r, spin, rec, { kick: 0, crack: o.crack });
    return { x: x - r - 4, y: y - r - 4, w: r * 2 + 8, h: r * 2 + 12 };
  }

  function lives(left, all, y) {
    for (let i = 0; i < all; i++) {
      const x = v.W / 2 + (i - (all - 1) / 2) * 26;
      const on = i < left;
      ctx.fillStyle = on ? '#2a1535' : 'rgba(59,29,63,.25)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, TAU);
      ctx.fill();
      ctx.stroke();
      if (on) {
        ctx.fillStyle = SUN;
        ctx.beginPath();
        ctx.arc(x, y, 3.4, 0, TAU);
        ctx.fill();
      } else {
        ctx.strokeStyle = CORAL;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 7, y - 6);
        ctx.lineTo(x - 1, y + 1);
        ctx.lineTo(x + 1, y - 2);
        ctx.lineTo(x + 7, y + 6);
        ctx.stroke();
      }
    }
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
    } else if (kind === 'back') {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(3.5, -8);
      ctx.lineTo(-5, 0);
      ctx.lineTo(3.5, 8);
      ctx.stroke();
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

  return {
    v,
    resize,
    render,
    burst,
    spot,
    ground,
    tally,
    word,
    icon,
    pill,
    mini,
    lives,
    hand,
    clearParts() {
      parts = [];
      bloom = [];
      sinks = [];
    },
    look(scene, low, terraced = false) {
      v.scene = scene;
      v.lowEnabled = low;
      v.terraced = terraced;
    },
    sink(slot, now) {
      sinks.push({ slot, t: now });
    },
    bloomAll(slots, now, keep) {
      bloom = slots.map((s, i) => ({ k: s + OFF, t: now + i * 0.03, keep, s: 13, c: PETAL[i % 4] }));
    },
  };
}

import { TOWER } from './tower.js';
import { DOLL } from './dolls.js';
import { LOFT_DIAL, HOURS } from './clock-hand.js';
import { FACE } from './boss-chime.js';
import { LOOK } from './look.js';
import { lamp, lift } from './render-kit.js';

const TAU = Math.PI * 2;
const L = LOOK[2];
const CHAIN = 24;
const RISE = 6;
const FOLD_TIME = 0.18;
const FOLDS = 8;
const PATH = [0, 1, 2, 3, 4].map((i) => {
  const a = ((8 + i * 17) / 180) * Math.PI;
  return [66 + 130 * Math.cos(a), 598 - 88 * Math.sin(a)];
});
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const mod = (v, n) => ((v % n) + n) % n;

export function light(g, x, y, r, rgb, k) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255,255,240,${0.9 * k})`);
  gr.addColorStop(0.35, `rgba(${rgb},${0.8 * k})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

export function createTowerParts(g, put, cog) {
  const boxed = (x, y, w, h, fn) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    fn();
    g.restore();
  };

  function spun(name, x, y, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    put(name, 0, 0);
    g.restore();
  }

  function chain(x, y0, y1, off) {
    boxed(x - 10, y0, 20, y1 - y0, () => {
      for (let y = y0 - CHAIN + mod(off, CHAIN); y < y1; y += CHAIN) put('chain', x, y);
    });
  }

  function works(sim, pos) {
    const { x, y, w, h } = L.pit;
    const drive = sim.movers.wheel.a * 0.35 + pos * TAU;
    boxed(x, y, w, h, () => {
      L.cogs.forEach(([cx, cy, , ratio, at], i) => cog(`cog${i}`, cx, cy, drive * ratio + at));
      const sh = g.createLinearGradient(0, y, 0, y + 26);
      sh.addColorStop(0, 'rgba(8,4,16,0.75)');
      sh.addColorStop(1, 'rgba(8,4,16,0)');
      g.fillStyle = sh;
      g.fillRect(x, y, w, 26);
    });
  }

  function dolls(st, t) {
    const dl = st.dolls;
    const leaving = st.state === 'S1>S2' ? clamp01(1 - (t - st.drumAt) / 0.5) : 0;
    const show = dl.on ? 1 : leaving;
    const [y0, y1] = L.groove;
    dl.chains.forEach((ch, c) => {
      const slip = t - ch.slipAt < 0.5 ? Math.sin(t * 90) * 1.2 : 0;
      chain(ch.x + slip, y0, y1, ch.y);
      if (dl.on && dl.dolls.some((d) => d.c === c && !d.down && d.target.y > DOLL.line - 45)) lamp(g, ch.x, y1 + 1, 6, t % 0.3 < 0.15 ? 1 : 0.2);
    });
    if (!show) return;
    g.save();
    g.globalAlpha *= show;
    for (const d of [...dl.dolls].sort((a, b) => a.target.y - b.target.y)) {
      const y = d.target.y;
      if (y < DOLL.top - 1) continue;
      const up = clamp01((y - DOLL.top + 1) / RISE);
      const fold = d.down ? clamp01((t - d.hitAt) / FOLD_TIME) : 1 - up;
      put(`doll${Math.round(fold * 4)}`, d.target.x, y);
    }
    g.restore();
  }

  function path(st, t) {
    const go = st.state === 'S2' || st.state === 'S3' || (st.state === 'S5' && st.trans.mode === 'wait');
    if (!go) return;
    PATH.forEach(([x, y], i) => {
      if (Math.floor(t * 9) % 7 === i) light(g, x, y, 17, '255,170,60', 0.9);
    });
    const beat = t % 0.5 < 0.3 ? 1 : 0.2;
    lamp(g, TOWER.shaft.x1, TOWER.shaft.doorTop - lift(23), 5, beat);
  }

  function car(sim) {
    const c = sim.movers.car, S = TOWER.shaft;
    const top = c.y + L.car.h - 2, end = L.car.rod[1];
    if (end > top) boxed(S.x0 - 4, top, 60, end - top + 8, () => put('rod', 44, L.car.rod[0]));
    const lean = Math.max(-1, Math.min(1, (S.doorTop - 30 - c.y) / 30));
    put(`car${Math.round((lean + 1) * 2)}`, 44, c.y);
  }

  function wheel(sim) {
    const w = sim.movers.wheel, K = TOWER.wheel;
    if (w.z <= 0) return;
    const unit = TAU / 36, k = Math.round(w.a / unit);
    g.save();
    g.globalAlpha *= Math.min(1, w.z * 2);
    g.translate(K.x, K.y);
    g.scale(0.75 + 0.25 * w.z, 0.75 + 0.25 * w.z);
    g.rotate(w.a - k * unit);
    put(`wheel${mod(k, 6)}`, 0, 0);
    g.restore();
  }

  function floor(sim) {
    const fl = sim.movers.floor;
    const k = Math.round(fl.open * FOLDS);
    fl.leaves.forEach((lf, i) => {
      const full = Math.PI / 2 - lf.s * fl.rest;
      spun(`leaf${i}${k}`, lf.p[0], lf.p[1], lf.s * full * (fl.open - k / FOLDS));
    });
  }

  return {
    chain,
    under(sim, t, pos) {
      works(sim, pos);
      path(sim.stage, t);
      dolls(sim.stage, t);
    },
    over(sim) {
      wheel(sim);
      floor(sim);
      car(sim);
    },
    hang(bo) {
      const R = TOWER.roof;
      g.beginPath();
      R.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.lineTo(R.at(-1)[0], 560);
      g.lineTo(R[0][0], 560);
      g.clip();
      const e = 1 - bo.z;
      g.fillStyle = `rgba(20,10,38,${0.62 * bo.z})`;
      g.beginPath();
      g.arc(LOFT_DIAL.x, LOFT_DIAL.y, LOFT_DIAL.r + 1, 0, TAU);
      g.fill();
      g.translate(0, -e * 300);
      for (const s of [-1, 1]) chain(FACE.x + s * 62, -40, 176, 0);
    },
    dial(hd, t) {
      const D = LOFT_DIAL;
      const at = (phi) => [D.x + Math.sin(phi) * 69, D.y + Math.cos(phi) * 69 - lift(2.6)];
      for (let i = 0; i < HOURS; i++) {
        const [x, y] = at((i * Math.PI) / HOURS);
        if (hd.side && i <= hd.level) lamp(g, x, y, 4.4, 1);
        else if (i > hd.level && Math.floor(t * 5) % HOURS === i) lamp(g, x, y, 4, 0.8);
      }
      const [gx, gy] = at(Math.PI);
      if (hd.done || t % 0.8 < 0.45) light(g, gx, gy, hd.done ? 22 : 16, '60,235,110', 1);
    },
  };
}

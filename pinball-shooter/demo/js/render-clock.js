import { DIAL, HOURS } from './clock-hand.js';
import { lamp, lift } from './render-kit.js';

const TAU = Math.PI * 2;
const HOUR = Math.PI / HOURS;

function light(g, x, y, r, rgb, k) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255,255,240,${0.9 * k})`);
  gr.addColorStop(0.35, `rgba(${rgb},${0.8 * k})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

export function createClock(g, put) {
  function turned(name, n, phi, x, y) {
    const unit = TAU / n, k = Math.round(phi / unit);
    g.save();
    g.translate(x, y);
    g.rotate(-(phi - k * unit));
    put(`${name}${((k % n) + n) % n}`, 0, 0);
    g.restore();
  }

  function plate(open) {
    const { x, y } = DIAL;
    if (open > 0) put('well', x, y);
    if (open < 1) {
      for (const s of [-1, 1]) {
        g.save();
        g.beginPath();
        g.arc(x, y + 1.4, DIAL.r - 7, 0, TAU);
        g.clip();
        g.beginPath();
        g.rect(s < 0 ? x - 240 - open * 114 : x + open * 114, y - 130, 240, 260);
        g.clip();
        put('dial', x + s * open * 114, y);
        g.restore();
      }
    }
    put('rim', x, y);
  }

  function lamps(hd, t) {
    const at = (phi) => [DIAL.x + Math.sin(phi) * 87, DIAL.y + Math.cos(phi) * 87 - lift(3.8)];
    const beat = t % 0.8 < 0.45;
    for (const side of hd.side ? [hd.side] : [-1, 1]) {
      for (let i = 0; i < HOURS; i++) {
        const [x, y] = at(side * i * HOUR);
        if (i <= hd.level && hd.side) lamp(g, x, y, 5, 1);
        else if (i > hd.level && Math.floor(t * 5) % HOURS === i) lamp(g, x, y, 4, 0.8);
      }
    }
    const [gx, gy] = at(Math.PI);
    if (hd.done || beat) light(g, gx, gy, hd.done ? 22 : 16, '60,235,110', 1);
  }

  return {
    table(hd, bo, t) {
      plate(bo.hatch);
      if (bo.hatch > 0) return;
      if (hd.want || hd.done) lamps(hd, t);
      if (hd.z <= 0) return;
      const { x, y } = DIAL;
      const jolt = Math.max(0, 1 - (t - hd.hitAt) / 0.25), shake = Math.sin(t * 95) * jolt * 0.02;
      g.save();
      g.globalAlpha *= Math.min(1, hd.z * 3);
      g.translate(x, y);
      g.scale(0.8 + 0.2 * hd.z, 0.8 + 0.2 * hd.z);
      turned('hand', 12, hd.phi + shake, 0, 0);
      put('hub', 0, 0);
      g.restore();
    },
  };
}

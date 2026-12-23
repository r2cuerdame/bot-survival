import { setInput, flipperPose } from '../js/physics.js';
import { FLIPPER, BALL_R } from '../js/table.js';

export function rng(seed) {
  let s = (seed * 7919) >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const ANY_AIM = { L: [0.45, 0.95], R: [0.45, 0.95] };

export function makePlayer(r, input = setInput, aim = ANY_AIM) {
  const pick = (side) => aim[side][0] + r() * (aim[side][1] - aim[side][0]);
  const p = { L: { at: 0, up: false }, R: { at: 0, up: false }, pull: 0 };
  return (sim) => {
    const b = sim.ball, t = sim.t;
    if (b.mode === 'lane' && !sim.holdBall && Math.abs(b.vy) < 1 && !sim.plunger.held && t >= p.pull) {
      input(sim, 'P', true);
      p.pull = t + 0.3 + r() * 0.7;
    } else if (sim.plunger.held && t >= p.pull) {
      input(sim, 'P', false);
      p.pull = t + 1;
    }
    for (const side of ['L', 'R']) {
      const f = sim.flippers[side], me = p[side];
      if (f.held) {
        if (t >= me.at) { input(sim, side, false); me.at = t + 0.08; }
        continue;
      }
      if (me.up) {
        if (t >= me.at) { me.up = false; input(sim, side, true); me.at = t + 0.16; }
        continue;
      }
      if (b.mode !== 'field' || t < me.at || b.vy < -50) continue;
      const q = flipperPose(f);
      const ux = (q.tx - q.px) / FLIPPER.len, uy = (q.ty - q.py) / FLIPPER.len;
      const along = ((b.x - q.px) * ux + (b.y - q.py) * uy) / FLIPPER.len;
      const off = Math.abs((b.x - q.px) * uy - (b.y - q.py) * ux) - BALL_R - 8;
      me.aim ??= pick(side);
      const along2 = along + (Math.abs(b.vx) * 0.03) / FLIPPER.len;
      const lead = Math.max(6, b.vy * 0.03);
      if (along2 > me.aim && along < 1.1 && off < lead) {
        me.up = true;
        me.at = t + r() * 0.03;
        me.aim = pick(side);
      }
    }
  };
}

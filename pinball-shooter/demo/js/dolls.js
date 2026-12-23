import { emit } from './physics.js';

export const DOLL = { hw: 17, hh: 14, gap: 74, top: 352, line: 606, speed: 9, slip: 74, slipTime: 0.5, chains: [142, 352], perChain: 3 };

export function createDolls(sim, st) {
  const D = DOLL;
  const dl = { on: false, slips: 0, chains: D.chains.map((x) => ({ x, y: 0, rewind: 0, v: 0, slipAt: -9 })), dolls: [] };
  D.chains.forEach((x, c) => {
    for (let k = 0; k < D.perChain; k++) {
      const d = { id: `D${c + 1}${'abc'[k]}`, c, k, down: true, hitAt: -9, wait: false };
      d.target = {
        id: d.id, x, y: 0, hw: D.hw, hh: D.hh, e: 0.45, solid: false, svy: 0,
        onHit(s, jn, v) {
          if (d.down) return;
          d.down = true;
          d.hitAt = s.t;
          st.score += 600;
          emit(s, 'doll.hit', d.id, { jn: +jn.toFixed(1), v: +v.toFixed(1), x });
        },
      };
      dl.dolls.push(d);
      sim.targets.push(d.target);
    }
  });
  return dl;
}

export function startDolls(sim, dl) {
  dl.on = true;
  for (const ch of dl.chains) Object.assign(ch, { y: 0, rewind: 0, v: 0, slipAt: -9 });
  for (const d of dl.dolls) d.down = false;
  emit(sim, 'chain.start', 'CH');
}

export function dollsOff(dl) {
  dl.on = false;
  for (const d of dl.dolls) {
    d.down = true;
    d.target.solid = false;
  }
}

export const dollsCleared = (dl) => dl.on && dl.dolls.every((d) => d.down);

const near = (b, t, pad) => b.mode === 'field' && Math.abs(b.x - t.x) < t.hw + b.r + pad && Math.abs(b.y - t.y) < t.hh + b.r + pad;

export function tickDolls(sim, dl, dt) {
  if (!dl.on) return;
  const D = DOLL, b = sim.ball;
  dl.chains.forEach((ch, c) => {
    const mine = dl.dolls.filter((d) => d.c === c);
    const alive = mine.filter((d) => !d.down);
    const blocked = alive.some((d) => d.target.solid && near(b, d.target, 1));
    ch.v = !alive.length || blocked ? 0 : ch.rewind > 0 ? -D.slip / D.slipTime : D.speed;
    ch.y += ch.v * dt;
    if (ch.rewind > 0) ch.rewind = Math.max(0, ch.rewind + ch.v * dt);
    for (const d of mine) {
      d.target.y = D.top + ch.y - d.k * D.gap;
      d.target.svy = ch.v;
      const shown = !d.down && d.target.y >= D.top - 1;
      if (!shown) d.target.solid = false;
      else if (!d.target.solid && !near(b, d.target, 2)) d.target.solid = true;
    }
    if (ch.rewind <= 0 && alive.some((d) => d.target.y >= D.line)) {
      ch.rewind = D.slip;
      ch.slipAt = sim.t;
      dl.slips += 1;
      const back = mine.filter((d) => d.down).sort((p, q) => q.k - p.k)[0];
      if (back) back.down = false;
      emit(sim, 'chain.slip', `CH${c + 1}`, { back: back ? back.id : '' });
    }
  });
}

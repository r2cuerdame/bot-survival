import { LOFT_DIAL } from './clock-hand.js';
import { FACE } from './boss-chime.js';
import { bossPips } from './boss.js';
import { lift } from './render-kit.js';
import { light } from './render-tower.js';

const TAU = Math.PI * 2;

export function createClock(g, put, tower) {
  function turned(name, n, phi, x, y) {
    const unit = TAU / n, k = Math.round(phi / unit);
    g.save();
    g.translate(x, y);
    g.rotate(-(phi - k * unit));
    put(`${name}${((k % n) + n) % n}`, 0, 0);
    g.restore();
  }

  function eyes(bo, t, ball) {
    const x = FACE.x, y = FACE.y - 6.5 - lift(26);
    const hurt = t - bo.hitAt < 0.16, angry = bossPips(bo) <= 5;
    const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy) || 1;
    for (const s of [-1, 1]) {
      const cx = x + s * 17;
      g.fillStyle = angry ? '#FF3A20' : '#7CFFB0';
      g.beginPath();
      g.ellipse(cx + (dx / d) * 4, y + (dy / d) * 2, 5.4, hurt ? 1.3 : 5.4, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#FFFFF0';
      g.beginPath();
      g.arc(cx + (dx / d) * 4 - 1, y + (dy / d) * 2 - 1, hurt ? 0.7 : 1.9, 0, TAU);
      g.fill();
      g.fillStyle = '#5A2A14';
      g.beginPath();
      g.moveTo(cx - s * 12, y - 1);
      g.lineTo(cx - s * 12, y - 9);
      g.lineTo(cx + s * 12, y - 9);
      g.lineTo(cx + s * 12, y - 6);
      g.fill();
    }
  }

  function bells(bo, t) {
    bo.bells.forEach((bell, i) => {
      const age = t - bo.bellAt[i], ring = age < 0.7 ? Math.sin(age * 60) * 2.6 * (1 - age / 0.7) : 0;
      const live = bo.mode === 'fight' && (bo.phase === 1 ? bo.bellHp[i] > 0 : bo.phase === 2 && !bo.coverOpen);
      put(`bell${live ? 1 : 0}`, bell.x + ring, bell.y);
      if (live) light(g, bell.x + ring, bell.y - lift(27), 13, '255,90,30', 0.35 + 0.3 * Math.sin(t * 7));
    });
  }

  function pendulum(bo) {
    const lit = bo.phase === 3 && bo.mode === 'fight' ? 1 : 0;
    const k = Math.max(-3, Math.min(3, Math.round(bo.swing / 0.2)));
    g.save();
    g.translate(FACE.x, FACE.y);
    g.rotate(-(bo.swing - k * 0.2));
    put(`pend${lit}${k + 3}`, 0, 0);
    g.restore();
  }

  return {
    boss(bo, t, ball) {
      if (bo.mode === 'off' || bo.mode === 'vent' || bo.z <= 0) return;
      const { x, y } = FACE;
      const recoil = Math.max(0, 1 - (t - bo.hitAt) / 0.18);
      g.save();
      tower.hang(bo);
      g.translate(0, -recoil * Math.min(4, 1 + bo.hitJn / 250));
      bells(bo, t);
      put(bo.coverOpen ? 'face1' : 'face0', x, y);
      if (bo.coverOpen) {
        const left = bo.openUntil - t, k = left < 3 && t % 0.3 < 0.15 ? 0.2 : 0.5;
        light(g, x, y + 26 - lift(20), 30, '255,120,30', k + 0.15 * Math.sin(t * 9));
      }
      eyes(bo, t, ball);
      put('roof', x, y);
      pendulum(bo);
      g.restore();
    },
    table(hd, bo, t) {
      if (bo.hatch > 0) return;
      if (hd.want || hd.done) tower.dial(hd, t);
      if (hd.z <= 0) return;
      const { x, y } = LOFT_DIAL;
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

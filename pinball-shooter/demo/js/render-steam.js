import { BOSS, VENT } from './boss.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function puff(g, x, y, r, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(238,244,248,${a})`);
  gr.addColorStop(1, 'rgba(238,244,248,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

export function drawVentSlats(g, bo, t) {
  const { x } = VENT, y = VENT.y + 1.7;
  const k = t - bo.ventAt;
  const open = k < 1 ? Math.min(1, k / 0.08) * clamp01((1 - k) / 0.15) : 0;
  if (open > 0) {
    g.fillStyle = `rgba(255,106,26,${0.8 * open})`;
    g.fillRect(x - 15, y - 5, 30, 10);
  }
  for (let i = 0; i < 4; i++) {
    const w = 6 - open * 3.6;
    g.fillStyle = '#A8712F';
    g.fillRect(x - 14 + i * 7.6, y - 4.8, w, 9.6);
    g.fillStyle = '#E8B96A';
    g.fillRect(x - 14 + i * 7.6, y - 4.8, Math.min(1.2, w), 9.6);
  }
}

export function drawSteam(g, bo, t) {
  const k = t - bo.ventAt;
  if (k < 1) {
    for (let i = 0; i < 7; i++) {
      const p = (k * 2.4 + i / 7) % 1;
      const fade = clamp01((1 - k) / 0.2);
      puff(g, VENT.x + Math.sin(i * 2.1 + k * 5) * 16 * p, VENT.y - 6 - p * 54, 8 + p * 16, 0.26 * (1 - p) * fade);
    }
  }
  if (bo.mode === 'morph') {
    const m = t - bo.since;
    for (const s of [-1, 1]) puff(g, BOSS.x + s * ((bo.bells ? 100 : 74) + m * 26), BOSS.y + 6 - m * 20, 12 + m * 20, 0.35 * clamp01(1 - m / 0.6));
  }
}

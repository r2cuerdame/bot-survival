import { PX } from './art.js';

const TILT = Math.tan(Math.acos(1864 / 1920));
export const lift = (z) => (z - 9) * TILT;

export function lamp(g, x, y, r, k) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r * (1 + k * 1.6));
  gr.addColorStop(0, k > 0.5 ? '#FFF1C9' : '#7A4A22');
  gr.addColorStop(0.4, k > 0.5 ? '#FF9428' : '#4A2A14');
  gr.addColorStop(1, 'rgba(255,148,40,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r * (1 + k * 1.6), 0, Math.PI * 2);
  g.fill();
}

export function gearSpin(g, img, frame, x, y, s, rot) {
  const [sx, sy, w, h] = frame;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.drawImage(img, sx, sy, w, h, (-w / PX / 2) * s, (-h / PX / 2) * s, (w / PX) * s, (h / PX) * s);
  g.restore();
}

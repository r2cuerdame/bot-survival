const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };

export const DAWN = { near: [0.15, 1.45], ticks: [0.75, 1.45, 2.15], flip: 2.6, roll: 0.62, free: 3.5, back: [4.35, 5.5], end: 5.7, wide: 0.7 };

export function makeDawn(office) {
  let t = -1, light = 0, cue = 0;
  const { camera, wallClock } = office;
  const push = () => ease((t - DAWN.near[0]) / (DAWN.near[1] - DAWN.near[0])) * (1 - ease((t - DAWN.back[0]) / (DAWN.back[1] - DAWN.back[0])));
  return {
    start() { t = 0; cue = 0; light = 0; },
    stop() { t = -1; light = 0; office.morning(0); },
    skip() { if (t < DAWN.free) return false; t = Math.max(t, DAWN.back[0]); return true; },
    hasten() { if (t >= 0 && t < DAWN.flip - 0.25) { t = DAWN.flip - 0.25; cue = DAWN.ticks.length; } },
    get t() { return t; },
    get dim() { return t < 0 ? 0 : 0.62 * ease(t / 0.8) * (1 - ease((t - DAWN.flip - 0.3) / 1.3)); },
    drive(dt, sound) {
      if (t < 0) return false;
      const was = t; t += dt;
      while (cue < DAWN.ticks.length && t >= DAWN.ticks[cue]) { sound.tock(cue); cue++; }
      if (was < DAWN.flip && t >= DAWN.flip) sound.turn();
      if (was < DAWN.flip + DAWN.roll && t >= DAWN.flip + DAWN.roll) sound.chime();
      light = ease((t - DAWN.flip - 0.35) / 1.8);
      return t >= DAWN.end;
    },
    face() {
      const u = (t - DAWN.flip) / DAWN.roll;
      if (u >= 1) office.tell('06:00'); else if (u > 0) office.tell('05:59', '06:00', ease(u)); else office.tell(t % 1 < 0.7 ? '05:59' : '05 59');
      const pulse = u >= 1 ? 0.5 * Math.exp(-(t - DAWN.flip - DAWN.roll) * 1.6) : 0;
      office.clockGlow(1 + pulse);
    },
    frame() {
      office.morning(light);
      const k = push(); if (k <= 0) return;
      const p = wallClock.position, d = wallClock.scale.x / DAWN.wide / 2 / Math.tan(camera.fov * Math.PI / 360) / camera.aspect;
      camera.position.x += (p.x - camera.position.x) * k; camera.position.y += (p.y - d * 0.13 - camera.position.y) * k; camera.position.z += (p.z + d - camera.position.z) * k;
    }
  };
}

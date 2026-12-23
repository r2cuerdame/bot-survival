const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };

export const DAWN = { near: [0.15, 1.35], ticks: [0.6, 1.3, 2.0], flip: 2.35, roll: 0.42, bell: 3.0, free: 3.3, pan: [3.95, 4.55], page: [4.6, 5.15], back: [5.45, 6.35], end: 6.45, brief: { back: [4.2, 5.3], end: 5.45 }, wide: 0.7, leaf: 0.46 };

export function makeDawn(office) {
  let t = -1, light = 0, cue = 0, leaf = false;
  const { camera, wallClock, pad } = office, past = (was, at) => was < at && t >= at, back = () => (leaf ? DAWN.back : DAWN.brief.back);
  const push = () => ease((t - DAWN.near[0]) / (DAWN.near[1] - DAWN.near[0])) * (1 - ease((t - back()[0]) / (back()[1] - back()[0])));
  return {
    start(turns) { t = 0; cue = 0; light = 0; leaf = turns; },
    stop() { t = -1; light = 0; office.morning(0); },
    skip() { if (t < DAWN.free) return false; t = Math.max(t, back()[0]); return true; },
    hasten() { if (t >= 0 && t < DAWN.flip - 0.25) { t = DAWN.flip - 0.25; cue = DAWN.ticks.length; } },
    get t() { return t; },
    get dim() { return t < 0 ? 0 : 0.62 * ease(t / 0.8) * (1 - ease((t - DAWN.flip - 0.3) / 1.3)); },
    drive(dt, sound) {
      if (t < 0) return false;
      const was = t; t += dt;
      while (cue < DAWN.ticks.length && t >= DAWN.ticks[cue]) { sound.tock(cue); cue++; }
      if (past(was, DAWN.flip)) sound.turn();
      if (past(was, DAWN.flip + DAWN.roll)) sound.land();
      if (past(was, DAWN.bell)) sound.chime();
      if (leaf && past(was, DAWN.page[0])) sound.leaf();
      light = ease((t - DAWN.bell) / 1.4);
      return t >= (leaf ? DAWN.end : DAWN.brief.end);
    },
    face() {
      const u = (t - DAWN.flip) / DAWN.roll;
      if (u >= 1) office.tell('06:00'); else if (u > 0) office.tell('05:00', '06:00', ease(u)); else office.tell('05:00');
      const pulse = u >= 1 ? 0.5 * Math.exp(-(t - DAWN.flip - DAWN.roll) * 1.6) : 0;
      office.clockGlow(1 + pulse);
    },
    frame() {
      office.morning(light);
      if (t >= 0 && leaf) office.flip(ease((t - DAWN.page[0]) / (DAWN.page[1] - DAWN.page[0])));
      const k = push(); if (k <= 0) return;
      const p = wallClock.position, span = 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect, d = wallClock.scale.x / DAWN.wide / span, q = pad.wide / DAWN.leaf / span;
      const j = leaf ? ease((t - DAWN.pan[0]) / (DAWN.pan[1] - DAWN.pan[0])) : 0, mix = (a, b) => a + (b - a) * j, s = pad.at();
      camera.position.x += (mix(p.x, s.x) - camera.position.x) * k; camera.position.y += (mix(p.y - d * 0.13, s.y + q * 0.13) - camera.position.y) * k; camera.position.z += (mix(p.z + d, s.z + q) - camera.position.z) * k;
    }
  };
}

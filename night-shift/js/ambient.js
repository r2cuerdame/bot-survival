const { PI, sin } = Math;

export const AMBIENT = {
  vent: { fan: { turn: 0.2, at: [0.84, 0.86, 0.95], face: -1.5708, size: 0.4 } },
  hall: { curtain: { rows: ['H1', 'H22'], every: 6.4, reach: 0.2, from: 2.2, lag: 0.35 } }
};

const ease = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

export const swings = (id, row) => !!AMBIENT[id]?.curtain?.rows.includes(row);

export function sway(id, parts, t) {
  const c = AMBIENT[id]?.curtain;
  if (!c) return;
  const w = t * 2 * PI / c.every;
  for (const { at, from, count, rest, strip } of parts) {
    const a = at.array, dx = sin(w - strip * c.lag) * c.reach, dz = sin(w - strip * c.lag - 0.9) * c.reach * 1.4;
    for (let i = 0; i < count; i++) {
      const y = rest[i * 3 + 1], k = ease((c.from - y) / c.from), n = (from + i) * 3;
      a[n] = rest[i * 3] + dx * k; a[n + 2] = rest[i * 3 + 2] + dz * k;
    }
    at.needsUpdate = true;
  }
}

export function spin(id, s, t) {
  const f = AMBIENT[id]?.fan;
  if (f && s.fan) s.fan.rotation.z = -t * f.turn * 2 * PI;
}

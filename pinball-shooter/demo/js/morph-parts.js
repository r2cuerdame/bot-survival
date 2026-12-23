import { W } from './table.js';

export const BLOCK = { thick: 94, wing: 130, deck: 117.5, gateY: 400, drop: 132, notch: 44 };
export const ARCH2 = { cx: 270, cy: 250, r: 154, wall: 14, foot: 282, parts: 9 };
export const SPINE = { half: 140, w: 20, tip: 26, park: { x: 270, y: 150 }, up: { x: 270, y: 165 }, down: { x: 270, y: 415 } };
export const FOE = { base: 20, face: 9, deep: 27 };
export const SHAPES = { A: 'gate', B: 'canyon' };

const mirror = (poly) => poly.map(([x, y]) => [-x, y]);
const area = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0);
const wind = (p) => (area(p) > 0 ? p : [...p].reverse());

const T = BLOCK.thick;
const foeOn = (at) => [[at - FOE.base, -2], [at + FOE.base, -2], [at + FOE.face, FOE.deep], [at - FOE.face, FOE.deep]];
const foeSide = (at, s) => [[s * (SPINE.w - 2), at - FOE.base], [s * (SPINE.w - 2), at + FOE.base], [s * (SPINE.w + FOE.deep), at + FOE.face], [s * (SPINE.w + FOE.deep), at - FOE.face]];

const wingBody = [[0, -T], [BLOCK.wing, -T], [BLOCK.wing, 0], [0, 0]];
const deckBody = [[BLOCK.notch, -T], [BLOCK.deck, -T], [BLOCK.deck, 0], [0, 0]];
const K = SPINE;
const spineBody = [[0, -K.half], [K.w, -K.half + K.tip], [K.w, K.half - K.tip], [0, K.half], [-K.w, K.half - K.tip], [-K.w, -K.half + K.tip]];

export const DOOR = { x: (ARCH2.cx + ARCH2.cx - ARCH2.r - ARCH2.wall) / 2, y: (ARCH2.foot + ARCH2.cy - ARCH2.r - ARCH2.wall) / 2, shut: { x: 162, y: 198 } };

function doorBodies() {
  const at = (r, a) => [ARCH2.cx - r * Math.cos(a) - DOOR.x, ARCH2.cy - r * Math.sin(a) - DOOR.y];
  const ri = ARCH2.r, ro = ARCH2.r + ARCH2.wall, n = ARCH2.parts;
  const arc = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * (Math.PI / 2), b = ((i + 1) / n) * (Math.PI / 2);
    return [at(ri, a), at(ro, a), at(ro, b), at(ri, b)];
  });
  const leg = [at(ri, 0), at(ro, 0), [at(ro, 0)[0], ARCH2.foot - DOOR.y], [at(ri, 0)[0], ARCH2.foot - DOOR.y]];
  return [leg, ...arc];
}

const doors = doorBodies();
const foe = (id, poly, nx, ny) => ({ id, poly, nx, ny });

export const PARTS = [
  { id: 'wingL', piece: 'wingL', side: 1, bodies: [wingBody], foes: [foe('WL1', foeOn(66), 0, 1)] },
  { id: 'wingR', piece: 'wingR', side: -1, bodies: [mirror(wingBody)], foes: [foe('WR1', mirror(foeOn(66)), 0, 1)] },
  { id: 'deckL', piece: 'deck', side: 1, bodies: [deckBody], foes: [foe('DL1', foeOn(26), 0, 1), foe('DL2', foeOn(86), 0, 1)] },
  { id: 'deckR', piece: 'deck', side: -1, bodies: [mirror(deckBody)], foes: [foe('DR1', mirror(foeOn(26)), 0, 1), foe('DR2', mirror(foeOn(86)), 0, 1)] },
  { id: 'doorL', piece: 'topDoor', side: 1, bodies: doors, foes: [], e: 0.1, f: 0.01 },
  { id: 'doorR', piece: 'topDoor', side: -1, bodies: doors.map(mirror), foes: [], e: 0.1, f: 0.01 },
  { id: 'spine', piece: 'spine', side: 0, bodies: [spineBody], foes: [foe('SL1', foeSide(-42, -1), -1, 0), foe('SR1', foeSide(-42, 1), 1, 0), foe('SL2', foeSide(58, -1), -1, 0), foe('SR2', foeSide(58, 1), 1, 0)] },
];
for (const p of PARTS) {
  p.bodies = p.bodies.map(wind);
  for (const f of p.foes) f.poly = wind(f.poly);
}

const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => { const u = clamp(v); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;
const flip = (pose, side) => (side > 0 ? pose : { x: W - pose.x, y: pose.y, a: -pose.a });

export function blockAngles(q) {
  return { drop: ease(q / 0.42), wing: ease((q - 0.38) / 0.62) * (Math.PI / 2), deck: ease((q - 0.28) / 0.62) * (Math.PI / 2) };
}

export function poseOf(id, side, g) {
  if (id.startsWith('wing') || id.startsWith('deck')) {
    const q = blockAngles(side > 0 ? g.L : g.R);
    const wing = { x: 22 + T * (1 - Math.cos(q.wing)), y: BLOCK.gateY + BLOCK.drop * q.drop, a: -q.wing };
    if (id.startsWith('wing')) return flip(wing, side);
    return flip({ x: wing.x + BLOCK.wing * Math.cos(q.wing), y: wing.y - BLOCK.wing * Math.sin(q.wing), a: -q.deck }, side);
  }
  const u = ease(g.top);
  if (id === 'spine') {
    const d = ease(g.spine);
    return { x: SPINE.up.x, y: mix(mix(SPINE.park.y, SPINE.up.y, u), SPINE.down.y, d), a: (1 - u) * (Math.PI / 2) };
  }
  return flip({ x: mix(DOOR.shut.x, DOOR.x, u), y: mix(DOOR.shut.y, DOOR.y, u), a: -(1 - u) * (Math.PI / 2) }, side);
}

export function place(poly, pose, out = []) {
  const c = Math.cos(pose.a), s = Math.sin(pose.a);
  poly.forEach(([x, y], i) => { out[i] = [pose.x + c * x - s * y, pose.y + s * x + c * y]; });
  return out;
}

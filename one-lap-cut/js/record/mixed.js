import { AIR, SLOT } from '../core.js';

export const CHARGE_AIR = 0.36;
export const CHARGE_LEAD = 2 * SLOT;
export const MIN_HOLD = 0.2;
export const flight = (thorn) => thorn.charge ? CHARGE_AIR : AIR;

export const comparison = {
  rules: 4,
  rounds: [
    { ks: [8, 10, 11, 12, 13, 14, 15] },
    { ks: [18, 20, 24, 26, 28, 29, 30, 39, 50, 52, 56, 58, 60, 61, 62] },
    { ks: [50, 51, 52, 53, 55, 58, 60, 65, 70, 75] },
  ],
};

export function markCharges(map) {
  const charges = new Set([41, 85, 95]);
  for (const thorn of map.thorns) thorn.charge = charges.has(thorn.k);
}

import { AIR, CHARGE_AIR, RINGS } from '../core.js';

export { CHARGE_AIR, CHARGE_HEIGHT, CHARGE_LEAD, CHARGE_ROOM, MIN_HOLD } from '../core.js';
export const flight = (thorn) => thorn.charge ? CHARGE_AIR : AIR;

export const duo = {
  rings: RINGS,
  thorns: [
    [],
    [{ k: 6 }, { k: 10, charge: true }],
    [{ k: 10 }, { k: 12 }, { k: 16, charge: true }, { k: 20 }, { k: 22 }, { k: 28, charge: true }],
  ],
};

import { GAUGE, LANE } from './table.js';
import { GATE } from './sets.js';
import { VENT } from './boss.js';
import { TOWER } from './tower.js';

export const LOOK = {
  1: { gauge: GAUGE, vent: VENT, panel: 0, laneTop: LANE.top, gate: GATE.b },
  2: {
    gauge: { x: 54, y: 700 },
    vent: { x: 320, y: 400 },
    panel: 574,
    laneTop: TOWER.mouth.laneTop,
    gate: TOWER.mouth.gateTop,
    pit: { x: 86, y: 352, w: 136, h: 84 },
    cogs: [[126, 388, 40, 1, 0], [188, 402, 26, -1.5385, 0.16], [92, 426, 20, -2, 0.1]],
    groove: [344, 624],
    car: { h: 16, rod: [306, 606] },
  },
};

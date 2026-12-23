import { writeFileSync } from 'node:fs';
import * as T from '../../js/table.js';
import { SETS, SLINGS, GATE, RO1 } from '../../js/sets.js';
import { TOWER } from '../../js/tower.js';
import { PISTON_HW } from '../../js/stage.js';
import { TABLE } from '../../js/turntable.js';
import { FACE, BELL, BOB, ROOF } from '../../js/boss-chime.js';
import { DIAL, HAND_SHAPE, LOFT_DIAL } from '../../js/clock-hand.js';
import { DOLL } from '../../js/dolls.js';
import { LOOK } from '../../js/look.js';
import { SCOOP } from '../../js/transition.js';
import { BOSS, VENT, COVER_HW, CORE_R, VANE_HALF } from '../../js/boss.js';

const { W, H, BALL_R, ARCH, WALL_L, WALL_R, LANE, FLIPPER, GAUGE, DRAIN, PLUNGER, APRON, RAILS } = T;
const LAYOUTS = SETS.map(({ movers, ...set }) => set);
writeFileSync(process.argv[2], JSON.stringify({
  W, H, BALL_R, ARCH, WALL_L, WALL_R, LANE, FLIPPER, LAYOUTS, RO1, GAUGE, DRAIN, PLUNGER, SLINGS, APRON, GATE, RAILS,
  PISTON_HW, TABLE, DIAL, HAND_SHAPE, FACE, BELL, BOB, ROOF, SCOOP, TOWER, BOSS, VENT, COVER_HW, CORE_R, VANE_HALF, LOFT_DIAL, DOLL, LOOK,
}, null, 1));

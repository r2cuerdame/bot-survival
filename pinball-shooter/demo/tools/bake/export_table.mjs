import { writeFileSync } from 'node:fs';
import * as T from '../../js/table.js';
import { SHUTTERS, PISTONS, PISTON_HW } from '../../js/stage.js';
import { TABLE } from '../../js/turntable.js';
import { SCOOP, WALL } from '../../js/transition.js';
import { BOSS, VENT, COVER_HW, CORE_R, VANE_HALF } from '../../js/boss.js';

const { W, H, BALL_R, ARCH, WALL_L, WALL_R, LANE, FLIPPER, BUMPERS, RO1, GAUGE, DRAIN, PLUNGER, SLINGS, APRON, GATE, RAILS } = T;
writeFileSync(process.argv[2], JSON.stringify({
  W, H, BALL_R, ARCH, WALL_L, WALL_R, LANE, FLIPPER, BUMPERS, RO1, GAUGE, DRAIN, PLUNGER, SLINGS, APRON, GATE, RAILS,
  SHUTTERS, PISTONS, PISTON_HW, TABLE, SCOOP, WALL, BOSS, VENT, COVER_HW, CORE_R, VANE_HALF,
}, null, 1));

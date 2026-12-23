import { writeFileSync } from 'node:fs';
import { press, record } from '../js/take.js';
import { BOTS, run } from './bots.mjs';
const r = run(BOTS['5개씩'], { seed: 3 }).g.state;
writeFileSync(new URL('./course.json', import.meta.url), JSON.stringify(record(press(r.rings))));

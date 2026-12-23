import { writeFileSync } from 'node:fs';
import { press, record, perfect } from '../js/take.js';
import { BOTS, run } from './bots.mjs';
const r = run(BOTS['5개씩'], { seed: 3 }).g.state;
writeFileSync(new URL('./course.json', import.meta.url), JSON.stringify({ course: record(press(r.rings)), take: perfect(press(r.rings)) }));

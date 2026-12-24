import { writeFileSync } from 'node:fs';
import { createGame, SLOT } from '../js/core.js';
import { layout, RULES } from '../js/record/course.js';
import { play } from './course.mjs';

const all = Array.from({ length: 60 }, (_, i) => play(createGame, i + 1, 7, 0, null, true)).map((x) => ({ rounds: x.rounds, map: layout(x.rounds) }));
const { rounds, map } = all.filter((x) => x.map.parts.some((m) => !m.rest && new Set(m.own).size < m.own.length)).sort((a, b) => a.map.end - b.map.end)[0];
const taps = map.thorns.map((x, i) => Math.round(x.k * SLOT * 1000 + ((i * 37) % 61) - 30));
writeFileSync(new URL('./course.json', import.meta.url), JSON.stringify({ rules: RULES, rounds, taps }));
console.log((map.end * SLOT).toFixed(0), 's', map.thorns.length, 'thorns', map.parts.map((m) => `${m.rest ? 'r' : ''}${m.bars}`).join(' '));

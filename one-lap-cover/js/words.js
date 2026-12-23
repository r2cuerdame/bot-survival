import * as strawberry from './art/strawberry.js';
import * as rabbit from './art/rabbit.js';
import * as moonlight from './art/moonlight.js';

export const WORDS = [
  { id: 'strawberry', text: '딸기', art: strawberry },
  { id: 'rabbit', text: '토끼', art: rabbit },
  { id: 'moonlight', text: '달빛', art: moonlight },
];

export const BY_ID = Object.fromEntries(WORDS.map((w) => [w.id, w]));
export const PLAIN = { ground: '#c3ccd4', pop: '#e0674f', light: '#fdfdf8', deep: '#2f3a48' };

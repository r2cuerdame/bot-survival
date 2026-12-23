import { hintsFor, hintFor } from '../js/hint.js';
const PLACE = ['공동 방', '복도', '환풍구', '뒷문', '주방', '세탁실'], KIND = { rabbit: '토끼', raccoon: '너구리', giraffe: '기린', leopard: '표범', chameleon: '카멜레온' };
const base = { cam: 3, trail: [1, 3], facing: null, big: 0, mask: 0, here: 0, dimmed: -1, chore: {}, looked: [1, 1, 1, 1, 1, 1], tried: true, chance: true }, name = [(c) => PLACE[c], (w) => KIND[w]];
const saw = { rabbit: { big: 2, here: 2 }, giraffe: { big: 2, here: 2 }, raccoon: { mask: 2, here: 2 }, leopard: { mask: 2, here: 2 }, chameleon: { mask: 2, here: 2 } };
const want = { miss: 'miss', spot: 'spot', dark: 'dark', phone: 'chore', screen: 'chore', power: 'chore' }; let bad = 0, n = 0;
for (const who of Object.keys(KIND)) for (const [k, o] of Object.entries({ miss: { looked: [1, 1, 1, 0, 1, 1] }, spot: saw[who], dark: { dimmed: 3 }, phone: { chore: { phone: 3 } }, screen: { chore: { screen: 3 } }, power: { chore: { power: 3 } } })) { const got = hintsFor({ ...base, who, ...o }, ...name)[0]; n++; if (got.kind !== want[k]) bad++; console.log(who, k, got.kind, got.text); }
const l = { ...base, who: 'raccoon', looked: [1, 1, 1, 0, 1, 1] }, a = hintFor(l, '', ...name), b = hintFor({ ...l, cam: 2, looked: [1, 1, 0, 1, 1, 1] }, a.kind, ...name); console.log('repeat', a.text, '->', b.text); if (b.kind !== 'cue') bad++;
if (hintsFor({ ...base, who: 'rabbit', here: 2, tried: false }, ...name)[0].kind !== 'chance') bad++;
const dark = hintsFor({ ...base, who: 'rabbit', dimmed: 3, dark: true, chore: { power: 3 }, looked: [1, 1, 1, 0, 1, 1] }, ...name).map((x) => x.kind).join(); console.log('outage', dark); if (!dark.startsWith('dark,outage,chore,miss')) bad++;
console.log(n, bad ? 'HINT_FAIL' : 'HINT_PASS'); process.exit(bad ? 1 : 0);

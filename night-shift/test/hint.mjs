import { hintsFor, hintFor } from '../js/hint.js';
const PLACE = ['공동 방', '복도', '환풍구', '뒷문', '주방', '세탁실'], KIND = { rabbit: '토끼', raccoon: '너구리', leopard: '표범', chameleon: '카멜레온' };
const base = { who: 'rabbit', cam: 3, trail: [1, 3], facing: null, big: 0, mask: 0, shut: false, looked: [1, 1, 1, 1, 1, 1], tried: false, chance: false };
const first = (o) => hintsFor({ ...base, ...o }, (c) => PLACE[c], (w) => KIND[w])[0];
const cases = [
  [{ chance: true }, '의자 뒤를 지날 때 누르세요'],
  [{ who: 'raccoon', mask: 1 }, '아까 없던 물건이 있었어요'],
  [{ who: 'leopard', mask: 1 }, '어두운 자리에 눈빛이 있어요'],
  [{ who: 'chameleon', mask: 1 }, '벽 무늬에 눈이 있어요'],
  [{ looked: [1, 1, 1, 0, 1, 1] }, '뒷문 화면을 한 번도 안 봤어요'],
  [{ facing: 4 }, '뒷문에서 나갈 때 주방 화면을 보고 있었어요'],
  [{ shut: true }, '헛발질하면 그 화면이 잠깐 꺼져요'],
  [{}, '토끼는 복도 지나 뒷문으로 나갔어요']
];
let bad = 0;
for (const [o, want] of cases) { const got = first(o); if (got !== want) bad++; console.log(got === want ? 'ok ' : 'BAD', got); }
const both = { ...base, chance: true, shut: true }, name = [(c) => PLACE[c], (w) => KIND[w]], a = hintFor(both, '', ...name), b = hintFor(both, a, ...name);
if (a === b || hintFor(base, first({}), ...name) !== first({})) { bad++; console.log('BAD repeat'); }
console.log(bad ? 'HINT_FAIL' : 'HINT_PASS'); process.exit(bad ? 1 : 0);

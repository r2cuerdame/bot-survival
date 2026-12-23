const coda = (s) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
const toward = (s) => s + (coda(s) && coda(s) !== 8 ? '으로' : '로');
const topic = (s) => s + (coda(s) ? '은' : '는');
const doer = (s) => s + (coda(s) ? '이' : '가');
const MASK = { raccoon: '아까 없던 물건이 있었어요', leopard: '어두운 자리에 눈빛이 있었어요', chameleon: '벽 무늬에 눈이 있었어요' };
const CUE = { rabbit: '인형은 제자리에 있어요. 토끼는 자리를 옮겨요', raccoon: '너구리는 물건으로 변해 있기도 해요', giraffe: '물건 위로 나온 머리가 기린이에요', leopard: '표범은 어두운 자리에서 눈만 빛나요', chameleon: '카멜레온은 벽 무늬 속에 눈이 있어요' };
const CHORE = { phone: '전화 받는 동안', screen: '화면을 고치는 동안', power: '정전된 사이' };

export function hintsFor(loss, place, animal) {
  const list = [], exit = place(loss.cam), who = animal(loss.who), add = (kind, text) => list.push({ kind, text });
  const chore = Object.entries(loss.chore).filter(([, t]) => t >= 1).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (loss.mask >= 0.5 && MASK[loss.who]) add('spot', MASK[loss.who]);
  else if (loss.big >= 1) add('spot', MASK[loss.who] ? `${doer(who)} 화면에 있었어요. 보이면 바로 차세요` : CUE[loss.who]);
  if (loss.dimmed === loss.cam) add('dark', `헛발질로 꺼진 ${exit} 화면에 ${doer(who)} 들어왔어요`);
  if (loss.dark) add('outage', '정전이 길어지면 나가 버려요');
  if (chore) add('chore', `${CHORE[chore]} ${doer(who)} ${exit}에 와 있었어요`);
  if (!loss.looked[loss.cam]) add('miss', `${exit} 화면을 한 번도 안 봤어요`);
  else if (loss.facing !== null && loss.facing !== loss.cam) add('miss', `${doer(who)} 나갈 때 ${place(loss.facing)} 화면을 보고 있었어요`);
  else if (loss.here < 0.5) add('miss', `${doer(who)} ${exit}에 있는 동안 그 화면을 안 봤어요`);
  if (loss.chance && !loss.tried) add('chance', '의자 뒤를 지날 때 누르세요');
  if (list[0]?.text !== CUE[loss.who]) add('cue', CUE[loss.who]);
  const by = loss.trail.filter((c) => c !== loss.cam).map((c) => `${place(c)} 지나 `).join('');
  add('way', `${topic(who)} ${by}${toward(exit)} 나갔어요`);
  return list;
}
export const hintFor = (loss, before, place, animal) => { const list = hintsFor(loss, place, animal); return list.find((x) => x.kind !== before) || list[0]; };
const TRY = { ear: '눈으로만 지키는 건 아니에요.', prop: '그 양동이, 비어 있는 거 맞아요?', lamp: '안 보이면 비춰 보든가요.' };
export function nudgeFor(loss, tried, before, shown = {}, { dark = false, prop = false, all = ['ear', 'prop', 'lamp'] } = {}) {
  const near = dark && loss?.here >= 0.5 ? (prop ? ['prop', 'lamp', 'ear'] : ['lamp', 'ear', 'prop']) : ['ear', 'prop', 'lamp'];
  const kind = near.filter((k) => all.includes(k) && !tried[k] && k !== before).sort((a, b) => (shown[a] || 0) - (shown[b] || 0))[0];
  return kind ? { kind, text: TRY[kind] } : { kind: '', text: '' };
}

const PLACE = { '공동 방': 'Common Room', 복도: 'Hallway', 환풍구: 'Vent', 뒷문: 'Back Door', 주방: 'Kitchen', 세탁실: 'Laundry', 계단: 'Stairs', 창고: 'Storage', 담장: 'Fence', 감시실: 'Watch Room' };
const WHO = { 토끼: 'rabbit', 너구리: 'raccoon', 기린: 'giraffe', 표범: 'leopard', 카멜레온: 'chameleon', 양: 'sheep' };
const WAY = { 복도로: 'the hallway', 주방으로: 'the kitchen', 계단으로: 'the stairs', 창고로: 'the storage room', 환풍구로: 'the vent', 뒷문으로: 'the back door', '세탁물 통로로': 'the laundry chute', 세탁실로: 'the laundry', '담장을 넘어': 'over the fence' };
const LINE = {
  '야간 근무': 'Night Shift', 근무: 'Shift', '한 마리도 내보내지 말 것': 'Let no one out', '근무 시작': 'Start shift', '내일도 출근하세요': 'See you again tomorrow',
  '다른 화면은 여기를 눌러서 보세요': 'Tap here to see the other screens', 전체보기: 'All screens', 그만: 'Stop', '뻥!': 'Bam!', '깡!': 'Clank!', '노란 테이프에 깡통 걸기': 'Hang the cans on the yellow tape', '다시 근무': 'Try again', '다음 근무': 'Next shift', '한 번 더': 'Once more',
  '자정부터 여섯 시까지예요.': 'Midnight to six.', '애들이 방에서 나오면 화면을 열고 발로 차 넣으세요.': 'If one leaves the room, open that screen and kick it back in.', '한 마리도 나가면 안 됩니다.': 'Not one of them gets out.',
  '오늘부터 너구리도 있어요.': 'There is a raccoon from tonight.', '오늘부터 양도 있어요. 양은 차지 마세요.': 'There is a sheep from tonight. Do not kick the sheep.', '오늘부터 기린도 있어요.': 'There is a giraffe from tonight.', '오늘부터 표범도 있어요.': 'There is a leopard from tonight.', '오늘부터 카멜레온도 있어요.': 'There is a chameleon from tonight.',
  '지금 화면 보고 있죠?': 'You are watching the screens, right?', '방금 문소리 안 났어요?': 'Did you hear a door just now?', '여보세요? 여보세요?': 'Hello? Hello?', '어제 일은 못 본 걸로 할게요.': 'I never saw what happened yesterday.',
  '고생했어요. 다들 방에 있네요.': 'Good work. They are all in the room.', '내일도 그 자리로 오세요.': 'Same chair tomorrow.', '내일은 더 달 모니터가 없어요.': 'No more monitors to add tomorrow.', '오늘은 전화할 일이 없을 거예요.': 'I will not need to call tonight.',
  '주방에 한 대 더 달았어요.': 'We put one more in the kitchen.', '냉장고에 붙은 종이는 떼지 마세요.': 'Leave the paper on the fridge alone.', '세탁실에도 달았어요.': 'There is one in the laundry too.', '가방은 아무도 안 찾으러 와요.': 'No one is coming for the bag.', '계단에도 달았어요.': 'There is one on the stairs too.', '애들이 손을 모아도 그냥 두세요.': 'If they put their hands together, leave them.', '창고에도 달았어요.': 'There is one in storage too.', '벽에 하나 비는 건 원래 그래요.': 'That gap on the wall was always there.', '담장에도 달았어요.': 'There is one on the fence too.', '흙 묻은 신발은 털고 오세요.': 'Knock the mud off your shoes first.',
  '환풍구에도 모니터를 달았어요.': 'There is a monitor on the vent now.', '주방에도 모니터를 달았어요.': 'There is a monitor on the kitchen now.', '세탁실에도 모니터를 달았어요.': 'There is a monitor on the laundry now.', '모니터는 이제 다 달았어요.': 'That is all the monitors now.', '모니터를 세 대 더 달았어요.': 'We added three more monitors.', '여섯 시까지, 한 마리도 나가면 안 됩니다.': 'Until six, not one of them gets out.',
  '청소하던 양이었다': 'It was the sheep, cleaning', '돌아가는 중이었다': 'It was going back', '방에 잘 있었다': 'It was in its room', '허공을 찼다': 'You kicked thin air', '여긴 그림자만 비쳤다': 'Only a shadow showed here', '아직 안 나갔다': 'It had not left yet',
  '이제 나갈 애는 없어요. 시계만 보세요.': 'No one else will try. Just watch the clock.', '전화가 온다': 'The phone is ringing', '톡 하면 받기': 'Tap to answer', '톡 하면 넘기기': 'Tap to go on', '전화가 와요': 'The phone is ringing',
  '의자를 톡 하면 자리를 옮겨요': 'Tap the chair to change seats', '지나갈 때 톡': 'Tap as it passes', 조명: 'Light', '조명은 누르고 있기': 'Hold for light', '많이 쓰면 차단기가 내려가요': 'Too much trips the breaker', '과부하로 차단기가 내려갔다': 'Overload tripped the breaker', '정전이 길어지면 나가 버려요': 'They get out if the power stays off', '톡 하면 두꺼비집으로': 'Tap to go to the fuse box', '레버를 꾹 누르고 있기': 'Hold the lever down', '전화기를 톡': 'Tap the phone', '지직거리는 화면을 톡': 'Tap the broken screen', '길목에 나온 애를 톡': 'Tap the one that got out', '지금 톡!': 'Tap now!',
  '자정부터 여섯 시까지, 한 마리도 내보내지 마세요.': 'Midnight to six. Let no one out.', '방에서 나온 애는 화면을 열고 발로 차 넣으세요.': 'If one leaves the room, open that screen and kick it back in.', '눈으로만 지키는 건 아니에요.': 'You are not only here to watch.', '그 양동이, 비어 있는 거 맞아요?': 'That bucket. Are you sure it is empty?', '안 보이면 비춰 보든가요.': 'Cannot see? Shed some light on it.', '물건 건드린 횟수': 'Things knocked',
  '가': 'A', '나': 'B', '다': 'C', '지금 그대로': 'As it was', '모든 방이 밝다': 'Every room is lit', '불 꺼지는 방': 'Lights go out', '조명을 비추면 얼어붙는다': 'Your light makes them freeze', '불 꺼지는 방 + 듣기': 'Lights out + listening', '움직이는 방이 들린다': 'You can hear which room moves', '양은 차지 마세요.': 'Do not kick the sheep.', '비춘 뒤 넘긴 양': 'Sheep left alone after the light', '찬 양': 'Sheep kicked', '양은 그냥 넘기기': 'A sheep. Let it be', '듣기': 'Listen', '쉿': 'Shh', '떨리는 화면에 누가 있다': 'Someone is behind the shaking line', '듣기를 누르고 있기': 'Hold to listen', '얼었다! 손을 떼고 차기': 'Frozen! Let go, then kick', '어두우면 조명을 꾹': 'Too dark? Hold the light', '복도랑 세탁실도 다 밝아요.': 'The hallway and the laundry are lit too.', '복도랑 세탁실 불이 자꾸 꺼져요.': 'The hallway and laundry lights keep going out.', '조명을 비추면 애들이 얼어붙어요.': 'Shine the light and they freeze.', '손을 떼고 바로 차세요.': 'Let go, then kick right away.', '조명을 비추면 얼어붙어요. 떼고 바로 차세요.': 'The light freezes them. Let go, then kick right away.', '전체보기에서 듣기를 누르면 움직이는 방이 들려요.': 'On all screens, hold Listen to hear which room moves.', '조명 켠 횟수': 'Light used', '비춘 뒤 찬 횟수': 'Kicked after light', '비춘 뒤 그냥 넘긴 횟수': 'Left after light', '듣기 횟수': 'Listened',
  너구리였다: 'It was the raccoon', 표범이었다: 'It was the leopard', 카멜레온이었다: 'It was the chameleon', '제자리로 찬 횟수': 'Kicked back in', '의자 뒤를 지날 때 누르세요': 'Tap when it passes behind the chair', '헛발질하면 그 화면이 잠깐 꺼져요': 'A missed kick turns that screen off for a while',
  '아까 없던 물건이 있었어요': 'Something was there that was not there before', '어두운 자리에 눈빛이 있어요': 'There are eyes in the dark spot', '어두운 자리에 눈빛이 있었어요': 'There were eyes in the dark spot', '벽 무늬에 눈이 있어요': 'The wall pattern has eyes', '벽 무늬에 눈이 있었어요': 'The wall pattern had eyes',
  '인형은 제자리에 있어요. 토끼는 자리를 옮겨요': 'The doll stays put. The rabbit moves', '너구리는 물건으로 변해 있기도 해요': 'The raccoon can turn into an object', '물건 위로 나온 머리가 기린이에요': 'A head above the furniture is the giraffe', '표범은 어두운 자리에서 눈만 빛나요': 'In the dark, only the leopard\'s eyes shine', '카멜레온은 벽 무늬 속에 눈이 있어요': 'The chameleon\'s eyes sit in the wall pattern',
  옵션: 'Options', 메뉴: 'Menu', 잠김: 'Locked', 소리: 'Sound', 끔: 'Off', 작게: 'Low', 보통: 'Normal', 진동: 'Vibration', 켬: 'On', 기록: 'Progress', '처음부터 다시': 'Start over', 닫기: 'Close', '처음부터 다시 할까요?': 'Start over?', '깬 근무와 찬 횟수가 모두 지워져요.': 'Cleared shifts and kick counts are erased.', '소리와 언어는 그대로 남아요.': 'Sound and language stay as they are.', '되돌릴 수 없어요.': 'This cannot be undone.', '꾹 눌러 지우기': 'Hold to erase', '그만두기': 'Keep it', '처음 상태로 돌아갔어요': 'Everything is back to the start'
};
const JOB = { '전화 받는 동안': 'While you were on the phone,', '화면을 고치는 동안': 'While you fixed the screen,', '정전된 사이': 'While the power was out,' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const at = (p) => (PLACE[p] || p).toLowerCase();
const A = '(토끼|너구리|기린|표범|카멜레온|양)', B = '(공동 방|복도|환풍구|뒷문|주방|세탁실|계단|창고|담장)', past = (s) => (s || '').match(new RegExp(B, 'g'))?.map((x) => `the ${at(x)}`).join(' and ');
const FORM = [
  [/^근무 (\d+)$/, (n) => `Shift ${n}`], [/^근무 (\d+) 시작$/, (n) => `Start shift ${n}`], [/^근무 (\d+) 끝$/, (n) => `Shift ${n} done`], [/^근무 끝$/, () => 'Shift done'],
  [/^(\d+)번$/, (n) => n], [/^괜히 찬 횟수 (\d+)번$/, (n) => `Kicked for nothing ${n}`], [/^화면을 톡톡 (\d+)번$/, (n) => `Knock on the screen ${n} more`],
  [new RegExp(`^${A}[이가] 나갔다$`), (w) => `The ${WHO[w]} got out`],
  [/^(.*?)(\S+|세탁물 통로로|담장을 넘어) 탈출$/, (by, way) => `Escaped ${WAY[way] ? (way === '담장을 넘어' ? '' : 'by ') + WAY[way] : way}${past(by) ? `, past ${past(by)}` : ''}`],
  [new RegExp(`^${A}[이가] 아까부터 ${B} 쪽을 봐요\\.$`), (w, p) => `The ${WHO[w]} keeps looking toward the ${at(p)}.`],
  [new RegExp(`^${B} 쪽은 잠갔어요\\. 거긴 아무도 못 나가요\\.$`), (p) => `The ${at(p)} is locked. No one gets out there.`],
  [new RegExp(`^${A}[이가] 나와도 그냥 두세요\\. 금방 들어가요\\.$`), (w) => `If the ${WHO[w]} comes out, leave it. It goes right back.`],
  [new RegExp(`^${A}[이가] 화면에 있었어요\\. 보이면 바로 차세요$`), (w) => `The ${WHO[w]} was on screen. Kick as soon as you see it`],
  [new RegExp(`^헛발질로 꺼진 ${B} 화면에 ${A}[이가] 들어왔어요$`), (p, w) => `The ${WHO[w]} walked in while your missed kick had the ${at(p)} screen off`],
  [new RegExp(`^(전화 받는 동안|화면을 고치는 동안|정전된 사이) ${A}[이가] ${B}에 와 있었어요$`), (j, w, p) => `${JOB[j]} the ${WHO[w]} was at the ${at(p)}`],
  [new RegExp(`^${B} 화면을 한 번도 안 봤어요$`), (p) => `You never looked at the ${at(p)} screen`],
  [new RegExp(`^${A}[이가] 나갈 때 ${B} 화면을 보고 있었어요$`), (w, p) => `You were looking at the ${at(p)} screen when the ${WHO[w]} got out`],
  [new RegExp(`^${B}에서 나갈 때 ${B} 화면을 보고 있었어요$`), (p, q) => `You were looking at the ${at(q)} screen when it left by the ${at(p)}`],
  [new RegExp(`^${A}[이가] ${B}에 있는 동안 그 화면을 안 봤어요$`), (w, p) => `You did not look at the ${at(p)} while the ${WHO[w]} was there`],
  [new RegExp(`^${A}[은는] (.*?)${B}(?:으로|로) 나갔어요$`), (w, by, p) => `The ${WHO[w]} left by the ${at(p)}${past(by) ? `, past ${past(by)}` : ''}`]
];

let now = 'ko';
export const tongue = () => now;
export const speak = (id) => { now = id === 'en' ? 'en' : 'ko'; };
function word(text) {
  const s = text.trim();
  if (!/[가-힣]/.test(s)) return text;
  let out = LINE[s] || PLACE[s];
  for (let i = 0; !out && i < FORM.length; i++) { const m = FORM[i][0].exec(s); if (m) out = cap(FORM[i][1](...m.slice(1))); }
  return out ? text.replace(s, () => out) : text;
}
export const say = (html) => (now === 'ko' ? html : String(html).split(/(<[^>]*>)/).map((x) => (x[0] === '<' ? x : word(x))).join(''));

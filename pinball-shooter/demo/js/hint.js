const TEXT = {
  ko: {
    launch: ['▼ 꾹 눌렀다 떼면 발사', '↓ 꾹 눌렀다 떼면 발사'],
    S0: '발사!', S1: ['셔터 표적 3개를 쓰러뜨리기', '내려오는 사슬 인형 6개 맞히기'], S2: ['피스톤 포대 2대 부수기', '오른쪽 플리퍼로 왼쪽 승강기에 공 태우기'], S3: ['회전 무대 표적 4개 쓰러뜨리기', '승강기로 올라가 시곗바늘을 12시로'],
    vent: '보스가 올라온다', boss: [['보스 포크: 포크날을 맞히기', '덮개가 열릴 때 불빛을 맞히기', '날개 사이로 코어를 맞히기'], ['보스 괘종: 종을 맞히기 (승강기는 3배)', '종을 쳐서 문 열기', '흔들리는 진자를 맞히기']],
    open: '열린 문 안을 맞히기',
    down: '보스 격파!', wait: ['왼쪽 깜빡이는 구멍에 공 넣기', '왼쪽 승강기에 공 태우기'], wall: '스테이지 클리어', drum: '다음 구간으로',
    keys: ['← → 플리퍼', '↓ 발사', 'M 소리'],
    intro: ['표적을 맞혀 보스를 깨세요', ['▼ 꾹 눌렀다 떼면 발사', '◀ ▶ 떨어지는 공 치기'], ['↓ 꾹 눌렀다 떼면 발사', '← → 떨어지는 공 치기']],
  },
  en: {
    launch: ['Hold ▼, release to launch', 'Hold ↓, release to launch'],
    S0: 'Launch!', S1: ['Knock down 3 shutters', 'Hit the 6 dolls on the chains'], S2: ['Break 2 piston guns', 'Right flipper: send the ball into the left lift'], S3: ['Knock down 4 turntable targets', 'Ride the lift, push the hand to 12'],
    vent: 'Boss rising', boss: [['Boss Fork: hit the fork blades', 'Hit the glow while the cover is open', 'Hit the core between the vanes'], ['Boss Chime: hit a bell (lift hits x3)', 'Ring a bell to open the door', 'Hit the swinging pendulum']],
    open: 'Hit inside the open door',
    down: 'Boss down!', wait: ['Shoot the scoop on the left', 'Send the ball into the left lift'], wall: 'Stage clear', drum: 'Next section',
    keys: ['← → flippers', '↓ launch', 'M sound'],
    intro: ['Hit targets, beat the boss', ['▼ hold, release to launch', '◀ ▶ hit the falling ball'], ['↓ hold, release to launch', '← → hit the falling ball']],
  },
};

export function hintFor(sim, lang, touch) {
  const T = TEXT[lang] || TEXT.en;
  const st = sim.stage;
  if (st.state === 'S5') return st.trans.mode === 'wait' ? T.wait[st.set] : T.wall;
  if (sim.ball.mode === 'lane') return T.launch[touch ? 0 : 1];
  if (st.state.includes('>')) return T.drum;
  if (st.state === 'S0') return T.S0;
  if (st.state !== 'S4') return T[st.state][st.set];
  const m = st.boss.mode;
  return m === 'vent' || m === 'lift' ? T.vent : m === 'down' ? T.down : st.set && st.boss.coverOpen ? T.open : T.boss[st.set][st.boss.phase - 1];
}

export function introFor(lang, touch) {
  const [goal, onTouch, onKeys] = (TEXT[lang] || TEXT.en).intro;
  return [goal, ...(touch ? onTouch : onKeys)];
}

export const keyHelp = (lang) => (TEXT[lang] || TEXT.en).keys;

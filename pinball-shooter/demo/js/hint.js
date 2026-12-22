const TEXT = {
  ko: {
    launch: ['▼ 꾹 눌렀다 떼면 발사', '↓ 꾹 눌렀다 떼면 발사'],
    S0: '발사!', S1: '셔터 표적 3개를 쓰러뜨리기', S2: '피스톤 포대 2대 부수기', S3: ['회전 무대 표적 4개 쓰러뜨리기', '시곗바늘을 쳐 올려 12시에 맞추기'],
    vent: '보스가 올라온다', boss: [['보스 포크: 포크날을 맞히기', '덮개가 열릴 때 불빛을 맞히기', '날개 사이로 코어를 맞히기'], ['보스 괘종: 양쪽 종을 맞히기', '종을 쳐서 문 열기', '흔들리는 진자를 맞히기']],
    open: '열린 문 안을 맞히기',
    down: '보스 격파!', wait: '왼쪽 깜빡이는 구멍에 공 넣기', wall: '스테이지 클리어', drum: '다음 구간으로',
    keys: ['← → 플리퍼', '↓ 발사', 'M 소리'],
    intro: ['표적을 맞혀 보스를 깨세요', ['▼ 꾹 눌렀다 떼면 발사', '◀ ▶ 떨어지는 공 치기'], ['↓ 꾹 눌렀다 떼면 발사', '← → 떨어지는 공 치기']],
  },
  en: {
    launch: ['Hold ▼, release to launch', 'Hold ↓, release to launch'],
    S0: 'Launch!', S1: 'Knock down 3 shutters', S2: 'Break 2 piston guns', S3: ['Knock down 4 turntable targets', 'Knock the clock hand up to 12'],
    vent: 'Boss rising', boss: [['Boss Fork: hit the fork blades', 'Hit the glow while the cover is open', 'Hit the core between the vanes'], ['Boss Chime: hit both bells', 'Ring a bell to open the door', 'Hit the swinging pendulum']],
    open: 'Hit inside the open door',
    down: 'Boss down!', wait: 'Shoot the scoop on the left', wall: 'Stage clear', drum: 'Next section',
    keys: ['← → flippers', '↓ launch', 'M sound'],
    intro: ['Hit targets, beat the boss', ['▼ hold, release to launch', '◀ ▶ hit the falling ball'], ['↓ hold, release to launch', '← → hit the falling ball']],
  },
};

export function hintFor(sim, lang, touch) {
  const T = TEXT[lang] || TEXT.en;
  const st = sim.stage;
  if (st.state === 'S5') return st.trans.mode === 'wait' ? T.wait : T.wall;
  if (sim.ball.mode === 'lane') return T.launch[touch ? 0 : 1];
  if (st.state.includes('>')) return T.drum;
  if (st.state === 'S3') return T.S3[st.set];
  if (st.state !== 'S4') return T[st.state];
  const m = st.boss.mode;
  return m === 'vent' || m === 'lift' ? T.vent : m === 'down' ? T.down : st.set && st.boss.coverOpen ? T.open : T.boss[st.set][st.boss.phase - 1];
}

export function introFor(lang, touch) {
  const [goal, onTouch, onKeys] = (TEXT[lang] || TEXT.en).intro;
  return [goal, ...(touch ? onTouch : onKeys)];
}

export const keyHelp = (lang) => (TEXT[lang] || TEXT.en).keys;

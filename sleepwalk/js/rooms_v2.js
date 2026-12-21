const DECOR = [
  { prop: 'bookshelf', label: '서가' },
  { prop: 'plant', label: '화분' },
  { prop: 'lamp', label: '스탠드' },
  { prop: 'clock', label: '괘종시계' },
  { prop: 'armchair', label: '안락의자' }
];
const FLOORS = ['wood', 'carpet', 'rug'];
const TURN = { '^': 'up', 'v': 'down', '<': 'left', '>': 'right' };

export function buildGrid(prefix, rows, start) {
  const grid = [];
  let d = 0;
  rows.forEach((line, r) => {
    line.split(' ').forEach((code, c) => {
      const id = `${prefix}_${c}${r}`;
      const isStart = start.col === c && start.row === r;
      if (code === '.') grid.push({ id, kind: 'floor', prop: isStart ? 'hero_rug' : FLOORS[(c + r) % 3] });
      else if (code === '_') grid.push({ id, kind: 'void' });
      else if (code === 'X') grid.push({ id, kind: 'hazard', label: '출근문' });
      else if (code === 'B') grid.push({ id, kind: 'bed', label: '침대 GOAL' });
      else if (code === 'F') grid.push({ id, kind: 'fridge', label: '야식 푸딩' });
      else if (code === '#') grid.push({ id, kind: 'pillar', locked: true, label: '기둥' });
      else if (code === 'L') grid.push({ id, kind: 'decor', locked: true, ...DECOR[d++ % DECOR.length] });
      else if (TURN[code]) grid.push({ id, kind: 'turn', turnDir: TURN[code], label: '방향 러그' });
      else throw new Error(`bad tile ${code}`);
    });
  });
  return grid;
}

function room(n, def) {
  const prefix = `v2r${n}`;
  return {
    id: `v2-room-${String(n).padStart(2, '0')}`,
    code: `ROOM ${String(n).padStart(2, '0')}`,
    clock: def.clock,
    title: def.title,
    subtitle: def.subtitle,
    alarmSec: def.alarmSec ?? 60,
    par: def.par,
    walkerSpeed: def.walkerSpeed ?? 0.3,
    walkerStart: def.start,
    openingLine: { speaker: 'morr', portrait: 'morr_smirk', mood: 'ALERT', text: def.open },
    subLine: def.sub,
    firstCarryLine: { speaker: 'vesper', portrait: 'vesper_jolt', mood: 'JOLT!', text: def.carry },
    firstCarryReply: def.reply,
    layout: def.rows,
    grid: buildGrid(prefix, def.rows, def.start)
  };
}

export const ROOMS_V2_DEFS = [
  {
    clock: '01:40 AM', title: '서가 뒤 우회 출근', par: 2,
    subtitle: '베스퍼를 태운 채 타일을 밀어야만 침대 줄에 닿습니다',
    rows: ['F L > .', '. # L L', '. B X _', '. L . .'],
    start: { col: 3, row: 3, dir: 'left', progress: 0.15 },
    open: '바닥 줄만 걷다간 끝까지 못 와. 베스퍼가 올라탄 타일째 위로 들어 올려!',
    sub: '베스퍼: "…결재 서류… 아래층 복도 끝에… zzz"',
    carry: '…엘리베이터 탔나? 바닥이 통째로 올라가네… 야근 수당 붙나…',
    reply: '모르: "그대로 왼쪽! 침대가 바로 옆이야."'
  },
  {
    clock: '02:10 AM', title: '두 번 들어 옮기기', par: 5,
    subtitle: '빈칸을 먼저 길에 깔아 두고, 결정적인 순간 베스퍼째 밀어 올리세요',
    rows: ['L X L L', 'B . . .', '. L X _', '. L v .'],
    start: { col: 3, row: 3, dir: 'left', progress: 0.15 },
    open: '방향 러그가 베스퍼를 아래로 꺾어. 미리 길을 깔고, 두 번은 태워서 옮겨야 해.',
    sub: '베스퍼: "…러그 결 따라… 회계실로… 출근…"',
    carry: '…어라, 복도가 나를 업고 가… 이 회사 복지 좋네…',
    reply: '모르: "한 번 더 태워야 해. 출근문 줄은 피하고!"'
  },
  {
    clock: '03:05 AM', title: '역주행 러그', par: 5,
    subtitle: '위로 꺾는 러그와 출근문 사이, 베스퍼를 태운 타일로 길을 바꾸세요',
    rows: ['L L B X', 'L X ^ .', '. . L <', '. . _ .'],
    start: { col: 3, row: 1, dir: 'down', progress: 0.15 },
    open: '러그 두 장이 베스퍼를 출근문 쪽으로 돌려 보내. 태운 채 옆 줄로 빼내!',
    sub: '베스퍼: "…위층 결재… 계단 말고 러그로… zzz"',
    carry: '…방이 옆으로 미끄러진다… 꿈에서도 이동 근무야?',
    reply: '모르: "좋아, 이제 러그가 침대 쪽으로 꺾어 줄 거야."'
  },
  {
    clock: '04:20 AM', title: '푸딩 경유 세 번 납치', par: 8,
    subtitle: '세 번 태워 옮기고 푸딩까지 챙기면 S랭크',
    rows: ['B > X .', '# F L ^', '. . . L', '. X . _'],
    start: { col: 2, row: 3, dir: 'down', progress: 0.15 },
    open: '마지막 방이야. 출근문 두 개 사이로, 베스퍼를 세 번은 태워서 날라야 해.',
    sub: '베스퍼: "…새벽 4시 감사… 푸딩은 증거물로 압수…"',
    carry: '…또 납치야? 좋아, 푸딩 냄새 나는 쪽으로만 납치해 줘…',
    reply: '모르: "아직 두 번 남았어. 러그 방향 잘 봐!"'
  }
];

export const ROOMS_V2 = ROOMS_V2_DEFS.map((def, i) => room(i + 1, def));

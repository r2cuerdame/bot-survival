import { ROOMS_V2 } from './rooms_v2.js';

export const CAST = {
  vesper: {
    name: '베스퍼 · VESPER',
    role: '야근 3일차 악마 계약 감사관',
    color: '#7de8ff'
  },
  morr: {
    name: '모르 · MORR',
    role: '독설가 검은 고양이 사역마',
    color: '#ffbe55'
  }
};

export const STAGES_V1 = [
  {
    id: 'room-01',
    code: 'ROOM 01',
    clock: '02:15 AM',
    title: '현관 앞 강제 회군',
    subtitle: '베스퍼가 서 있는 발광 타일을 오른쪽(▶)으로 밀어 출근문을 피하세요',
    alarmSec: 45,
    par: 1,
    walkerSpeed: 0.27,
    walkerStart: { col: 1, row: 1, dir: 'down', progress: 0.16 },
    openingLine: {
      speaker: 'morr',
      portrait: 'morr_smirk',
      mood: 'ALERT',
      text: '선 채로 기절해서 토요일 출근문으로 직진 중이야. 발밑 타일째 오른쪽으로 밀어!'
    },
    subLine: '베스퍼: "…제4조 야근 수당… 현관에 도장 찍으러… zzz"',
    firstCarryLine: {
      speaker: 'vesper',
      portrait: 'vesper_jolt',
      mood: 'JOLT!',
      text: '…어? 복도가 왜 옆 차선으로 끼어들기를 해… 푸딩 냄새 나니까 합법… 쿨…'
    },
    firstCarryReply: '모르: "나이스 납치! 그대로 직진하면 푸딩 챙기고 침대 골인이야."',
    grid: [
      { id: 'r1_00', kind: 'decor', prop: 'bookshelf', locked: true, label: '서가' },
      { id: 'r1_10', kind: 'floor', prop: 'rug' },
      { id: 'r1_20', kind: 'floor', prop: 'carpet' },
      { id: 'r1_30', kind: 'decor', prop: 'lamp', label: '스탠드' },

      { id: 'r1_01', kind: 'decor', prop: 'plant', label: '화분' },
      { id: 'r1_11', kind: 'floor', prop: 'hero_rug', highlightCue: 'right' },
      { id: 'r1_21', kind: 'void' },
      { id: 'r1_31', kind: 'floor', prop: 'carpet' },

      { id: 'r1_02', kind: 'floor', prop: 'wood' },
      { id: 'r1_12', kind: 'hazard', label: '출근문' },
      { id: 'r1_22', kind: 'fridge', label: '야식 푸딩' },
      { id: 'r1_32', kind: 'floor', prop: 'wood' },

      { id: 'r1_03', kind: 'decor', prop: 'clock', locked: true, label: '괘종시계' },
      { id: 'r1_13', kind: 'floor', prop: 'carpet' },
      { id: 'r1_23', kind: 'bed', label: '침대 GOAL' },
      { id: 'r1_33', kind: 'decor', prop: 'armchair', locked: true, label: '안락의자' }
    ]
  },
  {
    id: 'room-02',
    code: 'ROOM 02',
    clock: '03:10 AM',
    title: '냉장고째 차선 변경',
    subtitle: '회전 러그(↴)를 끼워 넣은 뒤, 냉장고 위에 선 베스퍼를 통째로 옆으로 미세요',
    alarmSec: 50,
    par: 5,
    walkerSpeed: 0.3,
    walkerStart: { col: 0, row: 1, dir: 'right', progress: 0.14 },
    openingLine: {
      speaker: 'morr',
      portrait: 'morr_smirk',
      mood: 'PLAN',
      text: '앞이 허공이야! 위쪽 회전 러그(↴)부터 내려서 아래쪽 냉장고로 꺾어 놓자.'
    },
    subLine: '베스퍼: "…새벽 세 시 냉장고 감사는 중대 사안이야… zzz"',
    firstCarryLine: {
      speaker: 'vesper',
      portrait: 'vesper_jolt',
      mood: 'SNACK!',
      text: '…냉장고가 통째로 침대 앞으로 배달되네… 복지 점수 만점… 쿨…'
    },
    firstCarryReply: '모르: "냉장고째 옆방으로 밀어 줄 줄은 몰랐지? 이제 침대로 들어가!"',
    grid: [
      { id: 'r2_00', kind: 'decor', prop: 'bookshelf', locked: true, label: '서가' },
      { id: 'r2_10', kind: 'turn', turnDir: 'down', label: '회전 ↴', highlightCue: 'down' },
      { id: 'r2_20', kind: 'floor', prop: 'carpet' },
      { id: 'r2_30', kind: 'decor', prop: 'clock', locked: true, label: '시계' },

      { id: 'r2_01', kind: 'floor', prop: 'hero_rug' },
      { id: 'r2_11', kind: 'void' },
      { id: 'r2_21', kind: 'floor', prop: 'wood' },
      { id: 'r2_31', kind: 'hazard', label: '출근문' },

      { id: 'r2_02', kind: 'decor', prop: 'plant', label: '화분' },
      { id: 'r2_12', kind: 'fridge', label: '야식 푸딩' },
      { id: 'r2_22', kind: 'floor', prop: 'rug' },
      { id: 'r2_32', kind: 'decor', prop: 'lamp', label: '스탠드' },

      { id: 'r2_03', kind: 'decor', prop: 'armchair', locked: true, label: '소파' },
      { id: 'r2_13', kind: 'hazard', label: '출근문' },
      { id: 'r2_23', kind: 'bed', label: '침대 GOAL' },
      { id: 'r2_33', kind: 'decor', prop: 'bookshelf', locked: true, label: '서가' }
    ]
  },
  {
    id: 'room-03',
    code: 'ROOM 03',
    clock: '04:44 AM',
    title: '침대 배달 작전',
    subtitle: '고정 캣타워를 우회해 길을 잇고, 마지막엔 침대 타일을 발밑으로 밀어 넣으세요',
    alarmSec: 55,
    par: 4,
    walkerSpeed: 0.3,
    walkerStart: { col: 0, row: 0, dir: 'down', progress: 0.12 },
    openingLine: {
      speaker: 'morr',
      portrait: 'morr_smirk',
      mood: 'BOSS',
      text: '내 캣타워는 절대 못 옮겨! 아래로 우회해서 침대를 베스퍼 발밑에 대령해.'
    },
    subLine: '베스퍼: "…사람이 침대로 안 가면… 침대가 사람한테 오면 되잖아… zzz"',
    firstCarryLine: {
      speaker: 'vesper',
      portrait: 'vesper_jolt',
      mood: 'DRIFT',
      text: '…방 구조가 실시간으로 재계약되고 있어… 마음에 들어… zzz'
    },
    firstCarryReply: '모르: "말이 씨가 된다더니 진짜 침대를 배달시키고 있네!"',
    grid: [
      { id: 'r3_00', kind: 'floor', prop: 'hero_rug' },
      { id: 'r3_10', kind: 'decor', prop: 'bookshelf', locked: true, label: '서가' },
      { id: 'r3_20', kind: 'decor', prop: 'clock', locked: true, label: '시계' },
      { id: 'r3_30', kind: 'decor', prop: 'lamp', label: '스탠드' },

      { id: 'r3_01', kind: 'floor', prop: 'carpet' },
      { id: 'r3_11', kind: 'pillar', prop: 'cattower', locked: true, label: '고정 캣타워' },
      { id: 'r3_21', kind: 'hazard', label: '출근문' },
      { id: 'r3_31', kind: 'decor', prop: 'plant', label: '화분' },

      { id: 'r3_02', kind: 'void' },
      { id: 'r3_12', kind: 'turn', turnDir: 'right', label: '회전 ↳', highlightCue: 'left' },
      { id: 'r3_22', kind: 'turn', turnDir: 'down', label: '회전 ↴' },
      { id: 'r3_32', kind: 'decor', prop: 'armchair', label: '의자' },

      { id: 'r3_03', kind: 'hazard', label: '출근문' },
      { id: 'r3_13', kind: 'fridge', label: '야식 푸딩' },
      { id: 'r3_23', kind: 'floor', prop: 'wood' },
      { id: 'r3_33', kind: 'bed', label: '침대 GOAL' }
    ]
  }
];

export const STAGES = ROOMS_V2;

export const REACTIONS = {
  fridge: {
    speaker: 'vesper',
    portrait: 'vesper_jolt',
    mood: 'SNACK ★',
    text: '…커스터드 푸딩 압수 완료… 야간 감사 보너스 인정… (우물우물) zzz',
    sub: '모르: "자면서도 한 입에 삼키네. 이제 침대로 골인시켜!"'
  },
  teeter: {
    speaker: 'morr',
    portrait: 'morr_smirk',
    mood: 'VOID!!',
    text: '야야야 발밑에 바닥 없어!! 추락하기 전에 빨리 타일 끼워 넣어!',
    sub: '베스퍼: "…계단이… 왜 별빛으로 되어 있지… 기우뚱… zzz?!"'
  },
  hazard: {
    speaker: 'morr',
    portrait: 'morr_smirk',
    mood: 'OVERTIME!',
    text: '으악 토요일 출근문에 찍혔다! 시간 되감으니까 이번엔 바닥 밀어서 빼내!',
    sub: '베스퍼: "…안 돼… 주말 출근 결재 도장 찍히면… 으아악!"'
  },
  win: {
    speaker: 'vesper',
    portrait: 'vesper_snug',
    mood: 'CLOCK-OUT!',
    text: '…강제 퇴근 결재 완료… 내일 정오 전에 깨우는 자는 계약 해지야… 쿨…',
    sub: '모르: "휴, 오늘 밤 호위도 끝. 이제 내 연어캔 내놔."'
  }
};

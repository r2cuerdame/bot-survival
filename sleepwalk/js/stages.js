export const CAST = {
  "vesper": {
    "name": "베스퍼 · VESPER",
    "role": "야근 3일차 악마 계약 감사관",
    "color": "#7de8ff"
  },
  "morr": {
    "name": "모르 · MORR",
    "role": "독설가 검은 고양이 사역마",
    "color": "#ffbe55"
  }
};

export const STAGES = [
  {
    "id": "room-01",
    "code": "ROOM 01",
    "clock": "01:45 AM",
    "title": "살금살금 침대 배달",
    "subtitle": "잠귀(0/2) 주의! 발밑 냉장고를 아래(▼)로 한 번만 밀고, 멀리서 바닥과 침대를 배달하세요",
    "alarmSec": 45,
    "par": 3,
    "walkerSpeed": 0.3,
    "ear": {
      "cap": 2
    },
    "walkerStart": {
      "col": 0,
      "row": 2,
      "dir": "up",
      "progress": 0.15
    },
    "openingLine": {
      "speaker": "morr",
      "portrait": "morr_smirk",
      "mood": "STEALTH",
      "text": "잠귀 종이 두 번 울리면 깬다! 발밑 냉장고째 아래로 한 번만 밀고, 멀리서 침대를 배달해!"
    },
    "subLine": "베스퍼: \"…푸딩 결재 서류… 발소리 내면 감사 반려야… zzz\"",
    "firstCarryLine": {
      "speaker": "vesper",
      "portrait": "vesper_jolt",
      "mood": "EAR 1/2!",
      "text": "…움찔! 방금 복도가 덜컥거렸는데… 한 번만 더 시끄러우면 전원 야근 소집이야… 쿨…"
    },
    "firstCarryReply": "모르: \"쉿! 잠귀 1/2 켜졌다! 이제 베스퍼에게서 떨어진 위쪽 타일만 조용히 밀어!\"",
    "grid": [
      {
        "id": "r1_00",
        "kind": "decor",
        "prop": "bookshelf",
        "locked": true,
        "label": "고서 서가"
      },
      {
        "id": "r1_10",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r1_20",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r1_30",
        "kind": "floor",
        "prop": "rug"
      },
      {
        "id": "r1_01",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r1_11",
        "kind": "bed",
        "label": "침대 GOAL"
      },
      {
        "id": "r1_21",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r1_31",
        "kind": "decor",
        "prop": "clock",
        "locked": true,
        "label": "괘종시계"
      },
      {
        "id": "r1_02",
        "kind": "fridge",
        "label": "야식 푸딩",
        "highlightCue": "down"
      },
      {
        "id": "r1_12",
        "kind": "floor",
        "prop": "rug"
      },
      {
        "id": "r1_22",
        "kind": "decor",
        "prop": "armchair",
        "locked": true,
        "label": "벨벳 의자"
      },
      {
        "id": "r1_32",
        "kind": "hazard",
        "label": "출근문"
      },
      {
        "id": "r1_03",
        "kind": "void"
      },
      {
        "id": "r1_13",
        "kind": "pillar",
        "prop": "cattower",
        "locked": true,
        "label": "고정 기둥"
      },
      {
        "id": "r1_23",
        "kind": "turn",
        "turnDir": "down",
        "label": "회전 ↴"
      },
      {
        "id": "r1_33",
        "kind": "floor",
        "prop": "wood"
      }
    ]
  },
  {
    "id": "room-02",
    "code": "ROOM 02",
    "clock": "02:15 AM",
    "title": "서가 사이 급행 납치",
    "subtitle": "잠귀 없는 워밍업 회랑! 회전 러그와 빈칸을 맞물려 네 번 만에 푸딩과 침대를 잇습니다",
    "alarmSec": 45,
    "par": 4,
    "walkerSpeed": 0.3,
    "walkerStart": {
      "col": 1,
      "row": 1,
      "dir": "right",
      "progress": 0.15
    },
    "openingLine": {
      "speaker": "morr",
      "portrait": "morr_smirk",
      "mood": "EXPRESS",
      "text": "이 복도는 카펫이 두꺼워서 발소리가 안 울려! 네 번 만에 푸딩 챙겨서 침대로 꽂아 넣어!"
    },
    "subLine": "베스퍼: \"…급행 결재 라인… 서가 모서리만 돌면… zzz\"",
    "firstCarryLine": {
      "speaker": "vesper",
      "portrait": "vesper_jolt",
      "mood": "CARRY!",
      "text": "…어라? 복도가 통째로 옆으로 미끄러지네… 무빙워크 복지인가… zzz"
    },
    "firstCarryReply": "모르: \"그대로 빈칸 길을 이어! 푸딩 냉장고 거치면 S랭크야!\"",
    "grid": [
      {
        "id": "r2_00",
        "kind": "turn",
        "turnDir": "down"
      },
      {
        "id": "r2_10",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r2_20",
        "kind": "hazard"
      },
      {
        "id": "r2_30",
        "kind": "pillar",
        "prop": "cattower",
        "locked": true
      },
      {
        "id": "r2_01",
        "kind": "hazard"
      },
      {
        "id": "r2_11",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r2_21",
        "kind": "decor",
        "prop": "bookshelf",
        "locked": true
      },
      {
        "id": "r2_31",
        "kind": "void"
      },
      {
        "id": "r2_02",
        "kind": "decor",
        "prop": "bookshelf",
        "locked": true
      },
      {
        "id": "r2_12",
        "kind": "fridge"
      },
      {
        "id": "r2_22",
        "kind": "bed"
      },
      {
        "id": "r2_32",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r2_03",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r2_13",
        "kind": "decor",
        "prop": "bookshelf",
        "locked": true
      },
      {
        "id": "r2_23",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r2_33",
        "kind": "floor",
        "prop": "wood"
      }
    ]
  },
  {
    "id": "room-03",
    "code": "ROOM 03",
    "clock": "02:50 AM",
    "title": "두 번 들어 옮기기",
    "subtitle": "방향 러그가 아래로 꺾기 전에 빈칸을 깔고, 두 번 태워 푸딩과 침대로 호위하세요",
    "alarmSec": 50,
    "par": 5,
    "walkerSpeed": 0.3,
    "walkerStart": {
      "col": 3,
      "row": 3,
      "dir": "left",
      "progress": 0.15
    },
    "openingLine": {
      "speaker": "morr",
      "portrait": "morr_smirk",
      "mood": "DOUBLE CARRY",
      "text": "방향 러그가 베스퍼를 출근문 쪽으로 꺾어! 미리 길을 깔고 두 번은 태워서 들어 올려!"
    },
    "subLine": "베스퍼: \"…러그 화살표 따라… 토요일 회계실로… zzz\"",
    "firstCarryLine": {
      "speaker": "vesper",
      "portrait": "vesper_jolt",
      "mood": "LIFT 1!",
      "text": "…방바닥이 나를 업고 가네… 한 번 더 태워 주면 퇴근 도장 찍어 줄지도… zzz"
    },
    "firstCarryReply": "모르: \"한 번 더 태워야 침대 줄에 닿아! 출근문 칸은 피해!\"",
    "grid": [
      {
        "id": "r3_00",
        "kind": "decor",
        "locked": true,
        "prop": "bookshelf"
      },
      {
        "id": "r3_10",
        "kind": "hazard"
      },
      {
        "id": "r3_20",
        "kind": "decor",
        "locked": true,
        "prop": "bookshelf"
      },
      {
        "id": "r3_30",
        "kind": "decor",
        "locked": true,
        "prop": "bookshelf"
      },
      {
        "id": "r3_01",
        "kind": "bed"
      },
      {
        "id": "r3_11",
        "kind": "fridge"
      },
      {
        "id": "r3_21",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r3_31",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r3_02",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r3_12",
        "kind": "decor",
        "locked": true,
        "prop": "bookshelf"
      },
      {
        "id": "r3_22",
        "kind": "hazard"
      },
      {
        "id": "r3_32",
        "kind": "void"
      },
      {
        "id": "r3_03",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r3_13",
        "kind": "decor",
        "locked": true,
        "prop": "bookshelf"
      },
      {
        "id": "r3_23",
        "kind": "turn",
        "turnDir": "down"
      },
      {
        "id": "r3_33",
        "kind": "floor",
        "prop": "carpet"
      }
    ]
  },
  {
    "id": "room-04",
    "code": "ROOM 04",
    "clock": "03:30 AM",
    "title": "쌍둥이 몽유 대소동",
    "subtitle": "사역마 모르까지 졸면서 몽유 합류! 두 몽유병자가 서로 튕기기 전에 각각의 침대로 재우세요",
    "alarmSec": 60,
    "par": 7,
    "walkerSpeed": 0.3,
    "walkerStarts": [
      {
        "col": 1,
        "row": 0,
        "dir": "left",
        "progress": 0.15
      },
      {
        "col": 0,
        "row": 1,
        "dir": "down",
        "progress": 0.15
      }
    ],
    "openingLine": {
      "speaker": "morr",
      "portrait": "morr_smirk",
      "mood": "TWIN SYNC",
      "text": "큰일 났어… 나도 졸려서 같이 걷고 있잖아?! 베스퍼랑 나, 둘 다 침대에 골인시켜 줘!"
    },
    "subLine": "베스퍼: \"…감사 인원 2명 확인… 부딪히면 반대로 튕긴다… zzz\"",
    "firstCarryLine": {
      "speaker": "vesper",
      "portrait": "vesper_jolt",
      "mood": "DUO CARRY!",
      "text": "…누가 고양이랑 나를 교대로 배달하고 있지… 연어캔이랑 푸딩 둘 다 챙겨… zzz"
    },
    "firstCarryReply": "모르: \"한 명 먼저 재우면 그 침대는 기둥처럼 막혀! 순서 잘 맞춰!\"",
    "grid": [
      {
        "id": "r5_00",
        "kind": "hazard"
      },
      {
        "id": "r5_10",
        "kind": "floor"
      },
      {
        "id": "r5_20",
        "kind": "decor",
        "locked": true
      },
      {
        "id": "r5_30",
        "kind": "floor"
      },
      {
        "id": "r5_01",
        "kind": "floor"
      },
      {
        "id": "r5_11",
        "kind": "bed"
      },
      {
        "id": "r5_21",
        "kind": "fridge"
      },
      {
        "id": "r5_31",
        "kind": "decor",
        "locked": true
      },
      {
        "id": "r5_02",
        "kind": "floor"
      },
      {
        "id": "r5_12",
        "kind": "bed"
      },
      {
        "id": "r5_22",
        "kind": "decor",
        "locked": true
      },
      {
        "id": "r5_32",
        "kind": "decor",
        "locked": true
      },
      {
        "id": "r5_03",
        "kind": "floor"
      },
      {
        "id": "r5_13",
        "kind": "turn",
        "turnDir": "left"
      },
      {
        "id": "r5_23",
        "kind": "void"
      },
      {
        "id": "r5_33",
        "kind": "floor"
      }
    ]
  },
  {
    "id": "room-05",
    "code": "ROOM 05",
    "clock": "04:05 AM",
    "title": "잠귀 감사관의 우회로",
    "subtitle": "잠귀 한도 3칸! 첫 납치 뒤 멀리서 침대를 내려 보내고 마지막 순간 한 번 더 태우세요",
    "alarmSec": 60,
    "par": 8,
    "walkerSpeed": 0.3,
    "ear": {
      "cap": 3
    },
    "walkerStart": {
      "col": 0,
      "row": 2,
      "dir": "up",
      "progress": 0.15
    },
    "openingLine": {
      "speaker": "morr",
      "portrait": "morr_smirk",
      "mood": "EAR 0/3",
      "text": "이번 방은 잠귀 한도가 3이야! 먼저 아래로 태워 빼낸 뒤, 위쪽 침대를 조용히 끌어내려!"
    },
    "subLine": "베스퍼: \"…새벽 세 시 회랑 순찰… 바닥 삐걱대면 시말서 두 장… zzz\"",
    "firstCarryLine": {
      "speaker": "vesper",
      "portrait": "vesper_jolt",
      "mood": "CREAK!",
      "text": "…누가 내 발밑 마룻바닥을 옮겼지… 푸딩 냄새가 나니 일단 참는다… zzz"
    },
    "firstCarryReply": "모르: \"좋아, 소음 여유는 딱 한 번뿐! 멀리 있는 타일로 길을 먼저 짜 놓자!\"",
    "grid": [
      {
        "id": "e642_00",
        "kind": "decor",
        "prop": "bookshelf",
        "locked": true,
        "label": "고서 서가"
      },
      {
        "id": "e642_10",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "e642_20",
        "kind": "bed",
        "label": "침대 GOAL"
      },
      {
        "id": "e642_30",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "e642_01",
        "kind": "fridge",
        "label": "야식 푸딩"
      },
      {
        "id": "e642_11",
        "kind": "floor",
        "prop": "rug"
      },
      {
        "id": "e642_21",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "e642_31",
        "kind": "decor",
        "prop": "clock",
        "locked": true,
        "label": "괘종시계"
      },
      {
        "id": "e642_02",
        "kind": "floor",
        "prop": "hero_rug"
      },
      {
        "id": "e642_12",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "e642_22",
        "kind": "decor",
        "prop": "armchair",
        "locked": true,
        "label": "벨벳 의자"
      },
      {
        "id": "e642_32",
        "kind": "hazard",
        "label": "출근문"
      },
      {
        "id": "e642_03",
        "kind": "void"
      },
      {
        "id": "e642_13",
        "kind": "pillar",
        "prop": "cattower",
        "locked": true,
        "label": "고정 기둥"
      },
      {
        "id": "e642_23",
        "kind": "turn",
        "turnDir": "down",
        "label": "회전 ↴"
      },
      {
        "id": "e642_33",
        "kind": "floor",
        "prop": "wood"
      }
    ]
  },
  {
    "id": "room-06",
    "code": "ROOM 06",
    "clock": "04:44 AM",
    "title": "달빛 거울의 지름길",
    "subtitle": "달 스위치를 밟으면 꿈 위상 전환! 막힌 서가가 비밀 회전 러그와 통로로 변신합니다",
    "alarmSec": 60,
    "par": 10,
    "walkerSpeed": 0.3,
    "walkerStart": {
      "col": 0,
      "row": 2,
      "dir": "right",
      "progress": 0.15
    },
    "openingLine": {
      "speaker": "morr",
      "portrait": "morr_smirk",
      "mood": "DREAM PHASE",
      "text": "초승달 타일을 밟으면 방이 꿈 거울 위상으로 뒤집혀! 막힌 서가가 비밀 지름길로 열릴 거야!"
    },
    "subLine": "베스퍼: \"…거울 너머 결재실… 달빛 스위치 ON… zzz\"",
    "firstCarryLine": {
      "speaker": "vesper",
      "portrait": "vesper_jolt",
      "mood": "MIRROR!",
      "text": "…방금 서가가 거울 속으로 사라졌는데… 꿈이니까 감사 보고서엔 안 적을게… zzz"
    },
    "firstCarryReply": "모르: \"달 스위치를 밟혀서 꿈 통로를 열고 황금 침대로 마무리해!\"",
    "grid": [
      {
        "id": "r6_00",
        "kind": "floor",
        "prop": "carpet"
      },
      {
        "id": "r6_10",
        "kind": "turn",
        "turnDir": "down"
      },
      {
        "id": "r6_20",
        "kind": "floor",
        "prop": "rug"
      },
      {
        "id": "r6_30",
        "kind": "floor",
        "prop": "wood"
      },
      {
        "id": "r6_01",
        "kind": "floor",
        "prop": "rug"
      },
      {
        "id": "r6_11",
        "kind": "decor",
        "locked": true,
        "prop": "bookshelf",
        "label": "꿈 거울 서가"
      },
      {
        "id": "r6_21",
        "kind": "void"
      },
      {
        "id": "r6_31",
        "kind": "floor",
        "dream": {
          "kind": "hazard"
        },
        "prop": "wood"
      },
      {
        "id": "r6_02",
        "kind": "floor",
        "prop": "rug"
      },
      {
        "id": "r6_12",
        "kind": "decor",
        "locked": true,
        "dream": {
          "kind": "floor"
        },
        "prop": "bookshelf",
        "label": "꿈 거울 서가"
      },
      {
        "id": "r6_22",
        "kind": "decor",
        "locked": true,
        "dream": {
          "kind": "turn",
          "turnDir": "up"
        },
        "prop": "bookshelf",
        "label": "꿈 거울 서가"
      },
      {
        "id": "r6_32",
        "kind": "hazard",
        "label": "출근문"
      },
      {
        "id": "r6_03",
        "kind": "moon",
        "label": "달 스위치"
      },
      {
        "id": "r6_13",
        "kind": "fridge",
        "label": "야식 푸딩"
      },
      {
        "id": "r6_23",
        "kind": "turn",
        "turnDir": "left"
      },
      {
        "id": "r6_33",
        "kind": "bed",
        "label": "침대 GOAL"
      }
    ]
  }
];

export const REACTIONS = {
  "fridge": {
    "speaker": "vesper",
    "portrait": "vesper_jolt",
    "mood": "SNACK ★",
    "text": "…커스터드 푸딩 압수 완료… 야간 감사 보너스 인정… (우물우물) zzz",
    "sub": "모르: \"자면서도 한 입에 삼키네. 이제 조용히 침대로 골인시켜!\""
  },
  "earWarn": {
    "speaker": "morr",
    "portrait": "morr_smirk",
    "mood": "EAR DANGER!",
    "text": "쉿!! 잠귀 종이 한계 직전이야! 빨간 종이 뜬 인접 타일은 건드리지 말고 멀리서 밀어!",
    "sub": "베스퍼: \"…으음… 누가 내 귓가에서 가구를 끄는 소리가… zzz?!\""
  },
  "woke": {
    "speaker": "vesper",
    "portrait": "vesper_jolt",
    "mood": "WOKE UP!!",
    "text": "누가 새벽에 마룻바닥을 공사장처럼 끌어?! 잠 다 깼으니 전원 긴급 야근 감사 소집이야!!",
    "sub": "모르: \"으악 잠귀 터졌다! 베스퍼 옆(붉은 종 표시)에선 타일을 연속으로 밀면 안 돼!\""
  },
  "flip": {
    "speaker": "morr",
    "portrait": "morr_smirk",
    "mood": "FLIP 180°",
    "text": "반전 러그를 밟고 지나가면서 화살표가 정반대로 뒤집혔어!",
    "sub": "베스퍼: \"…복도 표지판이… 거울처럼 돌아가네… zzz\""
  },
  "teeter": {
    "speaker": "morr",
    "portrait": "morr_smirk",
    "mood": "VOID!!",
    "text": "야야야 발밑에 바닥 없어!! 추락하기 전에 빨리 타일 끼워 넣어!",
    "sub": "베스퍼: \"…계단이… 왜 별빛으로 되어 있지… 기우뚱… zzz?!\""
  },
  "hazard": {
    "speaker": "morr",
    "portrait": "morr_smirk",
    "mood": "OVERTIME!",
    "text": "으악 토요일 출근문에 찍혔다! 시간 되감으니까 이번엔 바닥 밀어서 빼내!",
    "sub": "베스퍼: \"…안 돼… 주말 출근 결재 도장 찍히면… 으아악!\""
  },
  "win": {
    "speaker": "vesper",
    "portrait": "vesper_snug",
    "mood": "CLOCK-OUT!",
    "text": "…강제 퇴근 결재 완료… 내일 정오 전에 깨우는 자는 계약 해지야… 쿨…",
    "sub": "모르: \"휴, 잠귀도 안 깨우고 완벽 호위 성공! 이제 내 연어캔 내놔.\""
  },
  "phase": {
    "speaker": "morr",
    "portrait": "morr_smirk",
    "mood": "DREAM ON!",
    "text": "달 스위치 작동! 방이 꿈 거울 위상으로 뒤집히면서 서가 지름길이 열렸어!",
    "sub": "베스퍼: \"…벽이… 유리 거울처럼 통과되네… zzz\""
  }
};

# 구현 설명 (Three.js 캐비닛 · 물리 · 오디오 · 저장 구조)

## 1. 오프라인 Three.js PBR 캐비닛 렌더링 (`game.js`)
- **완전 오프라인 구동**: 로컬 번들 `assets/three.module.min.js` (Three.js r170)와 절차적 Canvas 2D 텍스처(호두나무 결·범프맵, 헤어라인 황동 러프니스맵, 상감 코인 베드 패턴), `PMREMGenerator` 기반 공방 환경 반사맵을 사용해 외부 네트워크 요청 없이 금속·목재 PBR 질감을 렌더링합니다.
- **반응형 세로 프레이밍 (`fitCamera`) 및 투하 영역 클리핑 (`isInsideDropZone`)**: `320×568`부터 `390×844` 이상까지 화면 종횡비에 맞춰 카메라 거리와 시야각을 자동 보정하여 좌우 측면 유실구, 상단 오르골 크라운, 경사 투입구, 왕복 푸셔, 앞쪽 회수 트레이가 잘림 없이 한 화면에 들어옵니다. 터치 입력은 상단 HUD 하단~앞쪽 낙하 턱(`LIP_Z`) 및 캐비닛 외곽 프레임 내부로만 제한해 앞 트레이나 캐비닛 하단 빈 공간 오터치 시 동전이 소비되지 않습니다.
- **상단 오르골 메커니즘 연동**: 캐비닛 상단 아치 내부에 실린더 핀드럼·음판 콤·메인기어·벨 해머 3D 조형물이 배치되어 있으며, 각 부품이 회수될 때마다 해당 3D 기구가 점등·회전·진동하며 실제 오르골이 조립되는 과정을 시각적으로 보여줍니다.

## 2. 2.5D 결정론적 강체 디스크 물리 솔버
- **고정 타임스텝 (`120Hz`)**: `FIXED_DT = 1 / 120` 서브스텝으로 구동되며, 실시간 프레임 루프와 QA용 고속 시뮬레이션(`stepMs`)이 동일한 시뮬레이션 시계(`simTimeMs`)를 공유합니다.
- **3단계 이동 상태**:
  1. `chute`: 상단 경사 투입 선반을 따라 가속 낙하
  2. `pusher_deck`: 푸셔가 전진해 있을 때 푸셔 상판에 안착한 뒤, 푸셔 후퇴 시 후면 스크레이퍼 벽에 걸려 메인 베드로 낙하
  3. `bed` → `falling_front` / `falling_side`: 메인 베드 위 접촉 전달 후 앞쪽 낙하 턱(`z > 3.26`) 또는 좌우 측면 유실구(`|x| > 3.79`)로 분기 추락
- **후방→전방 정렬 Gauss-Seidel 접촉 해석**: 매 서브스텝마다 물체를 `z` 오름차순(푸셔 쪽에서 앞턱 쪽)으로 정렬한 뒤 8회 반복 위치 보정을 수행해, 푸셔의 전진 변위가 스펀지 현상 없이 앞열 동전과 부품까지 즉각 전달됩니다.

## 3. 절차적 WebAudio 오르골 합성 (`assets/coin-audio.js`)
- `CoinAudioHook`은 외부 오디오 파일 없이 모달 금속 타격 합성(골드·실버·젬 비배음 부분음)과 D장조 64스텝 오르골 시퀀서를 제공합니다.
- 동시 발음 상한(`MAX_COIN_VOICES = 12`)과 오디오 클록 선예약(`ORG_LOOK = 0.12s`)을 통해 다수의 동전이 연속 낙하할 때도 클리핑이나 프레임 저하 없이 깨끗한 금속 타격음과 오르골 4성부 반주를 유지합니다.

## 4. 저장 스키마 및 QA 검증 훅
- **`localStorage` (`marble_mint_dozer_v2`)**:
  - `muted`: 음소거 여부
  - `codex.parts`: 4대 부품별 누적 획득 횟수·최초/최근 획득일
  - `codex.completedDays`: 날짜별 완성 횟수 및 최소 사용 코인 기록
  - `daily[dateKey]`: 당일 시작 여부, 보유/사용/회수/유실 코인, 4슬롯 달성 배열, 테이블 위 잔여 동전·부품 좌표 스냅샷
- **자동화 검증 인터페이스 (`window.__marbleMint`)**:
  - `getState()`: `{ started, completed, dateKey, coins, coinsUsed, collectedCoins, lostSideCoins, collectedCount, slots, codexCount, fps, muted, activePartsOnTable, ... }` 반환
  - `start()`, `dropAt(normX)`, `stepMs(ms)`, `retrySameDay()`, `setMuted(muted)` 제공

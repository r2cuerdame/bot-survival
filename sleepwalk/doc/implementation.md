# SLEEPWALK — 구현 구조 및 검증 규격 (v2)

## 1. 공개 / 검수 빌드 분리 (Step 5 · V9 규격)
- **공개 빌드 (`index.html` → `js/game.js` → `js/app.js`)**:
  - `window.__sleepwalk` 등 테스트 브리지를 일절 노출하지 않으며 `?qa=1`·`?review=1`·`?unlock=1` 등 URL 파라미터 진입점도 완전히 차단한다.
  - 초기 진입 시 `ROOM 01`만 열려 있고(`02`~`06` 5개 잠금), 클리어마다 다음 밤이 순차 해금(`localStorage` `sleepwalk_v2_progress_v1`)된다.
- **검수 전용 빌드 (`review.html` → `js/review.js` + `js/solver-worker.js` → `js/app.js`)**:
  - 하단 `검수`(`≥44px`) 버튼 및 검수 패널에서 **전체 해금 토글**(메모리 전용, 해제 시 플레이어 세이브 바이트 100% 복원)과 **원탭 오토플레이 토글**(`solver-worker.js` Web Worker 비동기 0-1 BFS + 6개 전 방 `1×`/`×2.5` 선계산 최적해 테이블, 메인 스레드 블로킹 `0ms`, 세이브 비오염)을 분리 제공한다.

## 2. 파일 구성 및 제작 가이드 v2 (`V1~V10` · `S1~S7` · `G1~G6`) 대응
- `doc/art_direction.md`: 잠금 7색 팔레트(`#060919`, `#0d142e`, `#39ecff`, `#ffc45c`, `#ff3e7f`, `#2dffb9`, `#f3f7ff`), 히어로 고정폭 숫자 폰트(`tabular-nums`), 세계관·화자 바이블.
- `styles.css`: `390×844` 기본 및 `320×568` 폴백에서 잘림·겹침 `0건` 및 모든 DOM 조작 타깃(`#startBtn`, `#soundBtn`, `#vibeBtn`, `#resetBtn`, `#pauseBtn`, `#speedBtn`, `.room-tab`×6 [`48×44px`~`57×46px`], 일시정지·결과·검수 모달 버튼) `≥44×44px` 보장. `will-change: opacity`·`contain: layout paint` 및 초상화 DOM 선디코딩 스트립(`.preload-strip`)으로 전환 스파이크(`>50ms`)를 차단한다.
- `js/audio.js` · `js/sfx.js`:
  - **S1 / S2 / V10**: 타이틀 대기(`preTapLoad`) 중 `AudioContext({ latencyHint: 'interactive' })`, `DynamicsCompressor`, `44.1kHz` 노이즈 및 4종 나무 삐걱(`PREBAKED_WOOD_BANK`) 버퍼를 선생성해 첫 탭 시 `ctx.resume()`만으로 지연·콜드 스터터 없이 확인음과 오르골 BGM을 즉시 재생한다.
  - **S3 / S4 / S5 / S6**: 모든 방(`ear`·비-`ear`·`twin`·`dream`)의 슬라이드와 보행 이벤트를 단일 `SleepSfx` 세계관 음향으로 통합하고, 직접 조작·결과에만 `10~22ms` 햅틱(토글 지원)을 부여하며, 클리핑 `0`(피크 `≤ -1 dBFS`, UI음은 BGM 대비 `15~24 dB` 감쇠)을 유지한다.
  - **S7**: 일시정지 모달 내 `출력 지연 보정 (0ms / +100ms / +200ms S23+)` 옵션(`sleepwalk_v2_latency_ms_v1`)으로 모바일 스피커·블루투스 출력 지연을 보정한다.
- `js/core.js` · `js/stages.js` · `tools/self-test.mjs`: 무주석 순수 틱 코어 및 0-1 BFS 솔버로 단위 테스트 `14/14` + 6개 전 스테이지 게이트 `24/24`(`solvable`, `carryRequired`, `par == BFS`, `idle != won`) 총 `38/38 ALL PASS`를 검증한다.

## 3. 코드 및 오프라인 원칙
- `RULES 19`에 따라 모든 HTML/CSS/JS 파일에 주석을 두지 않으며(`COMMENT_HITS = 0`), 외부 CDN·네트워크 요청을 일절 사용하지 않는다.

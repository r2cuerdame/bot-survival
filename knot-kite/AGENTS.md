# KNOT KITE — 문서 인덱스 (RULES 19)

엉킨 연줄을 한 손 드래그로 풀어 연을 하늘로 띄우는 **모바일 세로형 평면 그래프 매듭 풀기 퍼즐**입니다. 코드에는 주석을 두지 않으며, 기획 의도와 구조는 아래 문서를 정본으로 삼습니다.

상태: **M1·M2 보드·연출·APK 결합 완료 (2026-12-20)** — 생성기 코어 자가 검증 통과 및 웹 보드(`index.html`·`js/board.js`), 시간대별 하늘·승리 연출(`js/sky.js`), 절차 사운드(`js/audio.js`), 로컬 저장(`js/save.js`), Android WebView APK(`android/`) 결합 완료. RULES 20 프로토타입 엔진 원칙에 따라 웹 프로토타입으로 시작하고, 채택되면 Godot으로 포팅합니다. 실험 저장소 `r2cuerdame/bot-survival/knot-kite/`에서 프로토타입을 만들고, 채택되면 `PurpleShipHub`로 승격합니다(RULES 20).

## 1. 프로젝트 문서 (`doc/`)
1. [doc/overview.md](doc/overview.md) — 기획서와 지향점 (한 줄 소개, 왜 이 게임인가, 타깃 감각, 하지 않을 것)
2. [doc/features.md](doc/features.md) — 핵심 기능 (조작, 승리 조건, 스테이지 구성, 말뚝·팽팽한 줄 기믹, Daily, 점수·별, 연출·사운드)
3. [doc/implementation.md](doc/implementation.md) — 구현 설명 (100% 가해 생성기, 보드 결합 인터페이스, 교차 판정, 일일 시드, 구조, 자가 검증, 빌드·배포·APK)
4. [doc/roadmap.md](doc/roadmap.md) — 단계별 마일스톤, 봇 분담, 승격 기준

## 2. 소스
- [index.html](index.html) — 모바일 세로형 캔버스·상하 안전 영역 HUD·모달 엔트리
- [js/rng.js](js/rng.js) — `xorshift32`, FNV-1a, Daily 시드, 결정적 `dsin`/`dcos`
- [js/geometry.js](js/geometry.js) — 선분 교차·교차 수·간격·원 교집합 투영
- [js/graph_gen.js](js/graph_gen.js) — 100% 가해 생성기 `generate(seed, L, opts)`, `STAGES`, `dailyParams`
- [js/board.js](js/board.js) — 터치 드래그(`64px` 반경·`-136px` 상단 오프셋), 말뚝·팽팽한 줄 무장/Undo, 방패연 렌더, 핀치 줌
- [js/sky.js](js/sky.js) — 시간대별 하늘(새벽·아침·한낮·노을·오늘의 바람·밤), 구름·바람·언덕·매듭 해소 불꽃
- [js/audio.js](js/audio.js) — Web Audio 펜타토닉 현음·바람 합성기 및 네이티브/웹 햅틱 브리지
- [js/save.js](js/save.js) — 스테이지 별·기록, KST Daily 연속 일수·공유 문구, 설정(`localStorage`)
- [android/](android/) — 무의존성 오프라인 WebView APK 래퍼 (`com.purpleship.knotkite`)
- [tools/self-test.mjs](tools/self-test.mjs) — `npm run self-test` (node 헤드리스 자가 검증)

## 3. 작업 원칙
- 모바일(세로 터치) 우선, 엄지 한 손으로 끝까지 플레이 가능해야 한다 (RULES 14).
- 모든 퍼즐은 생성 시점에 정답 배치가 존재함을 구조적으로 보장한다. "운 나쁘면 못 푸는 판"은 0건이어야 한다.
- 코드 주석 금지, 설계 설명은 `doc/`에 쓴다 (RULES 19).
- 피드백은 모아서 통합 빌드로 제출한다 (RULES 20).

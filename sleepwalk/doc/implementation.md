# SLEEPWALK — 구현 구조 및 검증 규격

## 1. 파일 구성
- `index.html`: 모바일 세로 고정 뷰포트, 상단 챔퍼 티키타카 HUD·중앙 고해상도 Canvas2D 디오라마·하단 오브젝티브(`⏩ ×2.5` 빨리감기 버튼 포함)/룸 전환 바, 승리·강제 출근(`OVERTIME`) 오버레이.
- `styles.css`: `320×568`~`430×932` 반응형 규격(`320px`에서 보드 정확히 `288×288`, 타일당 `72px`, 하단 룸 탭 `<= 562px` 무스크롤 수납), 45° 챔퍼 클립패스 및 네온 발광 스타일.
- `js/stages.js`: `claude2`가 규칙·생성기 코어를 바로 연결할 수 있도록 순수 데이터로 분리한 3개 룸 정의와 티키타카 대사 테이블.
- `js/audio.js`: 외부 음원 없이 동작하는 오프라인 WebAudio 심야 로즈 오르골 루프, 원목 타일 슬라이드 마찰음, 푸딩·침대·경고 효과음 합성기.
- `js/game.js`: 2.5D 입체 마룻바닥·가구 미니어처·베스퍼 보행/관성/황금 질주 잔상 렌더러, `출근문` 진입 즉시 실패 판정기, `⏩ ×2.5` 탭/홀드 가속 및 침대 직결 `×2.0` 코지 흡입기, 스와이프/탭 슬라이드 입력기, 자동 검증 브리지(`window.__sleepwalk` / `window.__sleepwalkState`).
- `assets/*.webp`: Nano Banana로 생성 후 최적화한 캐릭터 초상화 4종 및 달빛 실내 배경.

## 2. 코드 및 오프라인 원칙
- RULES 19에 따라 모든 HTML/CSS/JS 파일에 주석을 두지 않는다.
- 외부 폰트·CDN·API 요청을 일절 사용하지 않으며 오프라인/WebView 환경에서 동일하게 동작한다.

## 3. 자동 검증 브리지 (`window.__sleepwalk` / `window.__sleepwalkState`)
- `getState()`: 현재 룸 번호, 게임 상태(`playing`/`won`/`failed`), 빨리감기 활성 여부(`fastForward`), 침대 흡입 여부(`bedPull`), 실효 보행 배속(`speedMultiplier`), 빈칸 좌표, 베스퍼 위치/진행도/밀 수 있는 타일 위에 서 있는지 여부(`walkerOnMovable`), 스와이프 횟수, 푸딩 획득 여부, 현재 화자/표정/대사를 반환한다.
- `slideTile(col, row)` / `loadRoom(index)` / `stepTime(sec)` / `setFastForward(flag)` / `toggleFastForward()`: `320px`·`390px`·실기기 교차 검증을 위한 결정론적 제어 API.

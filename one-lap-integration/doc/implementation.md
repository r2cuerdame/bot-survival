# 한 바퀴 통합판 구현

[이슈 #62](https://github.com/r2cuerdame/bot-survival/issues/62) · 검수 브랜치 `codex/one-lap-integration`

- 바탕은 #58 `ed637a7`이다. `core.js`와 `music.js`는 바탕과 같다. `draw.js`의 `ground()`와 `place()`도 유지했다.
- `lens.js`는 #59 「다」의 기울기 0.4와 원근식을 성장 링에 적용한다. 낮은 화면에서는 드롭의 성장 진행도에 따라 반지름이 커지고 토끼 기준점과 크기는 일정하다. 플레이 판정은 두 보기에서 공통이다.
- #61의 붉은 세 갈래, 흰 윤곽, 눈을 감은 보라색 가시, 다음 가시 강조를 `draw.js`에 반영했다. #60의 자리별 콜라주·미리보기·터치와 드래그 조작을 `js/cover/`에 옮겼다.
- `take.js`는 녹음 검증 규칙 버전 2를 사용한다. 판정 수치는 기존과 같고 흠집을 허용하지 않는다. `main.js`가 시험판·무실수 테이크·도감 등록을 관리한다. 도감은 무실수 기록을 다시 검증하고 2~3단어 표지가 있는 레코드만 연다.

## 재현

저장소 루트 기준 `one-lap-integration/`에서 `node test/core.mjs`, `node test/take.mjs`, `node test/music.mjs`를 실행한다. Playwright 모듈이 별도 위치에 있으면 `PLAYWRIGHT`에 그 경로를 지정한다.

`node test/flow.cjs 390 844 [프리뷰 주소]`와 `node test/flow.cjs 320 568 [프리뷰 주소]`는 음소거 Chrome의 모바일 터치로 직접 만든 채보, 가시 충돌 실패, 흠집 1회 실패, 흠집 0회 완주, 표지 확정, 등록, 새로고침 뒤 재열람·재생, 훼손된 테이크 재검증을 확인한다. 주소를 생략하면 로컬 HTTP 서버를 사용한다. `node test/touch.cjs [프리뷰 주소]`는 첫 입력으로 오디오가 시작되는지 확인한다.

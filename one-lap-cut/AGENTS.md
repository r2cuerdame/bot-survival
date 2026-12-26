# 한 바퀴 세 모드 분리판 · 문서 인덱스

오너 2026-12-24 13:34 피드백으로 만든 격리 후보. 성장 플레이, 레코드 제작 검증, 다시 듣기를 서로 섞지 않는다.

- [doc/implementation.md](doc/implementation.md): 세 모드의 규칙, 상태 전이, 저장, 측정값, 검사
- [doc/iphone-review.md](doc/iphone-review.md): #68 후속 후보의 화면·경로 비교와 iPhone 검수 절차
- [doc/depth-mix-review.md](doc/depth-mix-review.md): #94 후속 후보의 정주행 지면과 음악 믹스, 검수 항목
- `js/music.js`·`js/view.js`는 `one-lap-grow`와 바이트까지 같아야 한다. `test/course.mjs`가 막는다
- 2.5D 시점은 `js/record/`에만 있다. 성장 플레이에서 부르지 않는다
- 코드에 주석을 달지 않는다. 화면 글자를 바꾸면 `assets/jua-cut.woff2`에 새 글자를 넣는다

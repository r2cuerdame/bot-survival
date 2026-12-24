# 일반 플레이판

주소: https://night-shift-play.purpleshiphub.workers.dev

- 바탕 = 정식 승격된 판 `d863ca0`(#49, 근무 1·2·3). 규칙·그림·소리·메뉴·문구 파일은 그대로다
- 달라진 것은 세 파일
  - `shared-audio/js/engine.js`: 소리가 끊긴 뒤(`interrupted`) 터치하면 다시 켜기(`ad71dfa`)
  - `js/main.js`·`index.html`: QA 단추, `qa`·`stage`·`seed` 주소 옵션, 검사 창구(`__nightShiftProbe`) 제거
- 저장 키는 바탕과 같다(`nightShiftSlow.save`, `nightShift.options`). 브라우저 저장은 주소마다 따로라 다른 주소의 진행은 넘어오지 않는다
- 넣지 않은 것: 조명·전력, 가/나/다, 듣기, 소품, 깡통 줄, 밤 1 수정 후보(#67)
- 알려진 점: 첫 등장 길은 바탕과 같이 고정이다. 고친 후보는 #67이고 오너 검수 전이다

## 검사

배포본에는 검사 창구가 없다. 검사는 받은 `main.js`의 마지막 줄에 상태 읽기를 덧붙여 돌리고, 덧붙이지 않은 화면은 따로 연다. 항상 음소거.

- `node test/normal.cjs 390 844 [그림 폴더] [주소]`: 새 저장으로 근무 1을 일부러 지고, 다시 근무, 근무 1·2·3 완주, 근무마다 새로고침, 다시 하기까지. 약 7분
- `node test/edge-play.cjs <주소> [그림 폴더]`: 옛 저장 읽기, 끊긴 소리 복귀, 소리 끔, WebKit 화면. 약 1분

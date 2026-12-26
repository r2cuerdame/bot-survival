# 서른세 번

사슬에 매단 종을 휘두르고, 던지고, 되부르는 한 손가락 모바일 아케이드. 신규 후보(웹 프로토타입), 승격 전.

## 문서
- `doc/design.md`: 기획, 지향점, 핵심 규칙, 구현, 검사 숫자, 약한 점

## 파일
- `js/core.js` 규칙만(그림 없음, 1/120초 고정). `js/view.js` three.js 화면. `js/models.js` 도형. `js/sound.js` 합성 소리와 음악. `js/main.js` 입력, 멈칫, 안내, 메뉴.
- `test/core.mjs` 규칙 검사, `test/fair.mjs` 붉은 표시와 판정이 같은지, `test/bots.mjs [판 수] [봇,봇]` 난이도 비교, `test/play.cjs` 실제 터치, `test/look.cjs` 장면 사진, `test/sound.cjs` 소리 크기.

## 지킬 것
- 코드에 주석을 달지 않는다. 집 PC에서는 음소거로만 시험한다.
- `?qa=1`은 검사용이다. `?act=`는 `?qa=1`과 함께일 때만 듣는다. 승격 전에 뺀다.

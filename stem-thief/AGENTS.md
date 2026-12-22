# STEM THIEF : 두 스테이지 판

훔친 물건이 소리를 내는 잠입 액션의 웹 프로토타입. 걸으면 조용하고 뛰면 시끄러우며, 많이 들수록 더 시끄럽다. 1스테이지는 이 규칙만 쓰고 2스테이지는 1차판(`claude2/stem-thief`)의 음악 규칙을 더한다.

## 문서 색인
- [doc/game.md](doc/game.md): 규칙, 화면, 코드 구조, 검사와 배포 방법
- [audio/items/README.md](audio/items/README.md): 물건 소리와 진동 데이터

## 작업 기준
- 웹 정적 파일만 쓴다. 빌드 과정은 없고 `index.html`이 시작점이다.
- 코드에 주석을 달지 않는다. 규칙과 이유는 `doc/`에 적는다.
- 규칙 수치는 `js/core.js`의 `STEP`, `ITEMS`, `BOX`, `VOICES`, `TUNE`, `STAGES`에서만 바꾸고, 바꾸면 `node test/sim.mjs`와 `node test/orders.mjs`를 돌린다. 오르골 예고·울림 길이와 시계 간격은 `audio/items/items.json`에서만 바꾼다.
- 들리는 거리는 `noiseRadius()` 하나로만 구한다. 판정, 바닥 원, 예고 점선, 음량이 모두 이 값을 쓴다.
- 훔친 소리가 플레이어를 돕는 기능, 소리 던지기, 유인, 전철·천둥 스테이지는 넣지 않는다.
- 화면 글자를 바꾸면 `tools/fonts.py`로 글꼴을 다시 뽑는다.
- 집 PC에서 도는 브라우저 검사는 모두 음소거로 실행한다.

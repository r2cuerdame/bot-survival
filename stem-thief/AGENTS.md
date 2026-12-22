# STEM THIEF : 시끄러운 보물

훔친 물건이 소리를 내는 잠입 액션의 웹 프로토타입. 많이 들수록 내 소리가 커지고 경비가 그 소리를 듣고 온다. 음악의 빈틈을 읽는 1차판(`claude2/stem-thief`)과 비교하려고 따로 만든 판이다.

## 문서 색인
- [doc/game.md](doc/game.md): 규칙, 화면, 코드 구조, 검사와 배포 방법
- [audio/items/README.md](audio/items/README.md): 물건 소리와 진동 데이터

## 작업 기준
- 웹 정적 파일만 쓴다. 빌드 과정은 없고 `index.html`이 시작점이다.
- 코드에 주석을 달지 않는다. 규칙과 이유는 `doc/`에 적는다.
- 규칙 수치는 `js/core.js`의 `NOISE`, `BOX`, `MUSIC`, `TUNE`에서만 바꾸고, 바꾸면 `node test/sim.mjs`를 돌린다.
- 훔친 소리가 플레이어를 돕는 기능, 오페라 극장, 소리 던지기, VU 미터 경보는 넣지 않는다.
- 화면 글자를 바꾸면 `tools/fonts.py`로 글꼴을 다시 뽑는다.
- 집 PC에서 도는 브라우저 검사는 모두 음소거로 실행한다.

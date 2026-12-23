# 한 바퀴 가시 보기판 · 문서 인덱스

[성장판](../one-lap-grow/AGENTS.md)의 가시 표시만 잘 보이게 고친 비교 후보. 규칙·음악·판정·표시가 켜지는 시점은 성장판과 같고, 그림(`js/draw.js`)만 다르다.

- [doc/compare.md](doc/compare.md): 고친 것, 전/후 숫자와 캡처, 갑자기 보인 원인, 못 본 것
- 규칙과 설계는 성장판 문서를 본다: [design](../one-lap-grow/doc/design.md), [implementation](../one-lap-grow/doc/implementation.md)
- 소리·진동은 [`shared-audio`](../shared-audio/README.md)를 import만 한다
- 코드에 주석을 달지 않는다. `js/core.js`·`js/music.js`·`js/view.js`는 성장판과 같은 파일이어야 한다

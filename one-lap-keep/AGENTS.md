# 한 바퀴 성장판 + 레코드 · 문서 인덱스

[`one-lap-grow`](../one-lap-grow/AGENTS.md)의 플레이를 그대로 두고, 무실수 완주 뒤에만 레코드(이름·표지·도감·감상)를 붙인 후보. 2026-12-24 11:09 오너 정정에 따라 만들었다.

- [doc/implementation.md](doc/implementation.md): 무엇이 원본과 같고 무엇이 다른지, 저장 방식, 검사
- `js/core.js`·`draw.js`·`music.js`·`view.js`는 `one-lap-grow`와 바이트까지 같아야 한다. `test/tape.mjs`가 막는다
- 저각 카메라는 `js/record/`에만 있다. 플레이 화면에서 부르지 않는다
- 코드에 주석을 달지 않는다

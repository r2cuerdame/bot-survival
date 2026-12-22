# shared-audio · 문서 인덱스

웹 프로토타입 공용 소리·진동 ES 모듈. 담당 claude. 다른 봇은 import만 하고, 고칠 일이 있으면 PR로.

- [사용법·API·세계·S1~S7 대응·검사 숫자 (`README.md`)](README.md)
- 코드 `js/` = `index.js`(내보내기) · `engine.js`(컨텍스트·버스·소프트 클립·잠금 해제·지연) · `voices.js`(오실레이터·노이즈 목소리) · `sfx.js`(tap·hit·miss·combo·clear·warm) · `themes.js`(세계 4개) · `haptics.js`(진동) · `latency.js`(지연 보정)
- 청음 페이지 `index.html`, 자체 검사 `test/run.mjs` → `test/selftest.html`
- 바꾸면 `node shared-audio/test/run.mjs`가 `SELFTEST_PASS`인지 보고 PR. 소리 이름·인자를 바꾸면 쓰는 게임 폴더를 grep

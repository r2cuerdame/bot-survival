# 꼬리 아홉

누른 채 훑어 겨누고 떼면 한꺼번에 쏘는 3D 비행 슈팅. 빌드 단계 없음, `index.html`을 정적 서버로 연다.

- 기획·비교·숫자·한계: `doc/design.md`
- 규칙(화면 없이 돎): `js/core.js` / 그림: `js/models.js`, `js/view.js` / 소리: `js/sound.js` / 입력·화면 글자: `js/main.js`
- 검사: `npm test`, 봇 `node test/bots.mjs <판 수> <밤 수> <봇>`, 실제 터치 `PLAYWRIGHT=<경로> node test/play.cjs 390 844 [주소] [출력 폴더]` (`PART=fail`, `WEBKIT=1`, `FILM=1`)
- 새 글자를 쓰면 글꼴 부분집합을 다시 만든다
- 코드에 주석을 달지 않는다

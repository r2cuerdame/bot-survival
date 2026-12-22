# 잿불 공방 · 문서 인덱스

적을 처치해 얻은 두 재료를 화로에서 직접 두드려 열쇠로 바꾸고, 그 열쇠로 문을 여는 모바일 웹 첫 방 (이슈 #30).

- [doc/room.md](doc/room.md) — 첫 방 기획, 조작, 재료 인과, 수치, 구현 구조, 검사
- 코드 `js/` = `game.js`(규칙·상태, 화면 없음) · `draw.js`(캔버스 그림) · `main.js`(입력·카메라·소리·결과 화면)
- 소리·진동은 [`shared-audio`](../shared-audio/README.md)를 import만 한다
- 검사 `test/play.mjs`, 화면 증거 `check/`
- 코드에 주석을 달지 않는다. 화면 문구를 바꾸면 글꼴 서브셋에 새 글자를 넣는다([doc/room.md](doc/room.md) 글꼴)

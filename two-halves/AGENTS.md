# 두 동강 (신규 모바일 아케이드 후보, 2026-12-26)

문서 인덱스
- [doc/game.md](doc/game.md): 한 줄 요약, 규칙, 한 판의 흐름, 구현, 검사 수치, 한계
- [doc/research.md](doc/research.md): 참고한 상용작, 가져온 원리, 비슷한 게임과의 차이

실행: `node test/serve.mjs 4921` 뒤 http://127.0.0.1:4921/ . 빌드 없음, 외부 라이브러리 없음. 집 PC 검사는 항상 음소거로 한다.
검사용 창구(`window.__two`)는 주소에 `?qa=1`이 있을 때만 열린다. 승격 전에 지운다.
글자를 바꾸면 `python test/font.py`로 글꼴을 다시 줄인다(`test/out/BlackHanSans.ttf` 필요, OFL).

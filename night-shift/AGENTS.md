# 야간 근무(가칭) · 문서 인덱스

감시자의 의자 뒤에서 CCTV를 보다가, 공동 방을 빠져나와 길목에 나타난 동물을 발로 차 돌려보내는 세로 전용 3D 웹 시제품. 첫 근무 4대에서 시작해 근무마다 한 대씩 늘어 9대까지 가고, 7번째 근무에서 반전으로 끝난다. `?qa=1`은 근무를 골라 시작한다.

- **`claude/night-shift-play`는 일반 플레이판이다(근무 1·2·3). [doc/play.md](doc/play.md)를 먼저 읽는다.** 실험 규칙을 넣지 않고, 검증된 버그 수정만 받는다
- **이 브랜치는 느린 공포판의 근무 1·2·3이다. 먼저 [doc/slow.md](doc/slow.md)의 22차, 20차, 19차, 18차, 17차, 16차, 14차를 읽는다.** 아래 문서의 템포·검사 값은 #44 판 기준이다
- **걸어서 이동하는 후보판(`claude/night-shift-walk`): [doc/walk.md](doc/walk.md)**
- [doc/design.md](doc/design.md): 지향점, 규칙과 값, 의자·전화·엔딩
- [doc/implementation.md](doc/implementation.md): 파일 구조, 검사 방법과 결과, 확인 못 한 것
- [doc/clues.md](doc/clues.md): 근무별 단서와 엔딩 컷, 배치 이유, 검사
- [doc/research.md](doc/research.md): 유사작 조사(1차 2D 때 + 3D 구조 추가 조사)와 다른 점
- 소리·진동 바탕은 [`shared-audio`](../shared-audio/README.md)를 import만 한다
- 3D는 `vendor/`의 three.js r180(MIT)을 쓴다. 빌드 단계는 없다
- 코드에 주석을 달지 않는다. 화면 문구를 바꾸면 글꼴 서브셋을 다시 만든다(implementation.md)

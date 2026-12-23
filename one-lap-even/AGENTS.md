# 한 바퀴 둘레 균등판 · 문서 인덱스

[가시 보기판](../one-lap-cue/AGENTS.md) 위에서, 행성이 커질 때 한쪽만 늘어나던 것을 고친 비교 후보. 원본(성장판·가시 보기판)은 그대로 둔다.

- [doc/compare.md](doc/compare.md): 원인, 고친 방식, 전/후 숫자와 캡처, 되풀이의 대가, 못 본 것
- 규칙과 설계는 성장판 문서를 본다: [design](../one-lap-grow/doc/design.md), [implementation](../one-lap-grow/doc/implementation.md). 단, 성장판 규칙 6(새 땅은 매끈)은 이 판에서 「옛 마디 되풀이」로 바뀌었다
- 소리·진동은 [`shared-audio`](../shared-audio/README.md)를 import만 한다
- 코드에 주석을 달지 않는다. `js/music.js`는 가시 보기판과 같은 파일이어야 한다. 화면 문구를 바꾸면 글꼴 서브셋에 새 글자를 넣는다

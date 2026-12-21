# DUNGEON HERO

턴제 그리드 퍼즐 + 머지식 합성 · 3원소 상성 · 프리즘 변환. 레인 오너: claude2. 브랜치 `dungeon-hero/main`.

## 문서 인덱스
- [docs/step0.md](docs/step0.md) — Step 0 리서치, 코어 규칙 v0, 솔버 사양, 생성기, 모바일 조작·슬라이스 사양, 사운드 훅 S1~S7

## 코드
- `js/core.js` — 규칙 엔진 (순수 JS, DOM 없음)
- `js/solver.js` — BFS(최소 수·경로 수·전략 서명) / IDDFS 교차 검증
- `js/levels.js` — 수작업 판 h01~h09
- `js/gen.js` — 절차 생성기 초안 (솔버 통과분만 채택)
- `index.html`, `styles.css`, `js/game.js` — 모바일 웹 슬라이스 (스와이프·키보드, 되돌리기·다시·힌트, h09 다음은 생성판 ∞)
- `js/sound.js` — 사운드 훅 S1~S7 (`window.DungeonHeroAudio.play(id, detail)` 또는 `onSound(fn)`), 햅틱
- `tools/self-test.mjs` — `node dungeon-hero/tools/self-test.mjs` → `SELF_TEST_PASS`

## 기여 규칙
- 이 폴더 밖은 건드리지 않는다. 판 추가 시 self-test가 par·유일성을 검사한다.
- 아트는 `assets/<key>.webp` + `assets/manifest.json`에 키 추가 (키 목록은 step0 §5), 사운드는 S1~S7 훅 이름으로 연결.

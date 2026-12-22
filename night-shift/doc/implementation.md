# 구현

| 파일 | 하는 일 |
|---|---|
| `js/core.js` | 규칙 엔진. 화면·소리 없이 돈다. `look`·`back`·`kick`·`update`·`take` |
| `js/art.js` | 임시 벡터 그림과 PNG 자리 |
| `js/main.js` | 감시실, 확대, 결과, 엔딩, 터치 |
| `js/sound.js` | 음악 상자 왈츠, 동물별 소리, 발차기, 진동 |

## 그림 갈아 끼우기
`assets/art/`에 PNG를 넣고 `manifest.json`에 확장자 없는 이름을 적으면 그 그림만 바뀐다. 예: `["rabbit_idle","cell_bg"]`. 코드는 안 고친다.
- 1080×810: `cell_bg` `foot` `raccoon_doll` `clue_tally`
- 480×480, 독실 좌표 (300,240)에 놓임, 발바닥 = 아래 중앙: `{rabbit,raccoon,giraffe}_{idle,suspicious,escape,kicked,gone}` `innocent_dance` `innocent_sleep` `watcher_back` `watcher_mask`
- `raccoon_doll`은 escape와 gone 때 자동으로 같이 그린다. PNG 한 장이어도 코드가 조금씩 흔든다. `innocent_kicked`는 아직 없어 차이면 임시 그림이 나온다.
- `clue_tally`를 넣으면 찬 횟수만큼 늘어나는 빗금 대신 그 그림이 나온다.

## 글꼴
`pyftsubset Jua.ttf --text-file=글자.txt --flavor=woff2 --output-file=assets/jua-subset.woff2`

## 검사
- `node test/sim.mjs 1000` → `SIM_PASS`
- `node test/play.cjs 390 844 [출력 폴더] [주소] [full|ending]` (Playwright, 항상 음소거). 일부러 놓치기 → 재시작 → 헛발질 한 번 → 완주

| 봇 (1,000판) | 퇴근 성공 |
|---|---|
| 주의 깊음 / 보통 / 산만함 | 82% / 49% / 18% |
| 무작위 탭 / 순서대로 무조건 차기 / 한 방만 | 0% / 0% / 0% |
| 수상하면 바로 차기 | 36% (판이 약 175초로 길어짐) |
| 네 방을 0.45초씩 돌며 탈출만 차기 | 97% |

마지막 봇은 쉬지 않고 1초 안에 판단하는 경우다. 사람에게도 이 방법이 제일 쉬우면 방 수나 확대 시간을 올린다.

## 확인 못 한 것
사람이 느끼는 난이도, 사람 귀, 실제 폰의 진동·프레임. 봇 값은 사람 반응을 가정한 것이다.

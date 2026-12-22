# 한 바퀴 구현

| 파일 | 하는 일 |
|---|---|
| `js/core.js` | 규칙만. 화면·소리를 모른다. `start` · `advance(시각)` · `tap(시각)` |
| `js/music.js` | 소리를 로딩 때 미리 굽고, 16분음표 단위로 예약 |
| `js/draw.js` | 캔버스 그림 전부 |
| `js/main.js` | 화면 흐름, 입력, 진동, 지연 보정 |

- **시계:** 게임 시각 = 오디오 시계 − 출력 지연(`shared-audio`의 `latency()`). 화면 프레임 사이는 `performance.now()`로 잇는다. 탭은 이벤트가 생긴 시각으로 되돌려 판정한다.
- **점프:** 공중 230 ms. 가시는 칸보다 115 ms 뒤에 있어 박에 맞춰 뛰면 꼭대기에서 넘는다. 허용 오차 ±85 ms, 「딱!」 ±40 ms. 모든 묶음의 칸 간격이 점프보다 길다.
- **드롭 예약:** 네 번째 꽃을 잡은 순간 다음 마디 드롭이 정해진다. 그 뒤에 밟으면 취소된다.
- **지연 보정:** 타이틀 왼쪽 위 메트로놈 단추. 결과는 이 게임 전용 키 `oneLap.latency`에 저장한다.
- **글꼴:** Jua를 화면 문구 글자만 남겨 `assets/jua-subset.woff2`로 만들었다. `pyftsubset Jua-Regular.ttf --text-file=글자.txt --flavor=woff2`.
- **검사용 연결:** 페이지가 열리기 전에 `window.__oneLapProbe` 함수를 심은 자동 검사에만 상태를 넘긴다. 공개 화면에 검사 단추나 주소 옵션은 없다.

## 검사
- `node one-lap/test/core.mjs`: 규칙. 정답 완주, 꽃 고르기 모든 경우, 늦고 빠른 입력, 칸 간격, 흔들린 입력의 통과율
- `node one-lap/test/play.cjs 390 844 exact 캡처폴더 [주소]`: 크롬 자동 플레이. `exact`·`key`·`late`·`early`. Playwright 위치는 환경 변수 `PLAYWRIGHT`

## 아직 확인 못 한 것
사람 귀로 들은 곡의 재미, 폰 스피커, 실기기 지연과 진동, 폰 프레임.

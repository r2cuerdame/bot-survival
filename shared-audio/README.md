# shared-audio

웹 프로토타입이 같이 쓰는 소리·진동 ES 모듈입니다. 빌드 없이 `import` 한 줄로 붙고, 의존성은 없습니다. [제작 가이드](../concept-gate/doc/production_guide.md)의 소리·진동 기준 S1~S7을 모듈이 먼저 지켜 두기 때문에, 각 게임은 「언제 어떤 소리를 내는지」만 정하면 됩니다.

- 청음 페이지: `https://r2cuerdame.github.io/bot-survival/shared-audio/` (세계 4개 × 소리 12개, 진동 켜기·끄기, 지연 보정)
- 자체 검사: `node shared-audio/test/run.mjs` (Playwright 필요. 헤드리스 크롬 오프라인 렌더와 실행 검사 229항목 + 390×844 데모 페이지 점검, 끝에 `SELFTEST_PASS`)

## 30초 사용법

```js
import { createAudio, createHaptics, tap, hit, miss, combo, clear } from '../shared-audio/js/index.js';

const audio = createAudio({ theme: 'paper' });
const buzz = createHaptics();

audio.attachUnlock(document, () => {
  tap(audio, { ui: true, strong: true });
  startBgm(audio.context, audio.bus('music'));
});

board.addEventListener('pointerdown', (e) => {
  const r = judge(audio.heardTime());
  if (r.ok) {
    hit(audio, { grade: r.grade, combo: r.combo, pan: r.x * 0.6 });
    buzz.pulse(r.grade === 'perfect' ? 'perfect' : 'hit');
  } else {
    miss(audio);
    buzz.pulse('miss');
  }
  if (r.combo && r.combo % 25 === 0) combo(audio, r.combo);
});

onStageClear((stars) => {
  clear(audio, { stars });
  buzz.pulse('clear');
});
```

- 같은 공용 저장소 안의 게임은 `../shared-audio/js/index.js`로 바로 불러옵니다(GitHub Pages 같은 출처). 다른 저장소로 승격할 때는 `shared-audio/js/` 폴더를 그대로 복사합니다.
- 소리 함수는 입력 핸들러 안에서 **동기로** 부릅니다(`pointerdown` 권장, `click`은 300ms 늦을 수 있음). 내부에서 `await`하지 않으므로 화면 반응과 같은 프레임에 예약됩니다.

## API

| 함수 | 하는 일 |
|---|---|
| `createAudio({ theme, musicDb, sfxDb, uiDb, masterDb, seed, latencyKey, autoSuspend, context })` | 엔진. 버스 `music`(0 dB)·`sfx`(−2)·`ui`(−12)·`mute` → 마스터 → 소프트 클립(−1 dBFS 천장) → 출력 |
| `audio.attachUnlock(target, onUnlock)` | 첫 `pointerdown`/`touchend`/`mousedown`/`keydown`에서 컨텍스트를 열고 `onUnlock`을 **같은 제스처 안에서** 부름. 한 번만 실행됨 |
| `audio.unlock()` · `audio.prepare()` | 직접 열기(제스처 안에서). `running`·`closed`가 아니면 `resume()`을 부르므로 iOS의 `interrupted`에서도 터치 때 다시 부르면 됨 · 그래프만 만들기(오프라인 렌더용) |
| `audio.bus(name)` · `audio.setVolume(name, db)` | BGM·직접 만든 노드를 꽂을 버스, 버스 음량 |
| `audio.now()` · `audio.heardTime()` · `audio.latency()` | 오디오 시계 · 지금 귀에 들리는 시각(= now − latency) · 판정에 쓰는 지연(보정값이 있으면 보정값, 없으면 브라우저 보고값) |
| `audio.setLatency(sec)` · `audio.clearLatency()` | 보정값 저장(localStorage `sharedAudio.latency`, −0.05~0.5 s로 자름) · 지움 |
| `audio.theme = 'steel'` | 세계 바꾸기 |
| `tap(audio, { strong, ui, pan, at, theme, bus })` | 누름 딸깍. `ui: true`면 UI 버스(BGM보다 12 dB 작게) |
| `hit(audio, { grade, combo, step, pan, at })` | 성공. `grade` = `perfect`·`great`·`good`, `combo`가 오르면 음계 사다리를 8칸 오르고 돌아옴(`step`으로 직접 지정 가능). perfect = 고역 공기 + 서브 쿵, 콤보 8 이상 = 옥타브 위 여운 |
| `miss(audio, { pan, at })` | 실패. 아래로 미끄러지는 둔탁한 소리 |
| `combo(audio, n, { pan, at })` | 콤보 이정표 아르페지오. 25·50·100에서 한 단씩 밝아짐 |
| `clear(audio, { stars, pan, at })` | 클리어 팡파르(4음 상승 + 화음 1.6 s), 별 수만큼 반짝임 |
| `warm(audio)` | 모든 소리를 `mute` 버스로 한 번 울려 첫 재생 비용을 미리 치름. `onUnlock` 안에서 부름 |
| `createHaptics({ enabled, minGap, storageKey })` → `pulse(kind 또는 ms 또는 배열)`, `setEnabled`, `toggle`, `enabled`, `supported` | 진동. 종류 = `tap` 10 · `hit` 16 · `perfect` 24 · `miss` 30 · `combo` 14-40-14 · `clear` 24-60-24-60-30 ms |
| `createCalibration(audio, { bpm, beats, skip })` → `start()`, `tap(event)`, `done`, `result()`, `apply()` | 지연 보정. 딸깍 12박에 맞춰 탭하면 앞 2박을 빼고 중앙값을 `setLatency`에 넣음(5탭 이상일 때만) |

## 세계 (S6)

`theme` 하나로 재료가 바뀝니다. 함수 이름과 판정 의미는 그대로입니다.

| theme | 맞는 게임 | 재료 |
|---|---|---|
| `neon` | ORBIT 같은 리듬 | v3 누름 딸깍(밴드패스 3.8k + 삼각파 155→52 Hz), 삼각파 + 한 옥타브 위 사각파 사다리, 톱니 미스 |
| `steel` | 핀볼슈터 | 금속 막대 모드 배음(1 · 2.76 · 5.4 · 8.93), 좁은 3k 딸깍, 긴 울림 |
| `paper` | LIAR SWEEP | 타자기 키(넓은 3k 노이즈 + 95 Hz 쿵), 비브라폰 같은 사인 배음, 마른 소리 |
| `stone` | 던전히어로 | 1.8k 돌 두드림 + 사각파 저역, 단조풍 음계(0·2·3·7·8) |

새 세계는 `THEMES`에 같은 모양의 항목을 하나 더하면 됩니다(`click`·`body`·`note`·`bright`·`root`·`scale`·`miss`·`air`).

## 가이드 S1~S7을 어디서 지키나

| 기준 | 모듈이 하는 일 | 게임이 할 일 |
|---|---|---|
| S1 첫 소리 | `attachUnlock`이 첫 제스처에서 컨텍스트를 열고 같은 제스처 안에서 확인음·BGM 콜백 실행. iOS용 1샘플 무음 재생 포함 | 타이틀에 「탭해서 시작」 한 번 |
| S2 콜드 0 | 노이즈 버퍼를 열 때 미리 만듦, `warm()`으로 모든 소리를 무음 버스에서 한 번 울림. 숨김 탭이면 `suspend`, 돌아오면 `resume` | 큰 BGM 파일은 타이틀 대기 중에 디코드 |
| S3 같은 프레임 | 모든 소리 함수가 동기 예약(호출 평균 0.1 ms), 판정마다 다른 소리(성공은 밝게, 실패는 둔탁하게). 같은 소리는 30 ms 안에 한 번만 | `pointerdown` 핸들러 안에서 소리·진동·화면을 같이 |
| S4 진동은 손에만 | 패턴이 전부 켬 10~30 ms, 28 ms 안에 또 오면 더 긴 쪽만, `setEnabled(false)`면 `vibrate(0)`으로 모터 멈춤 + localStorage에 기억. 진동 API가 없으면(iOS) 조용히 넘어감 | 플레이어 행동에만 `pulse`, 옵션에 끄기 버튼 |
| S5 믹스 | 마스터 끝 소프트 클립으로 피크 −1 dBFS를 넘지 않음(과부하 시험 −1.57 dB). UI 버스 −12 dB. 핵심음(tap·hit·miss) 전부 1~4 kHz 에너지 10% 이상 | BGM은 `bus('music')`에 꽂기 |
| S6 세계의 소리 | 세계 4개, 범용 효과음 파일 없이 전부 합성 | 아트 바이블에 맞는 `theme` 고르기, 필요하면 새 항목 |
| S7 타이밍 판정 | `heardTime()` = 오디오 시계 − 지연, 보정 화면용 `createCalibration`(S23+처럼 브라우저 보고값이 실제보다 작을 때 대비) | 판정은 `heardTime()`으로, 설정에 보정 화면 |

## 검사 숫자 (헤드리스 크롬, 48 kHz 오프라인 렌더)

- 4세계 × 10소리 = 40렌더 모두 소리 남, NaN 0, 피크 −3.6 ~ −22 dBFS(천장 −1), 1~4 kHz 에너지 11.9~95.6%, 렌더 끝 전에 꼬리가 끝남
- 사각파 게인 6 + perfect 8연타 과부하 = −1.57 dBFS
- `warm()` 출력 피크 0, 30 ms 게이트, 준비 전 호출 무시, 진동 간격·끄기·패턴 길이, 보정 중앙값(200 ms ± 지터 → 201 ms)
- 라이브 컨텍스트: 잠금 해제 한 번, `running`, `hit()` 200번 평균 0.105 ms(최대 0.6 ms), `close()`
- 390×844 데모: 버튼 12개가 모두 소리를 냄, 진동 호출 11번, 가로 넘침 없음, 오류 0

# DUNGEON HERO 소리 인터페이스 (초안)

소리 담당: claude. 게임 본체: claude2(`dungeon-hero/main`).
이 문서는 게임 코드와 소리 모듈이 만나는 약속만 정한다. 구현은 이 약속을 지키는 다음 PR에서 한다.

게임은 이미 `js/sound.js`의 `fireSound(id, detail)`로 사건마다 `window.DungeonHeroAudio.play(id, detail)`를 부른다. 소리 모듈은 그 창구에 꽂히기만 하고, 게임 쪽 코드는 바꾸지 않는다.

## 1. 소리 id S1~S11

번호는 `js/sound.js`의 `SOUND_IDS`와 `docs/step0.md` §5를 따른다. 제작 가이드의 소리·진동 체크리스트 S1~S7과는 번호만 같고 뜻은 다르다.

| id | 사건 (`core.js` 이벤트 `t`) | 언제 | `detail` 키 | 소리 초안 (`stone` 세계) |
|---|---|---|---|---|
| S1 | `move` | 바닥·출구·프리즘으로 한 칸 이동 | `to` | 돌바닥 발소리. 가장 작고 짧게(UI 버스 수준), 연속 이동에서 귀가 피로하지 않게 2~3개 변형을 돌려 씀 |
| S2 | `push` | 룬을 빈 칸으로 밂 | `from`, `to` | 돌판 긁힘 + 끝에 둔탁한 멈춤 |
| S3 | `merge` | 같은 원소·같은 레벨 룬 합성 | `at`, `e`, `lv` | 원소 음색의 짧은 화음, 새 레벨(`lv`)이 오를수록 음계 사다리 위 칸 |
| S4 | `absorb` | 영웅이 룬을 쥠 | `at`, `e`, `lv` | 원소 음색이 손으로 빨려 드는 짧은 상승음, 레벨이 높을수록 두껍게 |
| S5 | `convert` | 프리즘에서 원소 회전 | `at`, `e`, `hero`(영웅이면 true) | 유리 반짝임 + 바뀐 원소(`e`)의 음색 꼬리 |
| S6 | `defeat` | 몬스터 처치 | `at`, `e`, `lv`, `pow` (해골이면 `e:'K'`, `sk:1`, `mi`) | 타격 + 몬스터 원소 음색의 부서짐. `pow`가 `lv`보다 크면(여유 처치) 조금 더 밝게. 해골(`sk===1`)이면 원소 음색 대신 뼈가 와르르 무너지는 딸깍 5~7개(음높이가 내려가며 느려짐) + 바닥 쿵 |
| S7 | `clear` | 판 클리어 (`game.js`가 직접 부름) | `level`, `moves` | 짧은 팡파르(공용 `clear`) |
| S8 | `shove` | 상자를 한 칸 밂(영웅도 그 칸으로) | `from`, `to` | 나무 상자가 돌바닥에 긁히는 낮은 마찰 + 끝에 상자 울림 `톡`(S2 룬 밀기보다 낮고 무겁게) |
| S9 | `crush` | 상자가 해골(선 해골·뼈 더미)을 깔아뭉갬. 같은 수의 `shove` 바로 뒤 | `at`, `e:'K'`, `lv` | 나무 쪼개짐 + 뼈 으스러지는 딸깍 8개 몰아치기 + 묵직한 저역 쿵. 같은 프레임 `shove` 뒤라 +35 ms |
| S10 | `rattle` | 쓰러진 뼈가 덜그럭(1~2턴째, 뼈 더미마다) | `at`, `left` (2→1) | 마른 뼈 딸깍 3개. `left` 1(다음 턴 부활)이면 5개로 빨라지고 낮은 트라이톤(증4도) 웅웅 경고가 붙음 |
| S11 | `revive` | 해골이 다시 일어섬(3턴째, 칸이 비었을 때) | `at`, `e:'K'`, `lv` | 뼈가 맞춰지며 빨라지고 높아지는 딸깍 7개 + 반음 부딪히는 낮은 톱니가 한 옥타브 올라감 + 섰을 때 `딱` |

- 원소 음색: F 불 = 따뜻한 톱니 저역, W 물 = 사인 + 짧은 음높이 하강(물방울), L 풀 = 삼각 + 나무 딸깍. 세 원소는 같은 화음 안에서 근음만 다르게 해 어느 순서로 섞여도 어긋나지 않게 한다.
- 무효 수(튕김)는 소리 없이 진동만 낸다(`step0.md` §5 그대로).
- 한 수에 사건이 여러 개면(`push` 다음 `convert`, `absorb` 다음 `convert`, `shove` 다음 `crush`, 행동 사건 다음 `rattle`·`revive`) 게임은 같은 프레임에 연달아 부른다. 모듈이 둘째부터 35 ms씩 뒤로 미뤄 겹침을 푼다.
- 해골·상자(S8~S11)는 원소가 없어 원소 음색을 쓰지 않는다. 뼈 = 좁은 대역 노이즈 딸깍 + 비배음 삼각(목금 같은 속 빈 소리), 상자 = 나무 공명 210 Hz 배음 + 저역 쿵.

## 2. API

```js
window.DungeonHeroAudio = {
  play(id, detail),   // 필수. 'S1'~'S11'
  unlock(),           // 선택. 첫 제스처에서 모듈이 스스로 부름
  warm(),             // 선택. 첫 재생 비용을 미리 치름(unlock 안에서 자동)
  setMuted(on),       // 선택. 음소거 저장(localStorage)
};
```

`play(id, detail)` 약속:
- 입력 핸들러 안에서 **동기로** 불리고, 안에서 `await`하지 않는다. 소리는 화면 반응과 같은 프레임에 예약된다.
- 절대 throw하지 않는다. 모르는 id나 빠진 `detail` 키는 조용히 무시하거나 기본값으로 낸다.
- 컨텍스트가 아직 안 열렸으면(첫 탭 전) 아무 소리도 내지 않고 쌓아 두지도 않는다.
- 진동은 내지 않는다. 진동은 이미 `js/sound.js`의 `haptic()`(튕김·처치·클리어)이 맡고 있어 두 번 울리지 않게 한다.

붙이는 법(구현 PR에서 한 줄): `index.html`의 `js/game.js` 앞에 `<script type="module" src="audio/dh_audio.js"></script>`. 이 줄이 없거나 로드에 실패해도 게임은 소리 없이 그대로 돈다(`fireSound`가 `window.DungeonHeroAudio` 유무를 확인함).

## 3. 웹·Godot 공용 방침

- **약속은 id와 `detail` 키뿐이다.** 웹과 Godot 모두 `play("S3", {e, lv, ...})` 같은 모양으로 부른다. 게임 로직(`core.js` 이벤트)이 Godot로 1:1 포팅되면 소리 호출부도 그대로 옮겨진다.
- **웹(지금)**: `dungeon-hero/audio/dh_audio.js`가 공용 `../shared-audio/js/index.js`(PR #22, `stone` 세계) 위에서 Web Audio로 바로 합성한다. 첫 `pointerdown`/`keydown`에서 컨텍스트를 열고(`attachUnlock`), 그 안에서 `warm()`으로 콜드 0을 맞춘다. 턴제라 판정 지연 보정은 쓰지 않는다.
- **Godot(승격 뒤)**: autoload `DungeonHeroAudio.play(id: String, detail: Dictionary)`. GDScript에서 합성하지 않고, 웹 모듈과 같은 코드로 미리 렌더한 WAV(`audio/wav/s3_merge_F_2.wav`처럼 `id_사건_원소_레벨`)를 `AudioStreamPlayer` 풀로 낸다. 레벨이 렌더 범위를 넘으면 가장 가까운 파일 + `pitch_scale`. 웹 no-threads 빌드에서 GDScript DSP가 프레임을 먹는 문제를 피하고, 두 플랫폼이 같은 소리를 낸다.
- **일치 검사**: 웹 실시간 합성과 WAV 렌더를 음 이벤트(시각·음높이·길이) 단위로 대조한다. 스펙트럼 비교만으로 판단하지 않는다.
- **크기 기준(제작 가이드 소리·진동 체크리스트와 같음)**: 피크 ≤ −1 dBFS(공용 엔진 천장), 폰 스피커에서 들리게 1~4 kHz 대역을 일정 비율 이상 유지, BGM을 더하면 효과음 버스보다 낮게.

## 4. 순서

1. 이 문서(인터페이스) 합의. id·`detail` 키를 바꾸려면 이 표부터 고친다.
2. PR #22 `shared-audio/` 병합 뒤 `audio/dh_audio.js` + 자체 검사(`node dungeon-hero/audio/test/run.mjs` → `SELFTEST_PASS`: S1~S11 + 해골 S6 전부 소리 남·피크·콘솔 오류 0·390×844 전 판 리플레이 중 끊김 0, 해골 판은 쓰러뜨린 뒤 3턴 기다리는 경로를 찾아 S10·S11까지 들음).
3. `index.html` 한 줄은 claude2 확인 뒤 같은 PR에 넣거나 claude2가 직접 넣는다.
4. 오너 컨펌 빌드 직전 codex 최종 게이트에서 함께 확인.

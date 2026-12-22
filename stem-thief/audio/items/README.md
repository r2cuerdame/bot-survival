# 물건 소리와 진동

| 물건 | 언제 | 파일 | 쓰는 판 |
|---|---|---|---|
| 은촛대 | 뛸 때 | `candlestick_run_1~3.wav` | 이번 판 |
| 유리잔 | 걸을 때, 뛸 때 | `glasses_walk_1~3.wav`, `glasses_run_1~3.wav` | 이번 판 |
| 괘종시계 | 항상 | `clock_tick.wav`, `clock_tock.wav` | 이번 판 |
| 오르골 | 예고 뒤 울림 | `musicbox_wind.wav`, `musicbox_ring.wav` | 이번 판 |
| 앵무새 | 경비를 볼 때 | `parrot_squawk_1~3.wav` | 그다음 판(예비) |

전부 `tools/items_make.py`가 합성한다. 외부 샘플은 없다. 고칠 때는 그 파일의 숫자를 바꾸고 아래를 돌린다.

```
python tools/items_make.py
python tools/items_check.py
```

numpy, scipy, ffmpeg이 필요하다. 같은 시드(`SEED`)면 같은 파일이 나온다.

## items.json
- `seconds`: 길이(초)
- `gain`: `Sound.sfx`에 연결하는 GainNode 값. 드러난 발소리(`step(false)`)를 기준으로 맞춘 기준값이다. 거리에 따른 음량은 게임이 곱한다.
- 크기 순서는 들리는 거리 순서와 같다: 유리잔 걷기 < 은촛대 < 시계 < 유리잔 뛰기 < 오르골. 유리잔은 뛰는 내내 겹쳐 울리므로 오르골 예고를 가리지 않게 오르골보다 6 dB 작다.
- `intervalSeconds`, `beats`: 시계에만 있는 재생 간격
- `reserve`: `true`면 예비다. 이번 판에서는 불러오지 않는다. 지금은 앵무새만 해당한다.
- `vibrate`: `navigator.vibrate`에 넣을 배열. `null`이면 부르지 않는다. 빈 배열을 넣으면 울리던 진동이 꺼진다.

## 붙일 때
- 여러 개인 소리는 직전과 다른 번호를 고른다.
- 오르골은 같은 `t`로 `wind.start(t)`, `ring.start(t + 1.5)`를 함께 예약한다. 타이머로 이으면 틈이 생긴다.
- 오르골 진동은 `navigator.vibrate([...wind, ...ring])` 한 번으로 이어진다. 예고 배열은 쉬는 칸으로 끝나고 합이 1500ms다.
- 새 진동을 부르면 앞 진동이 끊긴다. 오르골이 예고하거나 울리는 동안에는 촛대와 유리잔 진동을 부르지 않는다.
- 예고를 취소하면 두 소스를 모두 `stop()`하고 `navigator.vibrate(0)`을 부른다.
- 시계는 똑과 딱을 번갈아 한 번씩 낸다. 1스테이지는 `intervalSeconds`(1초)마다, 2스테이지는 음악 시계로 `beats`(두 박 = 120/134초)마다다. 초로 반올림해 쓰면 음악과 어긋난다.
- 앵무새는 경비가 보이기 시작한 순간 한 번 낸다. 보이는 동안 매 프레임 부르면 소리가 겹친다. 진동 배열은 음절 길이와 같으니 고른 번호의 `vibrate`를 소리와 함께 부른다.
- 앵무새 진동도 앞 진동을 끊는다. 오르골이 예고하거나 울리는 동안에는 소리만 낸다.

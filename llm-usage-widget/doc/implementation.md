# 구현 및 검증 설명

## 1. 파일 구성

| 경로 | 역할 |
|---|---|
| `widget.ps1` | Windows PowerShell 5.1 + WPF 창. `state/usage.json`, `state/settings.json`(창 위치·항상 위 여부), `state/widget.log`만 읽고 씁니다. |
| `read-all.mjs` | 수집기. Claude OAuth 사용량 API와 로컬 리더 2개를 병렬로 호출해 `state/usage.json`, `state/last-good.json`을 `tmp` → `rename`으로 원자적으로 갱신합니다. |
| `readers/codex.ps1` | Codex 세션 로그의 최신 한도 이벤트를 읽습니다. |
| `readers/agy.ps1` | `agy usage` CLI 출력을 모델군별 주간·5시간 잔량으로 바꿉니다. |
| `accounts.json` | 이 PC의 Claude 계정 목록(로컬 전용, 저장소 제외). 형식은 `accounts.example.json`. |
| `run-widget.vbs` | 콘솔 창 없이 `widget.ps1`을 띄우는 런처. 바탕화면용 `LLM 사용량.lnk`는 이 파일을 가리키며 저장소에는 넣지 않습니다. |
| `check/` | 검증용 mock 데이터, 실패 리더, 기준 스냅샷. |
| `state/` | 실행 중 생기는 상태 파일(저장소 제외). |

## 2. 설치

1. 이 폴더를 집 PC의 `%USERPROFILE%\agent-tools\llm-usage-widget\`에 둡니다(현재 설치 위치).
2. `accounts.example.json`을 `accounts.json`으로 복사하고, 계정별 Claude 설정 폴더 이름(`%USERPROFILE%` 아래 `dir`)을 실제 값으로 고칩니다. `optional: true`인 계정은 폴더가 없으면 목록에서 빠지고, 아니면 `폴더 없음`으로 표시합니다. 파일이 없으면 `.claude` 하나만 읽습니다.
3. `run-widget.vbs`의 바로가기를 만들어 실행합니다. 필요 런타임은 Windows 기본 PowerShell 5.1과 Node.js(18 이상, 내장 `fetch` 사용)뿐입니다.

## 3. 데이터 규격

### 3.1 `state/usage.json`

```json
{
  "readAt": "2026-12-20T17:49:46.489Z",
  "accounts": [
    {
      "id": "claude-1",
      "name": "Claude 팀 1",
      "windows": [
        { "kind": "week", "label": "주간", "remainingPct": 95, "resetsAt": "2026-12-27T07:00:00.000Z", "state": "ok" }
      ],
      "observedAt": null,
      "error": null,
      "stale": { "readAt": "...", "windows": [] }
    }
  ]
}
```

- `kind`: `week`(7일 창) 또는 `5h`(5시간 창). 페이스 계산의 전체 기간이 여기서 정해집니다.
- `remainingPct`: 남은 한도 `0~100`. 알 수 없으면 `null`.
- `state`: `ok` · `blocked`(잔량 0 또는 잠김) · `disabled`(그 창이 꺼진 요금제).
- `observedAt`: 원본 기록 시각(Codex처럼 로그 기반일 때만). 오래되면 위젯이 `N분 전 기록`을 붙입니다.
- `error`: 고정 안내 문구 또는 `null`. 오류일 때 `stale`에 마지막 정상값이 붙고, 위젯은 그것을 45% 불투명도로 그립니다.
- Claude는 `limits` 중 사용률이 0보다 큰 `weekly_scoped`(모델별 주간 한도)를 `주간·<모델명>` 라벨의 추가 창으로 넣습니다.

### 3.2 `state/last-good.json`

계정 `id`별 `{ readAt, windows }`. 오류 없이 창이 1개 이상 읽힌 계정만 덮어씁니다.

### 3.3 리더 출력(표준 출력 JSON 배열)

```json
[{ "name": "Codex", "windows": [{ "kind": "week", "remainingPct": 37, "resetsAt": "...Z", "state": "ok" }], "observedAt": "...Z", "error": null }]
```

`read-all.mjs`는 이 출력을 그대로 믿지 않고 이름 40자·라벨 16자 자르기, `kind`·`state` 허용값 검사, 잔량 `0~100` 고정, 날짜 재해석을 거친 뒤 저장합니다. 리더가 30초 안에 끝나지 않으면 강제 종료하고 `읽기 시간 초과`로 처리합니다.

## 4. 리더별 규칙

### 4.1 Codex (`readers/codex.ps1`)

- `%USERPROFILE%\.codex\sessions` 아래 `rollout-*.jsonl`만 읽습니다. 인증 파일(`auth.json`)은 열지 않습니다.
- Codex가 쓰고 있는 로그일 수 있어 `ReadWrite` 공유 모드로 엽니다.
- 가장 최근 세션에는 아직 한도 이벤트가 없을 수 있어 최신 8개 파일까지 거슬러 찾습니다.
- `payload.type == token_count` 이벤트의 `rate_limits`만 채택합니다. 다른 이벤트(`response_item` 등)에 들어 있는 비슷한 객체는 무시합니다(codex 검증 12/19 19:52 지적 반영).
- `window_minutes` 300 → `5h`, 10080 → `week`.
- 초기화 시각이 지났는데 새 로그가 없으면 예전 값을 그대로 넘기고, 위젯이 `초기화됨 · 새 기록 대기`로 표시합니다(같은 검증 지적 반영). 새 잔량을 모르면서 100%로 보이지 않게 하기 위해서입니다.

### 4.2 AGY (`readers/agy.ps1`)

- `PATH`의 `agy`, 없으면 `%LOCALAPPDATA%\agy\bin\agy.exe`를 찾아 `agy usage`를 실행합니다(20초 제한).
- 탭 구분 줄 `모델군 · 라벨 · 값 · 초기화 시각`을 읽습니다. 라벨에 `Five Hour`/`5h`가 있으면 `5h`, `Week`가 있으면 `week`.
- 값이 `N%`이면 잔량, `disabled`면 꺼짐, 그 밖은 `unknown`.
- 기본 모델군 `Gemini Models`, `Claude and GPT models`는 실패해도 자리를 유지합니다.

### 4.3 오류 코드

리더는 예외 원문을 절대 내보내지 않고 아래 코드만 출력합니다. 예외 메시지에 로컬 경로가 섞일 수 있기 때문입니다.

| 코드 | 화면 문구 |
|---|---|
| `no_sessions` | 세션 폴더 없음 |
| `no_record` | 최근 한도 기록 없음 |
| `access_denied` | 접근 거부 |
| `locked` | 로그 사용 중 · 잠시 뒤 다시 |
| `not_found` | 실행 파일·파일 없음 |
| `run_failed` | 실행 실패 |
| `timeout` | 읽기 시간 초과 |
| `no_data` | 사용량 항목 없음 |
| 그 밖 | 읽기 실패 |

Claude 쪽 문구는 `폴더 없음`, `로그인 정보 없음`, `토큰 만료 · 그 계정 CLI 켜면 갱신`, `네트워크 오류`, `인증 만료 · 그 계정 CLI 켜면 갱신`(401/403), `조회 제한 · 잠시 뒤 다시`(429), `조회 실패 (상태코드)`, `응답 해석 실패`입니다. `widget.ps1`의 `Get-SafeError`는 이 목록과 `조회 실패 (\d{3})` 형식만 통과시키고 나머지는 `읽기 실패`로 바꿉니다. 예전 형식의 상태 파일에 원문이 남아 있어도 화면·툴팁에 나오지 않습니다.

## 5. 비밀값 처리

- Claude 액세스 토큰은 각 계정 폴더의 `.credentials.json`에서 읽어 요청 헤더에만 씁니다. 토큰이 만료됐으면 요청하지 않고, 갱신(refresh)도 하지 않습니다. 갱신은 그 계정의 CLI가 켜질 때 CLI가 합니다.
- `state/` 파일, 로그, 화면, 툴팁 어디에도 토큰·이메일·로컬 경로를 쓰지 않습니다.

## 6. 오프스크린 스냅샷 및 검증 스위치 (`widget.ps1`)

포커스를 빼앗거나 실행 중인 본체 창을 건드리지 않고(스냅샷 전용 Mutex 분리) 화면 밖에서 렌더링해 PNG로 저장합니다.

- `-Snapshot <경로.png>`: 실제 `read-all.mjs`를 1회 실행한 뒤 결과를 캡처하고 종료합니다.
- `-UsageFile <mock.json>`: 지정한 JSON 데이터로 즉시 렌더링해 캡처합니다.
- `-Tab usage|pace`: 캡처 또는 시작 시 열 탭을 강제 지정합니다.
- `-ForceReading`: 읽기 진행 중 상태(`읽는 중…` + 새로고침 버튼 비활성화)를 강제로 렌더링합니다.
- `-ReaderScript <스크립트.mjs>`: 대체 수집기. `check/fail-reader.mjs`(종료 코드 1)로 `갱신 실패` 상태를 재현합니다.

예시:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -STA -File widget.ps1 -UsageFile check\mock-usage.json -Tab usage -Snapshot out.png
powershell -NoProfile -ExecutionPolicy Bypass -STA -File widget.ps1 -UsageFile check\mock-oldfmt.json -ReaderScript check\fail-reader.mjs -Snapshot out.png
```

## 7. 검증 자료 (`check/`)

| 파일 | 내용 |
|---|---|
| `mock-usage.json` | 계정 5개, 막힘·꺼짐·토큰 만료(+이전 값) 포함 |
| `mock-pace-now.json` | 페이스 탭 7가지 경우(초기화 시각 없음, 0% 막힘, 100%, 초기화 직후, 초기화 경과, 과속, 여유). 생성 시각 기준 상대값이라 오래 지나면 일부가 `초기화됨`으로 바뀝니다. |
| `mock-oldfmt.json` | 예전 형식의 오류 원문(가짜 경로·토큰 표식)이 든 상태 파일 |
| `fail-reader.mjs` | 종료 코드 1로 끝나는 수집기 |
| `snap-pace-7cases.png`, `snap-usage-7cases.png` | 7가지 경우의 기준 스냅샷 |

교차 검증은 codex가 맡았습니다(12/19 v1·WPF판·오류 정제, 12/20 구형 상태 파일·갱신 실패·페이스 막대 재검증).

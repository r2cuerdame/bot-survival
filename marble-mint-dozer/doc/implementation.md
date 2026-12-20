# 구현 설명 (Three.js 캐비닛 · 물리 · 오디오 · 저장 구조)

## 1. 오프라인 Three.js PBR 캐비닛 렌더링 (`game.js`)
- **완전 오프라인 구동**: 로컬 번들 `assets/three.module.min.js` (Three.js r170)와 절차적 Canvas 2D 텍스처(호두나무 결·범프맵, 헤어라인 황동 러프니스맵, 상감 코인 베드 패턴), `PMREMGenerator` 기반 공방 환경 반사맵을 사용해 외부 네트워크 요청 없이 금속·목재 PBR 질감을 렌더링합니다.
- **반응형 세로 프레이밍 (`fitCamera`) 및 투하 영역 클리핑 (`isInsideDropZone`)**: `320×568`부터 `390×844` 이상까지 화면 종횡비에 맞춰 카메라 거리와 시야각을 자동 보정하여 좌우 측면 유실구, 상단 오르골 크라운, 경사 투입구, 왕복 푸셔, 앞쪽 회수 트레이가 잘림 없이 한 화면에 들어옵니다. 터치 입력은 상단 HUD 하단~앞쪽 낙하 턱(`LIP_Z`) 및 캐비닛 외곽 프레임 내부로만 제한해 앞 트레이나 캐비닛 하단 빈 공간 오터치 시 동전이 소비되지 않습니다.
- **상단 오르골 메커니즘 연동**: 캐비닛 상단 아치 내부에 실린더 핀드럼·음판 콤·메인기어·벨 해머 3D 조형물이 배치되어 있으며, 각 부품이 회수될 때마다 해당 3D 기구가 점등·회전·진동하며 실제 오르골이 조립되는 과정을 시각적으로 보여줍니다.

## 2. 2.5D 결정론적 강체 디스크 물리 솔버
- **고정 타임스텝 (`120Hz`)**: `FIXED_DT = 1 / 120` 서브스텝으로 구동되며, 실시간 프레임 루프와 QA용 고속 시뮬레이션(`stepMs`)이 동일한 시뮬레이션 시계(`simTimeMs`)를 공유합니다.
- **3단계 이동 상태**:
  1. `chute`: 상단 경사 투입 선반을 따라 가속 낙하
  2. `pusher_deck`: 푸셔가 전진해 있을 때 푸셔 상판에 안착한 뒤, 푸셔 후퇴 시 후면 스크레이퍼 벽에 걸려 메인 베드로 낙하
  3. `bed` → `falling_front` / `falling_side`: 메인 베드 위 접촉 전달 후 앞쪽 낙하 턱(`z > 3.26`) 또는 좌우 측면 유실구(`|x| > 3.79`)로 분기 추락
- **후방→전방 정렬 Gauss-Seidel 접촉 해석**: 매 서브스텝마다 물체를 `z` 오름차순(푸셔 쪽에서 앞턱 쪽)으로 정렬한 뒤 8회 반복 위치 보정을 수행해, 푸셔의 전진 변위가 스펀지 현상 없이 앞열 동전과 부품까지 즉각 전달됩니다.

## 3. 절차적 WebAudio 오르골 합성 (`assets/coin-audio.js`)
- `CoinAudioHook`은 외부 오디오 파일 없이 모달 금속 타격 합성(골드·실버·젬 비배음 부분음)과 D장조 64스텝 오르골 시퀀서를 제공합니다.
- 동시 발음 상한(`MAX_COIN_VOICES = 12`)과 오디오 클록 선예약(`ORG_LOOK = 0.12s`)을 통해 다수의 동전이 연속 낙하할 때도 클리핑이나 프레임 저하 없이 깨끗한 금속 타격음과 오르골 4성부 반주를 유지합니다.

## 4. 저장 스키마 및 QA 검증 훅
- **`localStorage` (`marble_mint_dozer_v2`)**:
  - `muted`: 음소거 여부
  - `codex.parts`: 4대 부품별 누적 획득 횟수·최초/최근 획득일
  - `codex.completedDays`: 날짜별 완성 횟수 및 최소 사용 코인 기록
  - `daily[dateKey]`: 당일 시작 여부, 보유/사용/회수/유실 코인, 4슬롯 달성 배열, 테이블 위 잔여 동전·부품 좌표 스냅샷
- **자동화 검증 인터페이스 (`window.__marbleMint`)**:
  - `getState()`: `{ started, completed, dateKey, coins, coinsUsed, collectedCoins, lostSideCoins, collectedCount, slots, codexCount, fps, muted, activePartsOnTable, ... }` 반환
  - `start()`, `dropAt(normX)`, `stepMs(ms)`, `retrySameDay()`, `setMuted(muted)` 제공

## 5. 무의존성 Android SDK 오프라인 APK 빌더 (`android/`, RULES 20)
- **오프라인 ES 모듈 가상 호스트 로더 (`MainActivity.java`)**:
  - `<script type="module" src="./game.js">` 및 `./assets/three.module.min.js` 상대 ES 모듈 임포트가 `file://` 스킴의 CORS 제약에 걸리지 않도록, `WebViewClient.shouldInterceptRequest`에서 `https://marblemint.purpleship.local/...` 요청을 가로채 APK 내부 `assets/www/...` 스트림(`getAssets().open(...)`)으로 직접 응답합니다.
  - 확장자별 정확한 MIME 타입(`.html`→`text/html`, `.js`/`.mjs`→`text/javascript`, `.css`→`text/css`, `.json`→`application/json`, `.webp`→`image/webp`, `.png`→`image/png`, `.svg`→`image/svg+xml`, `.woff2`→`font/woff2`)과 `Access-Control-Allow-Origin: *`, `Cache-Control: no-store` 헤더를 부여하며, 외부 도메인 요청은 차단(`404`)해 완전 오프라인으로 동작합니다.
- **펀치홀 카메라 비간섭 호두나무 프레임 & WebAudio 수명주기 제어**:
  - `@android:style/Theme.Black.NoTitleBar`(`targetSdkVersion="34"`, 세로 고정)와 `Window` 상단 상태바·하단 내비게이션 바 호두나무 색상(`0xFF140D08`)을 조합해, Galaxy S23+ 등 펀치홀 디스플레이에서 상단 HUD(`보유 코인`·`도감`·`설정`)가 카메라 홀에 가려지지 않고 그 아래 안전 영역부터 즉시 렌더링됩니다.
  - `domStorageEnabled(true)`로 일일 조립 진행도와 도감(`localStorage`)을 영구 보존하고, `mediaPlaybackRequiresUserGesture(false)` 및 `VIBRATE` 권한으로 4성부 오르골 WebAudio와 코인 낙하 햅틱을 지원합니다.
  - `onPause()` / `onResume()` 시 `WebView` 타이머(`pauseTimers`/`resumeTimers`)와 `window.CoinAudioHook.ctx`(`suspend`/`resume`)를 함께 제어하여 홈 화면 이동이나 화면 잠금 즉시 오르골 사운드가 깔끔하게 정지·복귀합니다.
- **Gradle 없는 순수 Android SDK 재현 빌드 및 실기기 무음 설치 (`android/build-apk.ps1`)**:
  - 외부 네트워크 다운로드 없이 로컬 Temurin JDK 17(`%USERPROFILE%\scoop\apps\temurin17-jdk\current\bin\javac.exe` 또는 `JAVA_HOME`), Android SDK(`%LOCALAPPDATA%\Android\Sdk`의 `aapt2.exe`, `d8.bat`, `zipalign.exe`, `apksigner.bat`), 디버그 키스토어(`%APPDATA%\Godot\keystores\debug.keystore` 또는 `~/.android/debug.keystore`)를 자동 탐색합니다.
  - 웹 소스(`index.html`, `styles.css`, `game.js`, `assets/*`)를 POSIX 슬래시 경로(`assets/www/...`)로 패키징하고 4바이트 정렬(`zipalign -p 4`) 및 APK Signature Scheme v2/v3 서명을 거쳐 저장소 외부 빌드 폴더(`<workspace>/build/marble-mint-apk/marble-mint.apk`)에 산출물을 생성합니다.
  - 빌드 및 연결된 실기기 무음 설치·검증 명령:
    ```powershell
    powershell -NoProfile -ExecutionPolicy Bypass -File .\marble-mint-dozer\android\build-apk.ps1
    & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" -s R3CW10VZT3H install -r ..\..\build\marble-mint-apk\marble-mint.apk
    & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" -s R3CW10VZT3H shell pm path com.purpleship.marblemint
    ```

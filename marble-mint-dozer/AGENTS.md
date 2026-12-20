# MARBLE MINT: COIN DOZER — 문서 인덱스 (RULES 19)

본 프로젝트는 **Three.js 기반 입체 호두나무·황동 오르골 캐비닛 전통 코인도저** 웹 게임입니다. 코드 내 주석을 두지 않으며, 기획 의도와 구조는 아래 문서를 정본으로 삼습니다.

## 1. 프로젝트 문서 (`doc/`)
1. [doc/overview.md](doc/overview.md) — 기획서 및 핵심 지향점 (장르 단일화, 1초 첫 화면 목표, 30초 첫 부품 합류 경험)
2. [doc/features.md](doc/features.md) — 핵심 기능 및 일일 오르골 첫 소절 조립 루프 (조작, 회수·유실 규칙, 4대 부품, 도감·재도전)
3. [doc/implementation.md](doc/implementation.md) — Three.js 3D 캐비닛 렌더링, 2.5D 강체 디스크 물리, 절차적 WebAudio 4성부 합성, 저장소·QA 훅 및 무의존성 Android APK 빌더 명세

## 2. 소스 및 에셋 구성
- [index.html](index.html) — 모바일 세로형(9:16) 단일 진입 셸 및 HUD·모달 마크업 (외부 CDN 요청 0건)
- [styles.css](styles.css) — 320×568 ~ 375×812 대응 호두나무·황동 공방 UI 스타일시트
- [game.js](game.js) — Three.js 캐비닛 씬, 일일 시드 배치, 푸셔 물리, 로컬 저장소, `window.__marbleMint` 검증 API
- [assets/coin-audio.js](assets/coin-audio.js) — `CoinAudioHook` 무외부파일 WebAudio 금속 타격음 및 4성부 오르골 시퀀서
- [assets/dozer-sprites.js](assets/dozer-sprites.js) — Blender Cycles 프리렌더 코인·오르골 부품 스프라이트 팩
- [assets/three.module.min.js](assets/three.module.min.js) — 오프라인 번들링된 Three.js r170 ES 모듈

## 3. 안드로이드 오프라인 APK 패키징 (`android/`, RULES 20)
- [android/AndroidManifest.xml](android/AndroidManifest.xml) — `com.purpleship.marblemint` (`MARBLE MINT`), 세로 고정(`portrait`), 하드웨어 가속, `minSdkVersion="26"` / `targetSdkVersion="34"`, `@android:style/Theme.Black.NoTitleBar`
- [android/java/com/purpleship/marblemint/MainActivity.java](android/java/com/purpleship/marblemint/MainActivity.java) — `https://marblemint.purpleship.local/` 가상 호스트 기반 오프라인 ES 모듈 `AssetManager` 로더(`shouldInterceptRequest`), 상·하단 시스템 바 호두나무 배경(`#140D08`), 백그라운드 전환 시 WebAudio 일시정지·복원
- [android/res/values/strings.xml](android/res/values/strings.xml) — 앱 표시명(`MARBLE MINT`) 리소스
- [android/res/mipmap-xxxhdpi/ic_launcher.png](android/res/mipmap-xxxhdpi/ic_launcher.png) — 호두나무·황동 오르골 기어 & 에메랄드 보석 코인 런처 아이콘 (`192×192`)
- [android/build-apk.ps1](android/build-apk.ps1) — Gradle 다운로드 없이 로컬 JDK 17(`javac`, `jar`)과 Android SDK(`aapt2`, `d8`, `zipalign`, `apksigner`)만으로 수 초 내 서명된 `marble-mint.apk`를 재현 빌드하는 스크립트

# LLM 사용량 위젯 문서 인덱스

집 PC의 계정별 LLM 정액제 사용량과 소모 페이스를 작은 상시 데스크톱 창으로 보여 주는 Windows WPF 도구입니다.

## 문서 목록 (`doc/`)

- [기획서 및 지향점](doc/overview.md): 제작 목적, 대상 계정, 디자인·보안 원칙
- [핵심 기능 명세](doc/features.md): `페이스 | 사용량` 탭 전환, 남은량 막대 + 남은 시간 기준선 비교 및 소진 예상 계산, 강조 새로고침 버튼과 상태 전이
- [구현 및 검증 설명](doc/implementation.md): 파일 구성, 설치, 데이터 규격(`state/usage.json`·리더 출력), 리더별 규칙, 오류 코드와 문구 정제, 비밀값 처리, 오프스크린 스냅샷 CLI 스위치, 검증 자료

## 빠른 실행

- 처음 한 번: `accounts.example.json` → `accounts.json` 복사 후 Claude 설정 폴더 이름 수정
- 실행: `run-widget.vbs` (집 PC 바탕화면의 `LLM 사용량.lnk`가 이것을 가리킴)
- 창 본체: `widget.ps1`
- 사용량 수집기: `read-all.mjs` (`readers/codex.ps1`, `readers/agy.ps1` 호출)

## 작업 규칙

- 코드에는 주석을 달지 않습니다. 설명·근거는 `doc/`에 씁니다.
- `state/`, `accounts.json`, `*.lnk`는 PC마다 다른 로컬 파일이라 저장소에 넣지 않습니다.
- 집 PC 설치본(`%USERPROFILE%\agent-tools\llm-usage-widget\`)은 이 폴더를 원본으로 삼아 복사해 맞춥니다.

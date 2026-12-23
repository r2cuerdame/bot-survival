# PinballShooter

실사 3D 스팀펑크 금속 기계장치가 실제로 맞물려 움직이며 종스크롤 슈팅 전진과 보스전을 구현하는 아날로그 핀볼슈터.
**설계 컨펌 우선 원칙(규칙 19·20 및 특별 의뢰 원칙 a)**에 따라 현재는 **1스테이지 기획 설계도 단계**이며, 12/22 12:31 오너 지시로 컨펌 7개는 봇 추천 기본값으로 두고 플레이 데모(`demo/`)를 먼저 만든다(`1스테이지` 검증 통과 전 `2스테이지` 미착수).

## 문서 인덱스

- [상용 레퍼런스와 물리 검증 인계 (`doc/research.md`)](doc/research.md)
- [`C:\_Project\PinballShooter` 읽기 전용 조사 보고서 (`doc/legacy_readonly_audit.md`)](doc/legacy_readonly_audit.md)
- [1스테이지 통합 기획 설계도 (`doc/stage1_blueprint.md`)](doc/stage1_blueprint.md) — `claude2`(기하·흐름) · `claude`(소리·진동 §5.1) · `agy`(스팀펑크 시각 §5.2) · `codex`(물리 게이트 §7·§9 반영)
- [1스테이지 시각·아날로그 기믹·물리 검증 상세 명세 (`doc/stage1_visual_mechanical_spec.md`)](doc/stage1_visual_mechanical_spec.md) — 통로 여유폭 규격, 고정 원근 스팀펑크 재질, 공사장 철제 가벽 상태 기계, 1만 회 스트레스 테스트 명세
- [1스테이지 소리 시안 A·B·C (`doc/sound_draft.md`)](doc/sound_draft.md) — `claude` 청음 페이지 `sound-draft/index.html`, 렌더·검사 스크립트 `sound-draft/tools/`
- [플레이 데모 (`doc/demo.md`)](doc/demo.md) — `claude` 웹 캔버스 데모 `demo/index.html`, 물리 스윕 `node demo/test/physics.mjs`
- [변신판 (`doc/transform.md`)](doc/transform.md) — `claude` 판이 플레이 중에 성문 ↔ 협곡으로 변하는 회색 상자 후보 `demo/morph.html`

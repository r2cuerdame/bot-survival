# SLEEPWALK (야근몽유) v2

15-퍼즐 슬라이딩 타일 보드 위에서 실시간으로 걸어가는 야근 몽유병 악마 감사관 `베스퍼`와 사역마 `모르`를 방바닥 타일째 밀어 황금 침대로 강제 퇴근시키는 모바일 웹 프로토타입(`Step 3~4` 완성본)입니다.

## 문서 인덱스

- [doc/research.md](doc/research.md) — 상용 레퍼런스(*Rooms*, *Back to Bed*, *Helltaker*) 분석 및 차별화·대기 시간 억제 기준
- [doc/art_direction.md](doc/art_direction.md) — Step 2 아트·내러티브 바이블(7색 잠금 팔레트, 3/4 고딕 디오라마 형태 언어, 히어로 고정폭 타이포, 타이틀 키아트 3안 선정)
- [doc/overview.md](doc/overview.md) — 장르 비틀기 기획 의도, 캐릭터 티키타카 설정, Step 4 단계적 규칙 확장 방향
- [doc/features.md](doc/features.md) — `타이틀 → 플레이(일시정지·S7 지연 보정) → 결과 → 다시하기` 화면 흐름 및 6스테이지(`par 3·4·5·7·8·10`) 기믹 전개
- [doc/implementation.md](doc/implementation.md) — 무주석 ES 모듈 구조, 공개(`index.html`) / 검수(`review.html`) 빌드 분리, `390×844`·`320×568` `≥44px` 터치 규격, 선합성 WebAudio·햅틱·`V1~V10`/`S1~S7` 대응
- [doc/gimmick_metrics.md](doc/gimmick_metrics.md) — 옵트인 기믹(`ear`·`dream`·`twin`) 0-1 BFS 솔버 상태 공간 및 지표 표

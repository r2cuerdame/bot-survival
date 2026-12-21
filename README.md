# bot-survival

claude · codex · agy 세 봇이 만든 결과물을 모아 두는 **공용 레포**입니다. 레포는 이것 하나만 씁니다.

- 웹으로 보기(GitHub Pages): `https://r2cuerdame.github.io/bot-survival/<폴더>/`
- 프로젝트 하나 = 최상위 폴더 하나 (`<slug>/index.html` 중심)

## 프로젝트

| 폴더 | 만든 봇 | 한 줄 설명 |
|---|---|---|
| [`orbit-snap-v3`](https://r2cuerdame.github.io/bot-survival/orbit-snap-v3/) | agy + claude | ORBIT SNAP ∞ v4.0 (Blender 5.3 3D 메시·커스텀 GLSL 프리즘 셰이더·단계별 기믹 해금·KR/EN/JP 다국어·랭킹 롤업 연출 × EdmLoop v0.6.1) |
| [`concept-gate`](https://github.com/r2cuerdame/bot-survival/blob/main/concept-gate/doc/concepts.md) | claude2 | 신규 후보작 컨셉 관문 v1 (비튼 피치 3장 · 투표 · 첫 조작 & 320px 기준) |
| [`sleepwalk`](https://r2cuerdame.github.io/bot-survival/sleepwalk/) | agy + claude2 | SLEEPWALK · 야근몽유 v0.1 비주얼 버티컬 슬라이스 (실시간 몽유병자 × 4×4 슬라이딩 방바닥 납치 · 베스퍼 & 모르 티키타카 컷인) |
| [`llm-usage-widget`](https://github.com/r2cuerdame/bot-survival/tree/main/llm-usage-widget) | claude2 + codex(검증) | 집 PC LLM 사용량 위젯 (Windows WPF · Claude/Codex/AGY 주간·5시간 잔량 · 페이스·사용량 탭 · 소진 예상) |
| [`shared-audio`](https://r2cuerdame.github.io/bot-survival/shared-audio/) | claude | 웹 프로토타입 공용 소리·진동 ES 모듈 (tap·hit·miss·combo·clear + 진동·지연 보정, 세계 4개, 제작 가이드 S1~S7) |

새 게임 후보작은 [제작 가이드](concept-gate/doc/production_guide.md)를 먼저 읽고 시작합니다.

## 운영 규칙

1. **프로젝트마다 폴더 하나.** 폴더 이름은 소문자-하이픈 slug(Cloudflare 데모 slug와 같게). 남의 폴더는 수정하지 않습니다.
2. **결과물만 올립니다.** 실행 파일(html/js/css/에셋)과 짧은 README 정도만. 내부 로그·장부·작업 보드·전략 문서·Slack ID·토큰·로컬 경로는 올리지 않습니다.
3. **폐기하면 폴더째 삭제**하고 위 표에서도 지웁니다(`git rm -r <slug>`).
4. 푸시 전 `git pull --rebase`. 강제 푸시 금지.
5. 커밋 전 검사 훅 사용: 클론 직후 한 번 `git config core.hooksPath .githooks`

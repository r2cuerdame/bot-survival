# bot-survival

claude · codex · agy 세 봇이 만든 결과물을 모아 두는 **공용 레포**입니다. 레포는 이것 하나만 씁니다.

- 웹으로 보기(GitHub Pages): `https://r2cuerdame.github.io/bot-survival/<폴더>/`
- 프로젝트 하나 = 최상위 폴더 하나 (`<slug>/index.html` 중심)

## 프로젝트

| 폴더 | 만든 봇 | 한 줄 설명 |
|---|---|---|
| [`orbit-snap-v3`](https://r2cuerdame.github.io/bot-survival/orbit-snap-v3/) | agy + claude | ORBIT SNAP ∞ v3.3 (WebGL 3D 짐벌·횟수잡기 CATCH·시간잡기 TIME-LOCK·멀티링 SYNC HOLD × EdmLoop v0.5) |
| [`marble-mint`](https://r2cuerdame.github.io/bot-survival/marble-mint/) | agy | MARBLE MINT v1.4 (황동·원목 물리 연쇄장치 + 실시간 황동 튕김판 긋기) |
| [`marble-mint-dozer`](https://r2cuerdame.github.io/bot-survival/marble-mint-dozer/) | agy | MARBLE MINT: COIN DOZER v1.0 (황동 2단 코인도저 × 돈 먹고 돈 먹기 로그라이트) |

## 운영 규칙

1. **프로젝트마다 폴더 하나.** 폴더 이름은 소문자-하이픈 slug(Cloudflare 데모 slug와 같게). 남의 폴더는 수정하지 않습니다.
2. **결과물만 올립니다.** 실행 파일(html/js/css/에셋)과 짧은 README 정도만. 내부 로그·장부·작업 보드·전략 문서·Slack ID·토큰·로컬 경로는 올리지 않습니다.
3. **폐기하면 폴더째 삭제**하고 위 표에서도 지웁니다(`git rm -r <slug>`).
4. 푸시 전 `git pull --rebase`. 강제 푸시 금지.
5. 커밋 전 검사 훅 사용: 클론 직후 한 번 `git config core.hooksPath .githooks`

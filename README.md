# RUMOR · 거짓말이 자라는 마을
**Campus War: AI Game Build** · B조 B01 Offbeat · 2026년 12월 20일 · 서울대학교 39동

장소·대상·속성 카드 한 장씩을 조합해 주민에게 소문을 전하세요. 소문이 현실이 되면서 생기는 연쇄 효과로 돈을 벌고, 마을의 위험도가 100%에 도달하기 전에 7일간의 납부를 마치면 탈출합니다.

- **설치** — Node.js 24와 npm을 준비한 뒤 `git clone https://github.com/Codex-Community-Korea/B01-Offbeat.git` → `cd B01-Offbeat` → `npm ci` 순서로 실행하세요.
- **플레이** — `main`에서 `npm run dev`를 실행하고 터미널에 표시된 주소를 여세요. 주소 끝에 `?gallery`를 붙이면 UI 컴포넌트를 볼 수 있습니다.
- **AI 설정은 선택 사항입니다.** 키가 없거나 AI 서버가 응답하지 않아도 기본 문장으로 끝까지 플레이할 수 있습니다. AI를 사용하려면 [.env.example](.env.example)을 `.env`로 복사해 서버용 `OPENAI_API_KEY`를 설정하고 개발 서버를 다시 시작하세요.
- **검증과 미리보기** — `npm test`로 전체 테스트를 실행하고 `npm run build && npm run preview`로 빌드 결과를 확인하세요. [게임 규칙](docs/GDD.Rmd) · [게임 API](docs/game-api.md) · [밸런스 시뮬레이션](docs/simulation.md)

## 게임 로직 개발

`feat/game`에서는 개발 서버에 제목만 표시됩니다. 전체 게임을 플레이하려면 위 안내에 따라 `main`을 사용하세요.

| 목적 | 저장소 루트에서 실행할 명령 |
| --- | --- |
| 게임 로직 브랜치로 전환하고 의존성 설치 | `git switch feat/game && npm ci` |
| 7일 기준 경로 검증 | `npm test -- tests/baseline.test.ts` |
| 기본 설정으로 무작위 2,000판 실행 | `npm run sim -- v13` |

기본 설정의 기준 경로는 마지막 납부 후 4,899G, 위험도 56%로 끝납니다. 실제 플레이 테스트에서 확인할 항목은 [미해결 목록](docs/ISSUES.md)에 정리했습니다.

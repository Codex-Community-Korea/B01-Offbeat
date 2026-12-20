# Offbeat · RUMOR
**Campus War: AI Game Build** · B조 B01 Offbeat · 2026년 12월 20일 · 서울대학교 39동

- 저장소 복제 — `git clone https://github.com/Codex-Community-Korea/B01-Offbeat.git`
- 게임 로직 브랜치 설치 — `cd B01-Offbeat && git switch feat/game && npm ci`
- 환경변수 — AI 서버 사용 시 `.env.example`을 `.env`로 복사하고 서버에서만 키를 설정합니다.
- 개발 서버 — `npm run dev` 실행 후 터미널에 표시된 주소를 엽니다. 현재 이 브랜치의 화면은 제목만 표시합니다.
- 빌드 후 미리보기 — `npm run build && npm run preview`
- 통합 앱은 AI 서버가 꺼져 있어도 폴백 문장으로 끝까지 진행하도록 설계했습니다. 이 브랜치에서는 `npm test`로 게임 종료까지 검증합니다.
- 배포 URL

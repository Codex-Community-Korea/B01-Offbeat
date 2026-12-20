# RUMOR 3D • Phase 0–2

기준은 main과 origin/main의 8ca017b0deafc2fc1fa4e0ed3e0c8e601bdb7ff5이다. 앞서 분기한 9978594 이후 선택·정산·상점 통합과 납부 예상액 표시가 반영된 커밋이다. 기존 작업 폴더의 변경 파일은 복사하지 않았다.

## 실행

독립 worktree 루트에서 npm ci 후 npm run dev -- --host 127.0.0.1 --port 5193 --strictPort 로 실행한다. 기본 경로는 2D, /?mode=3d 는 3D다. 타이틀에서 게임 시작을 누른다. 게임 도중 지도 오른쪽 위의 모드 버튼은 새로고침 없이 같은 게임 상태를 유지한다. URL을 새로 열면 새 게임이다. 발견 기록은 기존 저장 정책을 공유한다.

App과 MapPanel은 기존 mapView 출력을 RenderMap에 전달한다. 선택 화면에서 카드를 누르거나 지도 하단의 활성 장소를 고를 수 있다. 정산·상점에서는 마을 지도를 연다. 일회성 효과는 해당 정산 지도에만 나타난다. 모델은 모두 코드로 생성했다. 외부 미술 에셋은 없다.

## 검증

- 변경 전 npm test 545개 통과, npm run build 성공
- 변경 후 npm test 558개 통과, npm run build 성공
- npm install --prefix node_modules/check-browser playwright-core@1.66.1 후 설치된 Chrome과 위 개발 서버에서 아래 스크립트를 실행한다. 테스트용 임시 프로필을 사용한다.
- node review/check.mjs 로 기본 지도와 전환, 선택 유지, 회전·확대 및 창 크기 변경을 확인한다.
- node review/play.mjs 는 브라우저의 게임 seed 입력만 1784로 고정한다. 7일간 실제 손패 선택과 주민 선택, 상점 통과, 보관 생략, 납부, 엔딩 및 재시작을 수행한다. 기준 경로의 결과는 4,899G 및 56%다. node --import tsx review/find.ts 로 재현 가능한 seed를 찾을 수 있다.
- node review/extras.mjs 로 seed 2의 저주받은 시장, 1784의 일반 소문, WebGL2 미지원 대체 지도를 확인한다.
- 파산·붕괴, 구매·보관 및 AI 오류는 자동 테스트로 검증했다. 외부 AI 실호출, Vercel 배포 및 기기별 FPS는 검증 범위에 포함하지 않았다.
- 초기 장면은 initial.png, 2일차는 golden.png, 4일차는 crystal.png, 6일차는 village.png와 time.png, 7일차는 full.png다. 다른 확인 화면은 같은 폴더에 보관한다.

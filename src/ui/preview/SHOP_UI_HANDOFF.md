# S03 · 상점 · 보관 · 정산 UI 연결

이 브랜치는 UI 컴포넌트와 화면 레이아웃을 제공한다. 실제 게임 연동을 포함한 검수본은 feat/shop-ui의 f86a7ebfd511052c065ba94bea0fc6217a4306ee이다.

최신 feat/app (9978594)에서 아래 변경을 연결한다.

- SelectScreen의 gold, fee, risk, collapseRisk, clue, preview, outcomes, bannedPlace, map에 현재 상태와 기존 엔진의 읽기 전용 결과를 전달한다. fee는 getFee, preview는 previewTurn, outcomes는 computeTurn의 result를 사용한다. 아이는 gold와 risk 결과를 각각 전달한다. 기존 SELECT_CARD, SELECT_RESIDENT, CONFIRM 이벤트를 그대로 연결한다. 위치와 활성 오브젝트는 기존 mapView와 VillageMap을 사용한다.
- ShopScreen의 map, targets, purchases, items와 구매·진행 콜백은 기존 앱 연결을 그대로 사용한다. 실제 가격과 구매 제한은 게임 엔진이 판정한다.
- KeepScreen에 getKeepView 결과를 전달한다. onKeep은 기존 최신 앱의 선택·재선택 해제 동작을 유지하고 onContinue는 GO_PAY를 연결한다.
- SettlementSheet는 기존 DiscoveryContext.Provider를 유지한다. 첫 발견 번호를 보존하고, 일반 소문의 경우 실제 result.cards.entity가 전달되어 해당 카드 그림이 나온다. collapsed와 최신 수익 지급 규칙을 보존한다.
- 최신 앱의 오늘의 단서 aria-live 및 게임 메뉴 제어를 보존한다. 기존 table.css와 화면별 CSS를 함께 사용한다.

App.tsx, 게임 모듈, package.json, package-lock.json은 이 UI 브랜치에 이식하지 않았다. App.tsx 연결의 이전 검수본은 feat/shop-ui 커밋에서 확인할 수 있다. 최신 feat/app에 통합할 때 해당 팀원의 변경을 보존한 상태로 화면 연결과 테스트를 함께 갱신한다.

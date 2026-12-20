# RUMOR 게임 API 초안

11:30부터 앱 셸은 `src/game`의 공개 함수를 가져다 쓴다. 타입과 기본 설정은 `src/shared`에서 가져온다. 13:00 실제 모듈 연결 시에도 호출 형태를 유지한다. 시그니처 변경이 필요하면 먼저 조여언에게 알린다.

## S6 사용법

`createGame`은 빈 손패의 `title` 상태를 만든다. 화면 작업에는 [sampleState](../tests/fixtures/sampleState.ts)를 사용한다. v13 기준 1일차 `select` 상태이며 숲·광산·황금·보석·증식·복제 카드가 있다.

```ts
import { reduce } from '../game';
import { defaultConfig } from '../shared';
import { sampleState } from '../../tests/fixtures/sampleState';

const { state, reason } = reduce(sampleState, { type: 'SELECT_CARD', id: 'forest' }, defaultConfig);
```

위 예시의 경로는 `src/app/` 기준이다. START는 title에서 select로 바로 전환하고 clueStatus를 loading으로 설정한다. 튜토리얼은 UI 오버레이로 처리한다. 첫날에는 황금 나무가 가능한 손패를 지급한다. 카드와 주민 선택은 reduce에 연결됐다. 같은 카드나 주민을 다시 누르면 선택이 해제된다. 손패 밖 카드와 사제 제한은 reason으로 안내한다. 황금을 고르면 이미 선택한 사제가 해제된다.

앱에서 `src/game/runId.ts`의 `makeRunId()`를 호출해 runId를 전달한다. `createRng(seed, day, 'hand' | 'child')`는 추첨 인덱스를 받는 함수다. 인덱스를 생략하면 첫 값을 반환한다. 같은 스트림에서 여러 번 추첨할 때는 인덱스를 명시한다.

CONFIRM은 정산 이력을 추가하고 resolving으로 전환한다. 위험도 상한 도달 시 계산 수익은 기록하되 잔액은 유지하고 먹이 판정과 증식을 생략한다. RESOLVE_DONE은 AI 응답과 무관하게 settlement로 전환한다. 붕괴 시 OPEN_SHOP, SKIP_SHOP, GO_KEEP, GO_PAY 중 첫 이벤트가 collapse 엔딩으로 전환한다. getFee는 해당 날짜의 납부액을 반환한다.

getHandView와 getResidentViews는 빈 배열, getClue는 null을 반환하는 스텁이다. 아래 phase는 실제 구현의 호출 조건이다.

## 인자와 반환값

- `state: GameState`, `config: BalanceConfig`, `seed: number`, `runId: string`, `day: number`, `discovered: GameState['discoveredRecipes']`.
- `ReduceResult = { state: GameState; reason?: string }`. 선택 거부나 자동 해제 사유를 표시할 때 사용한다.
- `createGame`은 지정된 인자 순서를 유지한다. 다른 함수에서 config는 필수 인자의 마지막이다. 재시작할 때 호출자가 새 runId와 seed를 넘긴다.
- 화면 조회 결과는 [기술 명세서](기술_개발_명세서_수정본.Rmd) §0-3의 props에서 콜백을 뺀 형태다. 상세 타입은 [공개 API](../src/game/index.ts)에 있다.

| 호출 | 반환 | 유효 phase / 조건 | 구현 일정 |
| --- | --- | --- | --- |
| `createGame(seed, config, runId, discovered = [])` | GameState | 생성 전 | S2 완료 |
| `startGame(state, config)` | GameState | title | S3 완료 |
| `dealHand(state, config)` | CardId[] | 첫날 시작 및 다음 날 지급 | S3 완료 |
| `selectCard(state, id: CardId)` | ReduceResult | select | S2 완료 |
| `selectResident(state, id: ResidentId)` | ReduceResult | select | S2 완료 |
| `getHandView(state)` | HandCardView[] | select | S2·S3 12:00 |
| `getResidentViews(state, config)` | ResidentView[] | select | S2·S3 12:00 |
| `restart(state, runId, seed, config = defaultConfig)` | GameState | 전체 | S6 완료 |
| `getClue(hand: CardId[], discovered)` | Clue 또는 null | 손패 지급 직후 | 이예주, §10 기준 12:30 |
| `previewTurn(state, config)` | TurnPreview 또는 null | select, 카드 세 장과 주민 선택 후 | S5 완료 |
| `confirmTurn(state, config)` | GameState | select, 카드와 주민 선택 후 | S4 완료 |
| `resolveDone(state, config?)` | GameState | resolving | S6 완료 |
| `attachTurnText(state, runId, day, text: TurnText)` | GameState | 모든 phase, 현재 실행의 응답만 | S6 완료 |
| `openShop(state, config)` | GameState | settlement | S6 완료 |
| `skipShop(state, config)` | GameState | settlement | S6 완료 |
| `getShopView(state, config)` | ShopItemView[] | shop | S6 완료 |
| `canBuy(state, id: UpgradeId, config, targetRumorId?: string)` | boolean | shop | S6 완료 |
| `buy(state, id: UpgradeId, config, targetRumorId?: string)` | GameState | shop, 망각은 대상 필수 | S6 완료 |
| `goKeep(state, config)` | GameState | shop | S6 완료 |
| `getKeepView(state, config)` | KeepView | keep | S6 완료 |
| `keepCard(state, id: CardId 또는 null, config)` | GameState | keep | S6 완료 |
| `goPay(state, config)` | GameState | keep | S6 완료 |
| `pay(state, config)` | GameState | payment | S6 완료 |
| `getFee(state, config)` | number | 현재 일자 HUD·정산·상점·납부 | S4 완료 |
| `reduce(state, event: GameEvent, config)` | ReduceResult | §5 이벤트별 phase | 13개 이벤트 연결 완료 |

## 손패 지급

명세서 §6-1의 `dealHand(state, rng)` 대신 `dealHand(state, config)`를 사용한다. 지급할 날짜의 상태를 전달하면 내부에서 `createRng(state.seed, state.day, 'hand')`를 생성한다. 반환 순서는 장소·대상·속성이다. 보관 카드와 금지 장소를 반영한 뒤 2일차부터 유용한 특수 조합이 있는 손패, 가능한 특수 조합이 있는 손패, 전체 손패 순으로 첫 비어 있지 않은 집합에서 균등 추첨한다. 보관 카드와 금지 장소가 같아 손패가 존재하지 않는 등 조건이 모순되면 RangeError가 발생한다.

## 정산 계산

`computeTurn(state, config, childOutcome)`은 난수 추첨과 상태 변경 없이 `{ result, changes }`를 반환한다. 아이는 `'gold'`와 `'risk'`를 각각 전달하고 다른 주민은 `null`을 전달한다. 선택이 유효하지 않거나 아이 결과가 없으면 null이다. `confirmTurn`은 아이를 선택한 경우에만 한 번 추첨하고 결과를 history에 추가한다.

## 미리보기

`previewTurn(state, config)`은 유효한 선택이 아니면 null을 반환한다. `newRumorEffect`는 새 소문 한 건의 위험 변화와 지속 기간을 나타낸다. `incomeText`는 UI 전용이며 AI 요청에 전달하지 않는다. `dayTotal`은 정산 총수익과 최종 위험도다. 아이는 추첨 없이 성공(a)과 실패(b)를 모두 반환한다.

수량 한도 초과, 생산 없는 시간의 나무, 황금 없는 포식자, 보석 없는 수정을 경고한다. 기존 지속 소문도 포함한다. 같은 결과에서는 붕괴가 납부보다 앞선다. 아이의 서로 다른 결과에서 파산과 붕괴가 예상되면 경고를 둘 다 표시한다.

## 연결 시 주의 사항

- [reduce](../src/game/reduce.ts)는 GameEvent 13종만 받는다. 조회 함수와 `attachTurnText`는 직접 호출한다. 호출 측에서 응답의 runId와 requestId를 검증한다.
- `Clue`는 `{ recipeId: SpecialRecipeId, place: CardId, entity: CardId, property: CardId }`이다. 이예주의 notebook.ts가 준비되면 null 스텁을 교체한다.
- `canBuy`는 boolean을 반환한다. 망각은 유효한 대상 ID를 넘겨야 한다. 상점 표시와 한도 사유는 `getShopView`에서 읽는다.
- 전날 보관 카드는 상점까지 유지한다. SKIP_SHOP 또는 GO_KEEP로 keep에 들어갈 때 비운다. 보관 여부를 정한 뒤 GO_PAY → PAY로 납부한다. 저주받은 시장 확정일에는 market을 보관할 수 없으며 다음 날 손패 지급 직후 금지를 해제한다.
- 마지막 날은 SKIP_SHOP으로 바로 payment에 진입한다. skipDay7Shop이 false이면 상점에 들어갈 수 있지만 모든 구매가 차단된다. GO_KEEP 역시 payment로 이동한다.
- 응답이 도착하면 요청 당시의 runId를 `attachTurnText`에 전달한다. 이전 실행의 응답은 무시한다. 설명이 비어 있는 재도전 이월 항목의 한계는 [확인 목록](ISSUES.md)을 참조한다.

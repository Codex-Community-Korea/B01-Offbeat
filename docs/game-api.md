# RUMOR 게임 공개 API

앱은 [src/game](../src/game/index.ts)에서 함수와 화면 조회 타입을, [src/shared](../src/shared/index.ts)에서 GameState, GameEvent, BalanceConfig와 defaultConfig(v13)를 가져온다. 한 실행에서는 같은 설정을 사용한다.

## 조여언 전달 목록 · S9a 대비

- **호출 수정 필요** — `attachTurnText(state, day, text)`에 요청 당시의 runId를 추가해 `attachTurnText(state, runId, day, text)`로 호출한다. 응답이 도착한 시점의 새 실행 ID를 넣으면 이전 응답을 걸러낼 수 없다.
- **기존 호출 호환** — `resolveDone(state, config?)`는 config 생략 가능. `restart(state, runId, seed, config = defaultConfig)`는 실험용 설정을 네 번째 인자로 받는다. RESTART 이벤트에는 runId와 seed만 보낸다.
- **호출 방식 추가** — `getKeepView(state)`는 기본 설정을 사용한다. 기존 `getKeepView(state, config)`도 유지한다. `getClue(state)`와 기존 `getClue(hand, discovered)`를 모두 지원한다. 실험 설정은 두 번째 인자로 전달한다.
- **계약 유지** — `canBuy`는 boolean이다. 사유는 `getShopView`에서 읽는다. `getHandView`와 `getResidentViews`는 같은 타입으로 실제 화면 데이터를 반환한다. reduce와 GameEvent는 변경이 없다.

## 조여언용 화면 연결

`src/app` 기준 예시다. [reduce](../src/game/reduce.ts)의 반환값 전체를 React 상태로 두고 매 이벤트마다 최신 reason을 함께 교체한다.

```ts
import { useEffect, useReducer } from 'react';
import { loadDiscovered, saveDiscovered } from '../game/persistence';
import { createGame, reduce, type ReduceResult } from '../game';
import { defaultConfig, type GameEvent } from '../shared';

export function useGame(runId: string, seed: number) {
  const [current, dispatch] = useReducer(
    (prev: ReduceResult, event: GameEvent) =>
      reduce(prev.state, event, defaultConfig),
    { runId, seed },
    init => ({ state: createGame(init.seed, defaultConfig, init.runId, loadDiscovered()) }),
  );
  const { discoveredRecipes } = current.state;
  useEffect(() => saveDiscovered(discoveredRecipes), [discoveredRecipes]);
  return { ...current, dispatch };
}
```

호출 예시는 `dispatch({ type: 'SELECT_CARD', id: 'forest' })`다. 앱에서 `src/app/runId.ts`의 `makeRunId(): string`과 새 seed를 준비한다. 재도전 버튼은 `dispatch({ type: 'RESTART', runId, seed })`를 보낸다.

| §5 이벤트와 추가 필드 | 시작 phase | 처리 결과 |
| --- | --- | --- |
| START | title | select로 이동하고 첫 손패 지급. tutorial은 UI 오버레이로 표시 |
| SELECT_CARD { id: CardId } | select | 유형별 교체, 재클릭 해제 |
| SELECT_RESIDENT { id: ResidentId } | select | 주민 선택 또는 해제 |
| CONFIRM | select | 유효한 세 장과 주민이 있으면 history에 기록하고 resolving |
| RESOLVE_DONE | resolving | AI 응답과 무관하게 settlement |
| OPEN_SHOP | settlement | shop. 기본 마지막 날은 상태 유지 |
| SKIP_SHOP | settlement | keep. 마지막 날은 payment |
| BUY { id: UpgradeId, targetRumorId?: string } | shop | 구매 후 shop 유지. 망각은 활성 소문 ID 필수 |
| GO_KEEP | shop | keep. 마지막 날은 payment |
| KEEP_CARD { id: CardId 또는 null } | keep | 보관 카드 지정 또는 해제 |
| GO_PAY | keep | payment |
| PAY | payment | 다음 날 select 또는 ending. 잔액 부족 시 bankruptcy, 마지막 납부 성공 시 success |
| RESTART { runId: string, seed: number } | 전체 | 발견 목록과 설명만 유지하고 title |

**붕괴일**에도 CONFIRM → resolving → RESOLVE_DONE → settlement 순으로 정산 화면을 보여 준다. 붕괴일에도 당일 수익을 한 번 지급한다(`goldAfterIncome = goldBefore + totalIncome`). 붕괴는 파산과 탈출보다 우선하며 먹이 판정·증식·상점·보관·납부를 생략한다. 엔딩의 최종 잔액, 누적 수익과 최고 연쇄 후보에 붕괴일을 포함한다. 정산의 ‘다음’ 버튼이 OPEN_SHOP 또는 SKIP_SHOP을 보내면 즉시 ending으로 이동하고 ending 값은 collapse다. 이때 GO_KEEP와 GO_PAY도 동일하게 종료한다. 마지막 날 생략 규칙보다 붕괴가 우선이다.

**거부 처리**는 유효하지 않은 phase에서 기존 state 참조를 유지하며 reason을 생략한다. 선택 함수와 reduce는 손패 밖 카드, 금지 장소, 사제 제한에 reason을 반환한다. 사제를 고른 뒤 황금을 선택하면 카드 선택은 반영하고 사제를 해제하며 사유도 반환한다. 따라서 reason이 있어도 반환된 state를 사용한다. BUY 등 나머지 이벤트는 사유를 반환하지 않는다.

## 인자와 반환값

- `state: GameState`, `config: BalanceConfig`, `seed: number`, `runId: string`, `day: number`, `discovered: GameState['discoveredRecipes']`.
- `ReduceResult = { state: GameState; reason?: string }`. 선택 거부나 자동 해제 사유를 표시할 때 사용한다.
- `createGame`은 지정된 인자 순서를 유지한다. 다른 함수에서 config는 필수 인자의 마지막이다. 재시작할 때 호출자가 새 runId와 seed를 넘긴다.
- 화면 조회 결과는 [기술 명세서](기술_개발_명세서_수정본.Rmd) §0-3의 props에서 콜백을 뺀 형태다. 상세 타입은 [공개 API](../src/game/index.ts)에 있다.

| 호출 | 반환 | 유효 phase / 조건 |
| --- | --- | --- |
| `createGame(seed, config, runId, discovered = [])` | GameState | 생성 전 |
| `startGame(state, config)` | GameState | title |
| `dealHand(state, config)` | CardId[] | 첫날 시작 및 다음 날 지급 |
| `selectCard(state, id: CardId)` | ReduceResult | select |
| `selectResident(state, id: ResidentId)` | ReduceResult | select |
| `getHandView(state)` | HandCardView[] | 전체 |
| `getResidentViews(state, config)` | ResidentView[] | 전체 |
| `restart(state, runId, seed, config = defaultConfig)` | GameState | 전체 |
| `getClue(state, config?)` 또는 `getClue(hand: CardId[], discovered)` | Clue 또는 null | 상태 호출은 select에서만 |
| `previewTurn(state, config)` | TurnPreview 또는 null | select, 카드 세 장과 주민 선택 후 |
| `confirmTurn(state, config)` | GameState | select, 카드와 주민 선택 후 |
| `resolveDone(state, config?)` | GameState | resolving |
| `attachTurnText(state, runId, day, text: TurnText)` | GameState | 모든 phase, 현재 실행의 응답만 |
| `openShop(state, config)` | GameState | settlement |
| `skipShop(state, config)` | GameState | settlement |
| `getShopView(state, config)` | ShopItemView[] | shop |
| `canBuy(state, id: UpgradeId, config, targetRumorId?: string)` | boolean | shop |
| `buy(state, id: UpgradeId, config, targetRumorId?: string)` | GameState | shop, 망각은 대상 필수 |
| `goKeep(state, config)` | GameState | shop |
| `getKeepView(state, config = defaultConfig)` | KeepView | keep |
| `keepCard(state, id: CardId 또는 null, config)` | GameState | keep |
| `goPay(state, config)` | GameState | keep |
| `pay(state, config)` | GameState | payment |
| `getFee(state, config)` | number | 현재 일자 HUD·정산·상점·납부 |
| `reduce(state, event: GameEvent, config)` | ReduceResult | §5 이벤트별 phase |
| `createRng(seed, day, purpose: RngPurpose)` | (index?: number) => number | phase 무관 |
| `buildEndingSummary(state, startDiscovered: RecipeId[])` | EndingSummary 또는 null | ending 값이 null이면 null |
| `computeTurn(state, config, childOutcome)` | ComputedTurn 또는 null | select, 유효한 선택 |

## 조여언용 수첩 저장 연결
- `../game/persistence`에서 `loadDiscovered`와 `saveDiscovered`를 가져온다.
- 앱 시작 시 `createGame(seed, config, runId, loadDiscovered())`로 초기화한다.
- 위 예제처럼 발견 목록 전체를 의존성으로 두어 설명만 바뀌어도 저장한다.

## 엔딩 요약

앱은 각 판을 시작할 때 `const startDiscovered = state.discoveredRecipes.map(entry => entry.id)`를 저장한다. 재도전할 때도 새로 저장한다. 종료 후 `buildEndingSummary(state, startDiscovered)`를 호출하면 AI 요청 없이 이번 판에 추가된 발견과 최종 마을 상태를 포함한 요약을 받는다.

finalGold는 실제 잔액이고 totalIncome은 납부·구매 차감 전 지급 수익의 합이다. 붕괴일도 daysPlayed, rumors, totalIncome, bestChain 집계에 포함한다. bestChain은 양수인 productionIncome이 가장 높은 최초 날짜의 조합이며 해당 날짜가 없으면 null이다.

## 화면 조회 결과

| 타입 | 필드 | 화면에 적용하는 방법 |
| --- | --- | --- |
| HandCardView | id: CardId, state | 손패 순서 유지. select 밖은 locked, 선택한 카드는 selected, 보관 카드는 kept, 나머지는 default. 앞 조건부터 적용한다. |
| ResidentView | id: ResidentId, state, effectText: string, reason?: string | select 밖은 disabled. select 안에서는 selectResident의 거부 사유가 있으면 disabled와 같은 reason을 표시하고 나머지는 selected 또는 default다. 효과 문구는 전달한 config를 사용한다. |
| ShopItemView | id: UpgradeId, state, reason?: string | available은 구매 가능, owned는 이미 보유, sold는 한도·대상 부재·구매 불가 시점, insufficient는 구매 후 납부액 부족이다. shop 밖에서는 sold다. |
| KeepView | cards: CardId[], keptId: CardId 또는 null | cards는 오늘 쓰지 않은 보관 가능 카드다. keep 밖이나 마지막 날은 빈 배열이다. keptId는 현재 storedCard다. |

상점의 세 함수는 같은 상품 판정을 사용한다. 망각은 활성 소문이 없으면 sold다. available이면 대상 선택 창을 열 수 있다. `canBuy(state, 'oblivion', config, targetRumorId)`는 대상이 없거나 이미 사라졌으면 false다. `buy`는 실행 시 canBuy로 최종 검증하고 실패하면 원래 상태를 반환한다. HUD 납부액은 모든 phase에서 `getFee(state, config)`로 읽는다.

## 손패 지급

`RngPurpose`는 `'hand' | 'child'`다. 같은 날짜와 용도에서 같은 인덱스는 같은 값을 반환한다. 인덱스를 생략하면 첫 값이다.

명세서 §6-1의 `dealHand(state, rng)` 대신 `dealHand(state, config)`를 사용한다. 지급할 날짜의 상태를 전달하면 내부에서 `createRng(state.seed, state.day, 'hand')`를 생성한다. 반환 순서는 장소·대상·속성이다. 보관 카드와 금지 장소를 반영한 뒤 2일차부터 유용한 특수 조합이 있는 손패, 가능한 특수 조합이 있는 손패, 전체 손패 순으로 첫 비어 있지 않은 집합에서 균등 추첨한다. 보관 카드와 금지 장소가 같아 손패가 존재하지 않는 등 조건이 모순되면 RangeError가 발생한다.

## 정산 계산

`ComputedTurn`의 result는 TurnResult이고 changes는 GameState의 activeRumors, gold, risk, discoveredRecipes, echoPending, bannedPlaceToday, lastResidentId, phase, ending 필드다.

`computeTurn(state, config, childOutcome)`은 난수 추첨과 상태 변경 없이 `{ result, changes }`를 반환한다. 아이는 `'gold'`와 `'risk'`를 각각 전달하고 다른 주민은 `null`을 전달한다. 선택이 유효하지 않거나 아이 결과가 없으면 null이다. `confirmTurn`은 아이를 선택한 경우에만 한 번 추첨하고 결과를 history에 추가한다.

## 미리보기

`previewTurn(state, config)`은 유효한 선택이 아니면 null을 반환한다. `newRumorEffect`는 새 소문 한 건의 위험 변화와 지속 기간을 나타낸다. `incomeText`는 UI 전용이며 AI 요청에 전달하지 않는다. `dayTotal`은 정산 총수익과 최종 위험도다. 아이는 추첨 없이 성공(a)과 실패(b)를 모두 반환한다.

D17은 나무 수 T ≥ 괴물 수 M일 때만 무리 전체의 공급을 인정한다. 실험 설정의 황금 생산·소비량과 구분한다. 재제작 시 fedStreak를 유지하고 기존 당일 판정을 적용한다. 최대 2마리에서는 카운터를 갱신하지 않는다. 시간의 나무는 지속 생산 수익이 0G이면 위험만 +8%p 증가한다고 경고하고 확정을 허용한다.

수량 한도 초과, 지속 생산 수익이 없는 시간의 나무, 황금 없는 포식자, 보석 없는 수정을 경고한다. 기존 지속 소문도 포함한다. 같은 결과에서는 붕괴가 납부보다 앞선다. 아이의 서로 다른 결과에서 파산과 붕괴가 예상되면 경고를 둘 다 표시한다.

## 연결 시 주의 사항

- [reduce](../src/game/reduce.ts)는 GameEvent 13종만 받는다. 조회 함수는 직접 호출한다. `attachTurnText`는 앱의 별도 액션에서 호출해 반환 상태를 저장한다. turnTexts[day]에 응답을 저장하고 그날 생성한 활성 소문의 빈 설명을 eventDescription으로 채운다. 수첩은 아래의 최초 발견 규칙을 따른다. 호출 측에서 응답의 runId와 requestId를 검증한다.
- `Clue`는 `{ recipeId: SpecialRecipeId, place: CardId, entity: CardId, property: CardId }`이다. 앱은 getClue(state, config)를 사용한다. 기존 손패 전용 호출은 마을 정보가 없어 수량 한도와 금지 장소를 판정할 수 없다.
- `canBuy`는 boolean을 반환한다. 망각은 유효한 대상 ID를 넘겨야 한다. 상점 표시와 한도 사유는 `getShopView`에서 읽는다.
- 전날 보관 카드는 상점까지 유지한다. SKIP_SHOP 또는 GO_KEEP로 keep에 들어갈 때 비운다. 보관 여부를 정한 뒤 GO_PAY → PAY로 납부한다. 저주받은 시장 확정일에는 market을 보관할 수 없으며 다음 날 손패 지급 직후 금지를 해제한다.
- 마지막 날은 SKIP_SHOP으로 바로 payment에 진입한다. skipDay7Shop이 false이면 상점에 들어갈 수 있지만 모든 구매가 차단된다. GO_KEEP 역시 payment로 이동한다.
- 응답이 도착하면 요청 당시의 runId를 `attachTurnText`에 전달한다. 이전 실행의 응답은 무시한다. 확정되지 않은 날짜 또는 전달된 requestId가 맞지 않으면 상태를 유지한다.

- 기존 수첩 API와 v1 저장소 호환은 유지한다. 앱은 v2 저장소를 사용하며 pendingDescription은 저장하지 않는다. 응답 출처는 해당 턴의 firstDiscovery로 확인한다.
- `useRumorText(state, onResolved)`가 돌려준 문구는 화면에 표시하며 최종 응답은 `onResolved(runId, day, text)`에서 해당 턴에 연결한다.

### 담당자 합의에 따른 연동 기준

- 조여언은 src/app/runId.ts에서 makeRunId를 호출하고 게임에는 runId와 seed를 전달한다. 앱 초기화 시 loadDiscovered로 복원하고 발견 목록 또는 설명이 바뀔 때 saveDiscovered로 저장한다.
- 저장 키 rumor.discovered.v2와 배열 형식은 유지한다. 최초 발견을 확정한 날만 TurnResult.firstDiscovery가 true다. CONFIRM 시 정산 후 위험도를 반영한 폴백 설명을 즉시 수첩에 기록한다. 같은 실행의 최초 발견 턴에서 온 유효한 AI 응답만 해당 폴백을 한 번 교체한다. 이월 항목, 출처 미상 기록과 확정된 설명은 그대로 둔다.
- 각 판 시작 시 발견 ID 목록을 따로 보관한다. 엔딩 화면은 buildEndingSummary(state, startDiscovered)로 계산하며 재도전 시 시작 목록을 다시 잡는다.
- 김수민의 getClue(state, config)에서만 단서를 선택한다. 현재 손패, 금지 장소, 수량 한도를 반영해 미발견 우선, 동률은 §3 순서로 고른다. 이예주의 훅은 후보가 있을 때만 같은 실행·일차에 최대 한 번 요청한다. 시간 초과나 대상 이름 노출 시 장소 문구를 유지하며 확정·재시작 이후 단서 응답을 버린다.

## §8 소문 요청

`src/shared`의 `buildRumorTextRequest(state, result)`와 기존 `src/game`의 `buildRumorTextRequest(runId, result, activeRumors)`는 같은 구현을 사용한다. 기존 게임 호출은 잘못된 카드에 null을 반환한다. 공통 호출에는 CONFIRM 직후의 상태와 그 TurnResult를 전달한다.

```json
{
  "runId": "r_8f2",
  "day": 3,
  "requestId": "r_8f2-d3",
  "cards": { "place": "mine", "entity": "gem", "property": "duplicate" },
  "recipeId": "infinite_crystal",
  "residentId": "merchant",
  "risk": 42,
  "todayResult": { "income": "high", "riskChange": "up" },
  "activeRecipeIds": ["golden_tree", "gold_eater", "infinite_crystal"],
  "effectSummary": "괴물이 황금을 먹고 만든 보석을 팔았다. 주민의 도움으로 수익이 늘었다. 마을의 불안이 커졌다."
}
```

●  소문 요청은 공통 buildRumorTextRequest(state, result)로 생성한다. runId는 영문 대소문자·숫자·밑줄·하이픈으로 구성된 1~80자이며 requestId는 `{runId}-d{day}`다. day는 1~7, risk는 정산 후 riskAfter인 0~100 정수다. 카드 유형·조합·주민 ID를 확인하고 activeRecipeIds에는 정산 직후의 지속 소문 ID만 중복 없이 담는다. effectSummary는 실제 정산에 근거한 비어 있지 않은 문장이다. UTF-8 요청 본문은 최대 2,048바이트다.

●  todayResult는 필수다. income은 low·normal·high, riskChange는 down·same·up 중 하나다. 수익이 없거나 납부액 미만이면 low, 납부액의 두 배 이상이면 high, 그 외에는 normal이다. 위험 변화는 riskBefore와 riskAfter를 비교한다. 이 분류는 문장 생성에만 쓴다.

●  요청 당시 runId와 day로 requestId를 대조한다. 소문은 AI와 무관하게 1초 안에 정산 화면으로 전환한다. 늦은 유효 응답은 해당 실행의 확정된 원래 일차에만 기록하며 화면 단계·수익·위험·이력은 바꾸지 않는다. 재시작 전 응답은 무시한다. 단서는 현재 실행·날짜의 select에서만 표시한다.

## v13 샘플 JSON

[첫날 고정 손패](../tests/fixtures/sampleState.ts)에서 숲·황금·증식과 상인을 선택한 GameState다.

```json
{
  "runId": "sample-day-one",
  "seed": 1,
  "phase": "select",
  "day": 1,
  "gold": 100,
  "risk": 0,
  "hand": [
    "forest",
    "mine",
    "gold",
    "gem",
    "multiply",
    "duplicate"
  ],
  "selection": {
    "place": "forest",
    "entity": "gold",
    "property": "multiply"
  },
  "residentId": "merchant",
  "lastResidentId": null,
  "activeRumors": [],
  "ownedGoldenTongue": false,
  "storedCard": null,
  "bannedPlaceToday": null,
  "echoPending": false,
  "echoBought": 0,
  "shopPurchases": [],
  "discoveredRecipes": [],
  "clueStatus": "loading",
  "history": [],
  "turnTexts": {},
  "ending": null
}
```

위 상태에 CONFIRM을 보낸 직후의 history 마지막 항목(TurnResult)이다. 납부 전 잔액은 300G다.

```json
{
  "recipeId": "golden_tree",
  "firstDiscovery": true,
  "genericReason": null,
  "effectSlotId": null,
  "newRumorId": "sample-day-one:1:golden_tree",
  "producedGoldResource": 1,
  "consumedGoldResource": 0,
  "producedGems": 0,
  "gemMultiplier": 1,
  "productionMultiplier": 1,
  "productionIncome": 150,
  "incomeBreakdown": [
    {
      "source": "황금 판매",
      "amount": 150
    },
    {
      "source": "상인 보너스",
      "amount": 50
    }
  ],
  "comboEvents": [],
  "cards": {
    "place": "forest",
    "entity": "gold",
    "property": "multiply"
  },
  "day": 1,
  "residentId": "merchant",
  "residentOutcome": "merchant",
  "instantIncome": 0,
  "residentBonus": 50,
  "totalIncome": 200,
  "riskBefore": 0,
  "riskDelta": 10,
  "riskAfter": 10,
  "riskBreakdown": [
    {
      "source": "황금 나무 ×1",
      "delta": 5
    },
    {
      "source": "상인",
      "delta": 5
    }
  ],
  "goldBefore": 100,
  "goldAfterIncome": 300,
  "fee": 50,
  "growthEvents": []
}
```

## AI API 배포

- OpenAI 호출이 실패하거나 출력 검증에 실패하면 서버 로그에서 `AI text fallback`을 검색한다. 경로, 요청 ID, 원인 분류와 해당하는 HTTP 상태를 확인할 수 있다.
- 한 서버 실행 인스턴스에서 두 경로를 합쳐 최근 1분간 최대 60회의 OpenAI 호출을 시작한다. 초과 요청에는 `429`와 `Retry-After`를 반환하며 브라우저는 로컬 문장을 사용한다.
- 공개 배포에서는 Vercel Firewall의 경로별 요청 제한도 적용한다. 적용 경로는 `/api/rumor-text`와 `/api/clue-text`다. 두 경로에 같은 규칙을 적용할 수 있다. [Vercel WAF 요청 제한](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

### 엔딩 연대기

`POST /api/chronicle-text`는 `{runId, requestId, facts}`를 받는다. 요청 ID는 `{runId}-chronicle`이며 UTF-8 본문은 최대 16KiB다. 엔딩 화면에는 기존 편지를 바로 표시한다. 마지막 턴 대사가 아직 저장되지 않았다면 최대 1.5초 기다리고, 이후에는 해당 턴의 기본 대사로 스냅샷을 고정한다. 이후 도착한 대사는 기존 소문 저장 경로로 저장되며 이미 보낸 연대기 요청은 바꾸지 않는다.

서버가 날짜별 확정 기록에서 `D3-E02` 형식의 사건 ID와 승인된 문장을 만든다. 모델은 제공된 제목과 시간순 사건 ID 그룹을 선택한다. 서버와 브라우저는 존재·순서·중복 여부와 필수 사건 포함 여부를 검증한 뒤 승인된 문장으로 본문을 조립한다. 생성 성공 시 `{runId, requestId, source: 'ai', plan, title, paragraphs}`를 반환하고, 검증 실패나 키 미설정 시 `{runId, requestId, source: 'fallback'}`을 반환한다. 내용이 부족한 짧은 판에서는 확인된 문장만으로 본문을 구성한다.

OpenAI 호출 제한은 8초, 브라우저 요청 제한은 9초다. 배포 후 `AI chronicle outcome` 서버 로그의 `attempted: true`인 항목에서 `durationMs` 평균·P50·P90과 `reason: timeout` 비율을 집계한다. 전체 유효 요청의 폴백 비율은 `source: fallback` 비중이며, 키 미설정과 요청 제한은 `reason`으로 구분한다. 플랫폼에서 종료된 요청과 브라우저의 네트워크 오류는 서버 집계에 잡히지 않을 수 있으므로 Vercel의 요청 로그와 브라우저 결과도 확인한다. 공개 배포 요청 제한 대상에 `/api/chronicle-text`를 포함한다.

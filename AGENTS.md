# RUMOR 개발 지침

## 문서 우선순위

- 게임 규칙은 [GDD](docs/GDD.Rmd) V1.2 본문에 12/19 V1.3 변경 이력을 반영한다. 변경된 항목은 V1.3을 따른다.
- 타입과 인터페이스는 [기술 개발 명세서 v1.4](docs/기술_개발_명세서_수정본.Rmd), 수치 근거는 [밸런스 검증 V1.2](docs/밸런스_검증_수정본.Rmd)를 따른다.
- 일정·배포·제출은 [기획서](docs/기획서.Rmd)를 우선한다. 10:30 제작 시작, 15:30 핵심 기능 통합, 17:00 개발 마감, 17:00~18:00 시연·발표·제출 준비. Vercel 웹 배포와 로컬 실행본을 함께 준비한다.

## 코딩 규칙

- 게임 계산은 src/game의 순수 함수로 구현한다. 입력 상태를 변경하지 않고 같은 상태와 seed에서 같은 결과를 낸다. UI와 서버는 게임 계산을 하지 않는다.
- 밸런스 숫자는 src/shared/*.ts 설정에만 둔다. 다른 파일에 직접 쓰지 않는다.
- 코드, 에셋, AI 요청, 로그에서 ID를 통일한다. PNG 이름은 `{종류}-{ID}.png`로 정한다.

## 0. 팀원별 역할 분담

### 0-1. 담당 영역

| 담당 | 주 업무 | 당일 산출물 (17:00 기준) |
| --- | --- | --- |
| 이예주 — AI | OpenAI API 연동 서버, 소문 문장·주민 대사·단서 수수께끼 프롬프트, 검증·타임아웃·폴백, UI와 AI 연결 훅. 소문·단서 문장과 폴백 처리. 기본 컴포넌트 5종(Button · Panel · Modal · Hud · RiskBar)과 ?gallery 화면 | server/ (POST /api/rumor-text, POST /api/clue-text), 폴백 문장 표, useRumorText · useClueText 훅, 기본 컴포넌트 5종 · ?gallery, AI 검증 · 수첩 · 단서 테스트 |
| 김수민 — 게임 로직 | shared 타입·설정, 단서 선택, game 순수 모듈(추첨 · 미리보기 · 정산 · 상점 · 납부 · 승패 · 엔딩 요약), 발견 기록 저장, 정산 · 상점 · 추첨 자동 테스트 | src/shared/, src/game/, 기준 경로 테스트 통과, AGENTS.md |
| 한주원 — 디자인 · 프론트(시각) | 아트 디렉션, 이미지 에셋, 디자인 토큰, 에셋이 필요한 컴포넌트 7종(Card · ResidentCard · MapObject · ShopItem · SettlementSheet · KeepPanel · RumorNotebook, 입력은 props, 상태 없음), 지도 슬롯 좌표, 시각 효과, 디자인 검수 | src/ui/components/ (에셋 의존 7종), tokens.css, public/assets/, src/assets/manifest.ts, src/data/mapSlots.ts |
| 조여언 — 프론트(기능) | 앱 셸, phase별 화면 전환, 상태 저장소와 이벤트 연결, 카드·주민 선택, 확정·상점·납부 흐름, 지도에 오브젝트 그리기(데이터 → 컴포넌트), 최종 통합 | src/app/, src/ui/screens/, 상태 저장소, 통합 빌드 |
| 공동 | 플레이 테스트, 밸런스, 버그 수정, 지원, 발표·제출 | — |

기획서의 "백엔드" 담당(김수민)은 게임 로직 모듈(src/game)입니다. server/는 AI 전용이며 이예주가 맡습니다. AGENTS.md는 킥오프에서 김수민이 이 문서의 ID · 타입 · 폴더 구조 · API 규격을 옮겨 적어, 4명의 Codex 작업 기준을 통일합니다(기획서 §06).

### 0-2. 한주원 ↔ 조여언 경계 (충돌 방지 규칙)

●  한주원은 "어떻게 보이는가"를 맡습니다.

○  컴포넌트는 props만 받고, 게임 상태를 직접 import하지 않습니다.

○  정해진 시간의 CSS 트랜지션 정도만 넣습니다.

●  조여언은 "언제, 무엇을 보여주는가"를 맡습니다.

○  상태 → props 변환, 이벤트 호출, 잠금, 화면 전환입니다.

●  지도 오브젝트 위치는 데이터로 넘깁니다.

○  좌표는 그림에 따라 정해지므로 mapSlots.ts는 한주원이 만듭니다.

○  조여언은 activeRumors\[\].slotId → mapSlots\[slotId\]로 위치를 찾아 \<MapObject\>를 그립니다. 일회성·일반 소문은 TurnResult.effectSlotId로 위치를 찾아 state='effect'로 그립니다.

●  파일 소유권 규칙: 같은 파일을 두 사람이 동시에 고치지 않습니다. 다른 사람 파일을 고쳐야 하면 메신저로 알리고 PR로 올립니다. 이예주의 기본 컴포넌트 5종도 같은 규칙(props만 받고 상태 없음)을 따르며 한주원의 tokens.css를 씁니다.

## 2. 모듈 및 담당 경계

| 모듈 | 경로 | 소유 | 내용 |
| --- | --- | --- | --- |
| shared | src/shared/ | 김수민 | ID 유니온 타입, recipes.ts·cards.ts·residents.ts·upgrades.ts·fees.ts 설정, GameState·TurnResult 타입, AI 요청·응답 타입 upgrades.ts 예: echo: { price: 200, maxPerRun: 2, maxPerDay: 1 } |
| game | src/game/ | 김수민 | createGame, dealHand, previewTurn, confirmTurn, buy, pay, restart — 모두 순수 함수 |
| ui/components | src/ui/components/ | 한주원 · 이예주 | §0-3 컴포넌트. 이예주: Button · Panel · Modal · Hud · RiskBar, 한주원: 나머지 7종 |
| ui/screens · app | src/ui/screens/, src/app/ | 조여언 | 화면, 상태 저장소(useReducer 권장), 이벤트 연결, 잠금 |
| assets | public/assets/, src/assets/manifest.ts, src/data/mapSlots.ts | 한주원 | 이미지 파일, 키 → 경로 매핑, 이미지가 없을 때 대체 표시 |
| server | server/ | 이예주 | AI 라우트, 검증, 타임아웃, 폴백 |
| ai hook | src/ai/useRumorText.ts, src/ai/useClueText.ts | 이예주 | 요청, requestId 비교, 로딩·폴백 상태 |
| 단서 선택 | src/game/index.ts | 김수민 | getClue가 조합을 선택한다. AI 훅은 문장 생성만 담당한다. |
| ending | src/game/endingSummary.ts | 김수민 | 담당 변경 합의에 따라 buildEndingSummary로 고정 템플릿 요약을 생성한다. |
| persistence | src/game/persistence.ts | 김수민 | 발견 기록 저장·복원과 저장소 실패 시 세션 메모리 처리를 담당한다. |

밸런스 수치는 src/shared/\*.ts 설정 파일에만 둡니다. 다른 파일에 숫자를 직접 쓰지 않습니다. 조정 후보와 기준 경로 고정 방식은 §6-6을 따릅니다.

## 3. 공통 식별자

| 종류 | 값 |
| --- | --- |
| CardCategory | place · entity · property |
| CardId — place | forest 숲 · mine 광산 · well 우물 · market 시장 · tower 탑 |
| CardId — entity | gold 황금 · monster 괴물 · gem 보석 · water 물 · ancient_tree 고목 |
| CardId — property | multiply 증식 · greed 탐욕 · duplicate 복제 · heal 치유 · curse 저주 |
| RecipeId | golden_tree = forest/gold/multiply · gold_eater = forest/monster/greed · infinite_crystal = mine/gem/duplicate · sacred_well = well/water/heal · cursed_market = market/gold/curse · tree_of_time = tower/ancient_tree/curse · generic = 나머지와 한도 초과 |
| ResidentId | merchant 상인 · priest 사제 · child 아이 |
| UpgradeId | golden_tongue 황금 혀 · echo 메아리 · oblivion 망각 |
| EndingId | success · collapse · bankruptcy |
| SlotId | forest_1 forest_2 forest_3 · mine_1 mine_2 · well_1 · market_1 · tower_1 — GDD V1.2의 F1\~F3, M1\~M2, W1, S1, T1과 일대일 대응 (§6-3 참고) |

ID 사용 규칙

●  ID는 코드, 에셋 파일명, AI 요청, 로그에서 같은 문자열을 씁니다. 표시용 한글 이름은 cards.ts 같은 설정에만 둡니다.

●  에셋 파일명은 {종류}-{ID}.png 형식입니다. ID 안의 _는 그대로 둡니다.

○  예: card-forest.png, obj-golden_tree.png, resident-merchant.png

## 4. 게임 상태 및 데이터 계약

```ts
type Phase = 'title' | 'tutorial' | 'select' | 'resolving' | 'settlement' | 'shop' | 'keep' | 'payment' | 'ending';

 interface GameState {
   clueStatus: 'loading' | 'ai' | 'fallback'; // 날짜별 1회만 요청. 새 날엔 loading으로 초기화
   runId: string;          // 재도전마다 새로 발급
   seed: number;           // RNG seed (테스트 시 고정)
   day: number;            // 1~7
   phase: Phase;
   gold: number;           // 정수 G
   risk: number;           // 0~100 정수
   hand: CardId[];         // 6장 (유형별 2장)
   selection: { place: CardId | null; entity: CardId | null; property: CardId | null };
   residentId: ResidentId | null;
   activeRumors: ActiveRumor[];
   lastResidentId: ResidentId | null;   // 전날 확정한 주민 (사제 연속 선택 금지)
   ownedGoldenTongue: boolean;
   storedCard: CardId | null;   // 다음 날로 보관한 카드 1장
   discoveredRecipes: { id: RecipeId; description: string }[];   // 소문 수첩 (LocalStorage, 실패 시 세션 메모리). description은 첫 발견한 날의 현실화 묘사(AI 도착 시 채움, 실패 시 폴백 문장). 재도전 후에도 유지, 한도 초과로 일반 처리된 소문은 기록 안 함
   echoPending: boolean;   // 다음 날 생산에 적용
   echoBought: number; // 이번 run의 메아리 구매 횟수 (RESTART 시 0, 게임당 최대 2회)
   bannedPlaceToday: CardId | null;   // cursed_market 다음 날 'market' 카드 제외 (GDD V1.2)
   shopPurchases: UpgradeId[]; // 당일
   history: TurnResult[];
   turnTexts: Record<number, TurnText>;   // day별 AI·폴백 문장 (일회성·일반 소문 포함)
   ending: EndingId | null;
 }

 type PersistentRecipeId = 'golden_tree' | 'gold_eater' | 'infinite_crystal' | 'sacred_well';   // 지속 소문 4종만 activeRumors에 저장

 interface ActiveRumor {
   id: string; recipeId: PersistentRecipeId; title: string; location: CardId; slotId: SlotId;
   quantity: number;       // 괴물 무리만 1~2, 나머지 1
   createdDay: number;
   assetKey: string;       // 'obj-' + recipeId
   residentId: ResidentId;
   fedStreak: number;      // 괴물 무리만 의미 있음
   description: string;    // turnTexts[createdDay]의 문장을 복사 (확정 후 채움)
 }

 interface TurnText { rumorTitle: string; rumorText: string; residentDialogue: string; eventDescription: string; source: 'ai' | 'fallback' }

 interface TurnResult {
   firstDiscovery?: boolean;   // 합의 확장. 누락은 출처 미상
   day: number; recipeId: RecipeId; genericReason: null | 'not_recipe' | 'limit' | 'banned_place';
   residentId: ResidentId;
   residentOutcome: 'merchant' | 'priest' | 'child_gold' | 'child_risk';
   producedGoldResource: number;  // T
   consumedGoldResource: number;  // F
   producedGems: number;      // F
   gemMultiplier: number;     // 2^C
   productionMultiplier: number;  // 1 또는 2 (시간 나무·메아리, 최대 2)
   productionIncome: number; instantIncome: number; residentBonus: number; totalIncome: number;
   incomeBreakdown: { source: string; amount: number }[];   // UI 표시용: '황금 나무 ×2', '보석 1개 ×640' …
   riskBefore: number; riskDelta: number; riskAfter: number;
   riskBreakdown: { source: string; delta: number }[];  // '황금 나무 2그루 +10', '사제 −5' …
   goldBefore: number; goldAfterIncome: number; fee: number;
   growthEvents: { rumorId: string; kind: 'breed'; effectiveDay: number }[];
   comboEvents: { kind: 'convert' | 'amplify' | 'double'; from: string; to?: string; value: number }[];
   newRumorId: string | null;   // 지속 소문만 (일회성·일반은 null)
   effectSlotId: SlotId | null;   // 일회성·일반 소문 이펙트를 그릴 대표 슬롯 (슬롯 비점유)
 }

 interface TurnPreview {   // previewTurn 반환값. 상태는 바꾸지 않음
   recipeId: RecipeId; genericReason: TurnResult['genericReason'];
   newRumorEffect: { incomeText: string; riskDelta: number; duration: 'daily' | 'today' | 'instant' };
   dayTotal: { income: number; riskAfter: number } | { a: {...}; b: {...}; chance: 0.5 };  // 아이: 두 결과
   warnings: string[];  // '괴물이 없어 보석이 생산되지 않습니다', '지속 생산 수익이 없어 위험만 +8 됩니다(시간의 나무)', '최대 수량 초과: 일반 소문으로 처리됩니다' 등
 }
```

●  금액은 정수입니다. 곱셈 결과는 Math.floor로 내립니다. 상인·아이 보너스는 기본 수익(GDD V1.2 정의: 주민 보너스 적용 전 당일 총수익 = 일반 소문 · 즉시 수익 · 지속 생산 판매 수익의 합)에 곱한 뒤 내립니다.

●  위험 변화 단위는 %p입니다.

●  activeRumors에는 지속 소문 4종(golden_tree, gold_eater, infinite_crystal, sacred_well)만 저장합니다. 일반 소문과 일회성 소문(cursed_market, tree_of_time)은 슬롯을 점유하지 않으므로 TurnResult에 기록하고 문장은 turnTexts\[day\]에 둡니다. 소문 이름 · 효과 유형 · 턴별 위험도는 recipeId로 recipes.ts에서 조회합니다.

### v1.3 계약 확장 — TurnResult.cards

§4 원문과 별도로 확정한 카드 3장을 기록한다. 아래 형태는 §8 요청의 cards를 기준으로 표현했다.

```ts
interface TurnResult {
  cards: { place: CardId; entity: CardId; property: CardId };
}
```

### 담당자 합의에 따른 연동 기준

- 조여언은 src/app/runId.ts에서 makeRunId를 호출하고 게임에는 runId와 seed를 전달한다. 앱 초기화 시 loadDiscovered로 복원하고 발견 목록 또는 설명이 바뀔 때 saveDiscovered로 저장한다.
- 저장 키 rumor.discovered.v2와 배열 형식은 유지한다. 최초 발견을 확정한 날만 TurnResult.firstDiscovery가 true다. CONFIRM 시 정산 후 위험도를 반영한 폴백 설명을 즉시 수첩에 기록한다. 같은 실행의 최초 발견 턴에서 온 유효한 AI 응답만 해당 폴백을 한 번 교체한다. 이월 항목, 출처 미상 기록과 확정된 설명은 그대로 둔다.
- 각 판 시작 시 발견 ID 목록을 따로 보관한다. 엔딩 화면은 buildEndingSummary(state, startDiscovered)로 계산하며 재도전 시 시작 목록을 다시 잡는다.
- 김수민의 getClue(state, config)에서만 단서를 선택한다. 현재 손패, 금지 장소, 수량 한도를 반영해 미발견 우선, 동률은 §3 순서로 고른다. 이예주의 훅은 후보가 있을 때만 같은 실행·일차에 최대 한 번 요청한다. 시간 초과나 대상 이름 노출 시 장소 문구를 유지하며 확정·재시작 이후 단서 응답을 버린다.

## 5. 상태 전이 및 이벤트 계약

S2 승인 사항으로 튜토리얼은 UI 오버레이에서 처리한다. Phase 타입의 tutorial은 유지한다. 선택된 주민을 다시 누르면 선택이 해제된다.

```text
title ─START→ select ─CONFIRM→ resolving → settlement
 settlement ─(riskAfter=100, OPEN_SHOP / SKIP_SHOP / GO_KEEP / GO_PAY)→ ending(collapse)
 settlement ─OPEN_SHOP→ shop ─GO_KEEP→ keep ─GO_PAY→ payment      (day 7은 상점·보관 생략: settlement → payment)
 settlement ─SKIP_SHOP→ keep ─GO_PAY→ payment
 payment ─PAY(잔액 부족)→ ending(bankruptcy)
 payment ─PAY(day 7)→ ending(success)
 payment ─PAY→ select (day+1, 새 손패)
 어디서든 ─RESTART→ title(새 runId)
```

| 이벤트 | 유효 phase | 동작 |
| --- | --- | --- |
| START | title | 초기 상태(100G, 위험 0)와 첫 손패 생성 |
| SELECT_CARD(id) | select | 같은 카드를 다시 누르면 해제, 같은 유형의 다른 카드면 교체. 사제가 선택된 상태에서 entity가 gold가 되면 사제를 해제하고 사유를 돌려줌 |
| SELECT_RESIDENT(id) | select | 사제 + gold 조합이거나 전날 사제를 확정했다면 거부하고 사유를 돌려줌('사제는 어제 기도했습니다') |
| previewTurn(state, config) | select | 카드 세 장과 주민이 필요하다. 유효하지 않으면 null을 반환한다. 아이는 추첨 없이 a(성공)와 b(실패)를 각각 { income, riskAfter }로 반환한다. |
| CONFIRM | select | 카드 3장과 유효한 주민이 있을 때 한 번만 처리. 정산을 history에 추가하고 resolving으로 전환 |
| RESOLVE_DONE | resolving | 연출(≤1초)이 끝나면 settlement로. AI 응답을 기다리지 않음 |
| OPEN_SHOP / SKIP_SHOP / BUY(id, targetRumorId?) / GO_KEEP / KEEP_CARD(id \| null) / GO_PAY / PAY | 각 phase | §7 조건. 망각(oblivion)은 제거할 활성 소문의 targetRumorId가 필요함 |
| RESTART | 전체 | 새 runId. 소문 수첩 발견 기록(discoveredRecipes)을 빼고 전부 초기화. 늦게 도착한 AI 응답은 runId가 달라 무시됨 |

중복 클릭 방지

●  game 함수는 phase가 맞지 않으면 상태를 그대로 돌려줍니다(멱등).

●  UI는 추가로 버튼 잠금을 겁니다.

●  이중 방어이므로 연타해도 중복 차감·수익이 생기지 않습니다.

●       단서 요청은 같은 실행·날짜의 requestId로 중복을 막습니다. loading 중 재렌더링도 포함합니다.

### v1.3 계약 확장 — GameEvent

§5 표의 이벤트와 인자를 유니온으로 옮겼다. previewTurn은 순수 조회 함수이므로 제외한다.

```ts
type GameEvent =
  | { type: 'START' }
  | { type: 'SELECT_CARD'; id: CardId }
  | { type: 'SELECT_RESIDENT'; id: ResidentId }
  | { type: 'CONFIRM' }
  | { type: 'RESOLVE_DONE' }
  | { type: 'OPEN_SHOP' }
  | { type: 'SKIP_SHOP' }
  | { type: 'BUY'; id: UpgradeId; targetRumorId?: string }
  | { type: 'GO_KEEP' }
  | { type: 'KEEP_CARD'; id: CardId | null }
  | { type: 'GO_PAY' }
  | { type: 'PAY' }
  | { type: 'RESTART'; runId: string; seed: number };
```

## 6. 확정 수치와 프리셋

- D14 일별 납부액은 50 / 100 / 200 / 400 / 700 / 1,000 / 1,500G로 누적 3,950G이다.
- D19 메아리는 하루 1회, 게임당 2회까지 구매한다.
- 기본 프리셋 `src/shared/presets/v13.ts`는 4,899G / 56%, 회귀 전용 `src/shared/presets/v12.ts`는 4,099G / 56%로 검증한다. 기준 경로 테스트는 고정 프리셋을 사용한다. 수치를 변경하면 새 프리셋을 추가하고 기준 경로를 다시 계산한다.

### 6-5. 기준 경로 검산 (자동 테스트 기준값)

| 일 | 조합 / 주민 | T | M | F | C | 배율 | 지속 수익 | 주민 | 위험 변화 내역 | 위험 | 납부 | 잔액 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | golden_tree / 상인 | 1 | 0 | 0 | 0 | 1 | 150 | +50 | +5 +5 | 10 | 50 | 250 |
| 2 | gold_eater / 사제 | 1 | 1 | 1 | 0 | 1 | 320 | — | +5 +8 −5 | 18 | 100 | 470 |
| 3 | infinite_crystal / 상인 | 1 | 1 | 1 | 1 | 1 | 640 | +64 | +5 +8 +6 +5 | 42 | 200 | 974 |
| 4 | golden_tree / 상인 | 2 | 1 | 1 | 1 | 1 | 790 | +79 | +10 +8 +6 +5 | 71 | 400 | 1443 |
| 5 | sacred_well / 사제 | 2 | 2 | 2 | 1 | 1 | 1280 | — | +10 +16 +6 −40 −5 | 58 | 700 | 2023 |
| 6 | tree_of_time / 상인 | 2 | 2 | 2 | 1 | 2 | 2560 | +256 | +10 +16 +6 −40 +8 +5 | 63 | 1000 | 3839 |
| 7 | infinite_crystal / 사제 | 2 | 2 | 2 | 2 | 1 | 2560 | — | +10 +16 +12 −40 −5 | 56 | 1500 | 4899 |

괴물은 2·3·4일에 연속으로 먹어 4일 정산 마지막에 quantity가 즉시 2가 됩니다. 5일부터 2마리로 생산과 위험을 계산합니다. 망각은 무리 객체를 제거하므로 fedStreak도 함께 사라집니다. 위 해석과 다르게 구현하면(예: 위험을 생성 당일에만 부과) 4,899G · 56%가 나오지 않습니다. 이 경로는 사제를 이틀 연속 쓰지 않고(2일 · 5일 · 7일), 상점과 아이의 확률에 의존하지 않습니다. 일반 소문 없이 특수 조합 7회로 구성한 낙관적 경로이며 대표 경로가 아닙니다(GDD V1.2 10절). 밸런스 검증 V1.2도 별도 시뮬레이터로 같은 경로의 수익 · 잔액 · 위험도가 모두 일치함을 확인했습니다. 프리셋별 7일차 잔액은 v12(원안 납부) 4,099G, v13(중간안 납부) 4,899G이고 수익과 위험도는 같다. 이 표는 기본 프리셋 v13 기준이다.

## 8. AI API 계약

POST /api/rumor-text

```text
요청 {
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
 응답 {
   "requestId": "r_8f2-d3",
   "rumorTitle": "≤ 16자",
   "rumorText": "≤ 70자",
   "residentDialogue": "≤ 50자",
   "eventDescription": "≤ 60자",
   "source": "ai" | "fallback"
 }
```

●  글자 수 상한은 UI 상자 크기에 맞춘 값입니다. 서버는 상한을 넘으면 자르지 말고 폴백 문장을 씁니다. 잘린 문장은 어색하기 때문입니다.

●  AI 출력 금지: 수치, 오브젝트 결정, 게임 용어 변경. effectSummary는 game이 만든 문자열을 그대로 넘기되, 수치를 넣지 않은 서술형으로 만듭니다(\[제안\]: 수치를 넘기면 AI가 따라 써서 검증에서 탈락하고 폴백이 늘어납니다).

●  응답 형식: OpenAI Structured Outputs(json_schema)로 필드와 타입을 고정합니다(기획서). 글자 수와 수치 검증은 스키마가 아니라 서버 코드에서 합니다.

●  응답 검증 규칙 (GDD V1.2가 이 문서에 넘긴 항목, 확정 제안 — D18): ① 필드 4개가 모두 있고 비어 있지 않을 것 ② 글자 수는 공백 포함 유니코드 문자 기준(rumorTitle ≤ 16, rumorText ≤ 70, residentDialogue ≤ 50, eventDescription ≤ 60) ③ 숫자(전각 포함) · % · 퍼센트 · 골드 · 단위 G가 하나라도 있으면 실패. 골드와 위험도 수치는 UI가 TurnResult로만 보여 줍니다. 하나라도 실패하면 필드별로 섞지 않고 응답 전체를 폴백으로 대체합니다.

●  엔딩 요약: 최종 수익 · 만든 소문 조합 · 마을의 변화는 game이 history로 만든 고정 템플릿 문자열로 먼저 구현합니다. AI가 쓰는 엔딩 요약은 시간이 남을 때만 추가하며(GDD V1.2의 선택 항목) 같은 검증 · 폴백 규칙을 씁니다.

●  소문 요청은 공통 buildRumorTextRequest(state, result)로 생성한다. runId는 영문 대소문자·숫자·밑줄·하이픈으로 구성된 1~80자이며 requestId는 `{runId}-d{day}`다. day는 1~7, risk는 정산 후 riskAfter인 0~100 정수다. 카드 유형·조합·주민 ID를 확인하고 activeRecipeIds에는 정산 직후의 지속 소문 ID만 중복 없이 담는다. effectSummary는 실제 정산에 근거한 비어 있지 않은 문장이다. UTF-8 요청 본문은 최대 2,048바이트다.

●  todayResult는 필수다. income은 low·normal·high, riskChange는 down·same·up 중 하나다. 수익이 없거나 납부액 미만이면 low, 납부액의 두 배 이상이면 high, 그 외에는 normal이다. 위험 변화는 riskBefore와 riskAfter를 비교한다. 이 분류는 문장 생성에만 쓴다.

●  키 관리: OpenAI 키는 서버 환경변수로만 둡니다. 클라이언트로 보내지 않습니다.

●  타임아웃: 3초 안에 응답이 없거나 오류면 폴백 문장을 돌려줍니다. 클라이언트도 4초 뒤에는 스스로 폴백으로 넘어갑니다.

●  폴백 문장 표(이예주 담당): 특수 6종 + 일반 템플릿("{장소}의 {대상}이(가) {속성 서술}…") + 주민 3명 대사.

●  요청 당시 runId와 day로 requestId를 대조한다. 소문은 AI와 무관하게 1초 안에 정산 화면으로 전환한다. 늦은 유효 응답은 해당 실행의 확정된 원래 일차에만 기록하며 화면 단계·수익·위험·이력은 바꾸지 않는다. 재시작 전 응답은 무시한다. 단서는 현재 실행·날짜의 select에서만 표시한다.

●  모델은 gpt-5.4-mini(reasoning_effort none, Structured Outputs)로 정했습니다(12/19 사전 테스트: 32회 중 31회 통과, 90% 응답 1.8초). SDK 버전은 당일 정합니다.

●  소문 수첩은 AI를 따로 호출하지 않고, 첫 발견한 날 받은 현실화 묘사(eventDescription)를 설명으로 저장해 씁니다. 오늘의 단서는 하루 시작 시 POST /api/clue-text를 1회 호출합니다. 요청 { runId, day, requestId, place, entity }, 응답 { requestId, clueText(≤50자), source }. 정답은 getClue가 정하고 AI는 문장만 씁니다. 장소 이름은 그대로 두고, 대상은 이름 없이 비유로만 쓰며, 속성과 소문 이름은 쓰지 않습니다. 검증 실패(이름 노출, 숫자·%·골드, 50자 초과)나 3초 타임아웃이면 장소 단서를 그대로 둡니다. risk는 정산 후 예상 위험도이며, 70 이상이면 현실화 묘사에 불안한 장면이 들어갑니다. 호출 시점: 1일차는 START 직후, 이후는 PAY에서 select로 넘어가며 손패를 받은 직후입니다. 단서 조합이 없는 날은 호출하지 않습니다. requestId는 {runId}-d{day}-clue이고, 응답의 requestId가 현재 값과 같으며 phase가 select일 때만 단서를 교체합니다. 확정 이후나 RESTART 이후에 도착한 응답은 버립니다.

### 10-3. Git 운영 \[제안\]

●  main은 항상 실행 가능한 상태로 둡니다.

●  각자 브랜치(feat/ai, feat/game, feat/ui, feat/app)에서 작업하고 12:30 · 14:00 · 15:00 · 15:30에 main으로 합칩니다. 병합 전 Codex 코드 리뷰로 충돌과 누락을 점검합니다(기획서).

●  병합 담당은 조여언입니다. 충돌은 파일 소유자가 해결합니다.

●  에셋은 한주원이 public/assets/에만 올립니다. 파일명이 바뀌면 manifest도 함께 고칩니다.

## 미해결 항목 관리

작업을 시작할 때 [미해결 문제와 확인 사항](docs/ISSUES.md)을 읽는다. 새 문제나 확인 사항이 생기면 한 건씩 추가한다. 해결을 검증한 항목은 삭제한다. 작업을 마치기 전에 목록이 현재 상태와 일치하는지 확인한다.

## S4 팀 승인 정산 규칙

- 붕괴일에도 당일 수익을 한 번 지급한다(`goldAfterIncome = goldBefore + totalIncome`). 붕괴는 파산과 탈출보다 우선하며 먹이 판정·증식·상점·보관·납부를 생략한다. 엔딩의 최종 잔액, 누적 수익과 최고 연쇄 후보에 붕괴일을 포함한다. 이번 주민과 특수 소문 발견은 기록한다.
- D16 공식 잠정 목표는 무작위 10% 미만, 일반 30~50%, 숙련 60~70%다. 실제 플레이 테스트 후 최종 확정한다. 휴리스틱과 근사 최선 전략의 결과는 실제 플레이어 클리어율과 구분한다.
- D17은 나무 수 T ≥ 괴물 수 M일 때만 무리 전체의 공급을 인정한다. 실험 설정의 황금 생산·소비량과 구분한다. 재제작 시 fedStreak를 유지하고 기존 당일 판정을 적용한다. 최대 2마리에서는 카운터를 갱신하지 않는다. 시간의 나무는 지속 생산 수익이 0G이면 위험만 +8%p 증가한다고 경고하고 확정을 허용한다.
- 금지 장소는 손패에서 제외한다. 직접 주입해도 선택과 확정을 거부하고 상태를 유지한다. `banned_place`는 타입에만 남긴다. 정산 후 기존 금지를 해제하고 저주받은 시장을 확정한 경우에만 다음 날 market을 금지한다.
- 지속 소문 ID는 `runId:day:recipeId`로 만든다. 제목은 설정의 한글 이름, 설명은 빈 문자열이다. 포식자 재제작은 기존 무리 ID를 newRumorId에 기록하고 최초 생성 정보와 fedStreak를 유지한다. 증식과 재제작 모두 수량 상한을 지킨다.
- 수익 내역은 배율을 적용한 황금 판매와 보석 판매, 즉시 수익, 주민 보너스를 구분한다. 0인 항목은 생략하며 합은 totalIncome과 같다. 즉시 수익과 주민 보너스에는 생산 배율을 다시 곱하지 않는다.
- 연쇄 이벤트는 실제 효과가 있을 때 종류별 한 건만 기록한다. convert는 golden_tree → gold_eater와 변환량, amplify는 infinite_crystal → gold_eater와 보석 배율, double은 tree_of_time 또는 echo와 생산 배율을 기록한다. 중첩 시 최대 ×2이며 tree_of_time만 기록한다. 이벤트는 연출용이며 수익 계산에 재사용하지 않는다.
- 두 프리셋의 일별 납부 전후 잔액을 실제 PAY 이벤트로 검증한다. pay는 confirmTurn이 기록한 lastResidentId와 discoveredRecipes를 유지한다.

## S6 확정 사항

- 붕괴일에도 CONFIRM → resolving → RESOLVE_DONE → settlement를 거친다. 마지막 TurnResult.riskAfter가 설정 상한이면 OPEN_SHOP, SKIP_SHOP, GO_KEEP, GO_PAY 중 첫 이벤트로 즉시 붕괴 엔딩에 진입한다. 구매·보관·납부는 차단한다.
- 전날 보관 카드는 상점까지 유지하고 GO_KEEP 또는 SKIP_SHOP으로 보관 단계에 들어갈 때 초기화한다. 재보관과 미보관이 가능하다. 마지막 확정 소문이 cursed_market이면 market은 보관할 수 없다. PAY는 다음 날 추첨 직후 장소 금지를 해제한다.
- 마지막 날 기본 설정에서는 SKIP_SHOP으로 payment로 이동한다. 생략 플래그가 꺼져 있어도 구매와 보관은 금지한다. 망각을 허용하는 실험 근거가 없다.
- S6·S9 공개 계약에서 canBuy는 boolean을 유지한다. getShopView는 공통 상품 판정으로 상태와 구매 불가 사유를 제공한다. 메아리 게임당 한도 도달과 망각 대상 부재는 sold로 표시한다. 망각은 대상 선택 전에도 상품을 표시할 수 있다. canBuy는 지정한 활성 소문 ID까지 확인하고 buy는 실행 시 같은 판정으로 대상을 최종 검증한다.
- getKeepView(state)는 기본 설정을 사용한다. 실험용 config를 전달하는 호출도 유지한다. 단서는 getClue(state, config)를 사용한다. 기존 손패 전용 호출은 호환용이다.
- 재도전은 발견 기록만 이월한다. attachTurnText는 runId와 확정 일차를 검사하고 firstDiscovery가 true인 날의 수첩 폴백만 AI 설명으로 교체한다.

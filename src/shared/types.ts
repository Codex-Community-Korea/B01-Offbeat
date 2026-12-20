import type { CardId, EndingId, RecipeId, ResidentId, SlotId, UpgradeId } from './ids';
import type { entityBase, propertyEffects, recipes } from './recipes';
import type { residentRules } from './residents';
import type { UpgradeRules } from './upgrades';

export type Phase = 'title' | 'tutorial' | 'select' | 'resolving' | 'settlement' | 'shop' | 'keep' | 'payment' | 'ending';

export interface GameState {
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
  discoveredRecipes: { id: RecipeId; description: string; pendingDescription?: true }[];   // 소문 수첩 (LocalStorage, 실패 시 세션 메모리). description은 첫 발견한 날의 현실화 묘사(AI 도착 시 채움, 실패 시 폴백 문장). 재도전 후에도 유지, 한도 초과로 일반 처리된 소문은 기록 안 함
  echoPending: boolean;   // 다음 날 생산에 적용
  echoBought: number; // 이번 run의 메아리 구매 횟수 (RESTART 시 0, 게임당 최대 2회)
  bannedPlaceToday: CardId | null;   // cursed_market 다음 날 'market' 카드 제외 (GDD V1.2)
  shopPurchases: UpgradeId[]; // 당일
  history: TurnResult[];
  turnTexts: Record<number, TurnText>;   // day별 AI·폴백 문장 (일회성·일반 소문 포함)
  ending: EndingId | null;
}

export type PersistentRecipeId = 'golden_tree' | 'gold_eater' | 'infinite_crystal' | 'sacred_well';   // 지속 소문 4종만 activeRumors에 저장

export interface ActiveRumor {
  id: string; recipeId: PersistentRecipeId; title: string; location: CardId; slotId: SlotId;
  quantity: number;       // 괴물 무리만 1~2, 나머지 1
  createdDay: number;
  assetKey: string;       // 'obj-' + recipeId
  residentId: ResidentId;
  fedStreak: number;      // 괴물 무리만 의미 있음
  description: string;    // turnTexts[createdDay]의 문장을 복사 (확정 후 채움)
}

export interface TurnText { rumorTitle: string; rumorText: string; residentDialogue: string; eventDescription: string; source: 'ai' | 'fallback' }

export interface TurnResult {
  firstDiscovery?: boolean; // true인 날의 응답만 수첩의 폴백 설명을 교체한다. 과거 기록의 누락은 출처 미상이다.
  cards: { place: CardId; entity: CardId; property: CardId };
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

type DayTotal = { income: number; riskAfter: number };

export interface TurnPreview {   // previewTurn 반환값. 상태는 바꾸지 않음
  recipeId: RecipeId; genericReason: TurnResult['genericReason'];
  newRumorEffect: { incomeText: string; riskDelta: number; duration: 'daily' | 'today' | 'instant' };
  dayTotal: DayTotal | { a: DayTotal; b: DayTotal; chance: 0.5 };  // 아이: 두 결과
  warnings: string[];  // '괴물이 없어 보석이 생산되지 않습니다', '지속 생산이 없어 위험만 +8 됩니다(시간의 나무)', '최대 수량 초과: 일반 소문으로 처리됩니다' 등
}

export type GameEvent =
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

type DeepReadonly<T> = { readonly [K in keyof T]: DeepReadonly<T[K]> };

export type BalanceConfig = DeepReadonly<{
  totalDays: number;
  handSize: number;
  cardsPerCategory: number;
  maxStoredCards: number;
  startGold: number;
  startRisk: number;
  fees: number[];
  goldSalePrice: number;
  gemSalePrice: number;
  crystalMultiplierBase: number;
  skipDay7Shop: boolean;
  wellRiskThreshold: number;
  minRisk: number;
  collapseRisk: number;
  monsterGrowthDays: number;
  oblivionRisk: number;
  echoMultiplier: number;
  maxProductionMultiplier: number;
  recipes: typeof recipes;
  entityBase: typeof entityBase;
  propertyEffects: typeof propertyEffects;
  residents: typeof residentRules;
  upgrades: UpgradeRules;
}>;

export interface EndingSummary {
  ending: EndingId;
  headline: string;
  daysPlayed: number;
  finalGold: number;
  totalIncome: number;
  rumors: {
    day: number;
    recipeId: RecipeId;
    cards: TurnResult['cards'];
    residentId: ResidentId;
  }[];
  bestChain: { day: number; recipeId: RecipeId; amount: number } | null;
  villageChanges: string[];
  newlyDiscovered: RecipeId[];
}

// 공용 타입이 올라오면 src/shared에서 다시 내보낸다.
export type CardId = 'forest'|'mine'|'well'|'market'|'tower'|'gold'|'monster'|'gem'|'water'|'ancient_tree'|'multiply'|'greed'|'duplicate'|'heal'|'curse'
export type ResidentId = 'merchant'|'priest'|'child'
export type RecipeId = 'golden_tree'|'gold_eater'|'infinite_crystal'|'sacred_well'|'cursed_market'|'tree_of_time'|'generic'
export type UpgradeId = 'golden_tongue'|'echo'|'oblivion'
export type SlotId = 'forest_1'|'forest_2'|'forest_3'|'mine_1'|'mine_2'|'well_1'|'market_1'|'tower_1'
type Outcome = { income: number; riskAfter: number }
export interface TurnText { rumorTitle: string; rumorText: string; residentDialogue: string; eventDescription: string; source: 'ai' | 'fallback' }

export interface TurnResult {
    day: number; recipeId: RecipeId; genericReason: null | 'not_recipe' | 'limit' | 'banned_place';
    residentId: ResidentId;
    residentOutcome: 'merchant' | 'priest' | 'child_gold' | 'child_risk';
    producedGoldResource: number;  // T
    consumedGoldResource: number;  // F
    producedGems: number;  	   // F
    gemMultiplier: number; 		// 2^C
    productionMultiplier: number;  // 1 또는 2 (시간 나무·메아리, 최대 2)
    productionIncome: number; instantIncome: number; residentBonus: number; totalIncome: number;
    incomeBreakdown: { source: string; amount: number }[];   // UI 표시용: '황금 나무 ×2', '보석 1개 ×640' …
    riskBefore: number; riskDelta: number; riskAfter: number;
    riskBreakdown: { source: string; delta: number }[];   	// '황금 나무 2그루 +10', '사제 −5' …
    goldBefore: number; goldAfterIncome: number; fee: number;
    growthEvents: { rumorId: string; kind: 'breed'; effectiveDay: number }[];
    comboEvents: { kind: 'convert' | 'amplify' | 'double'; from: string; to?: string; value: number }[];
    newRumorId: string | null;   // 지속 소문만 (일회성·일반은 null)
    effectSlotId: SlotId | null;   // 일회성·일반 소문 이펙트를 그릴 대표 슬롯 (슬롯 비점유)
  }

export interface TurnPreview {   // previewTurn 반환값. 상태는 바꾸지 않음
    recipeId: RecipeId; genericReason: TurnResult['genericReason'];
    newRumorEffect: { incomeText: string; riskDelta: number; duration: 'daily' | 'today' | 'instant' };
    dayTotal: { income: number; riskAfter: number } | { a: Outcome; b: Outcome; chance: 0.5 };  // 아이: 두 결과
    warnings: string[];     // '괴물이 없어 보석이 생산되지 않습니다', '지속 생산이 없어 위험만 +8 됩니다(시간의 나무)', '최대 수량 초과: 일반 소문으로 처리됩니다' 등
  }

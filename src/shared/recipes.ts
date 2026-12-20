import { specialRecipeIds } from './ids.ts';
import type { CardId, EntityId, PlaceId, PropertyId, RecipeId, SpecialRecipeId } from './ids';
import type { PersistentRecipeId } from './types';

type Recipe = {
  name: string;
  cards: readonly [PlaceId, EntityId, PropertyId];
  effect: string;
  risk: number;
  duration: 'daily' | 'instant' | 'today';
};

export const recipes = {
  golden_tree: {
    name: '황금 나무', cards: ['forest', 'gold', 'multiply'],
    effect: 'produce', duration: 'daily', risk: 5, maxQuantity: 2, goldPerTree: 1,
  },
  gold_eater: {
    name: '황금 포식자', cards: ['forest', 'monster', 'greed'],
    effect: 'convert', duration: 'daily', risk: 8, maxQuantity: 2,
    goldPerMonster: 1, gemsPerGold: 1, growthAmount: 1,
  },
  infinite_crystal: {
    name: '무한 수정', cards: ['mine', 'gem', 'duplicate'],
    effect: 'amplify', duration: 'daily', risk: 6, maxQuantity: 2,
  },
  sacred_well: {
    name: '신성한 우물', cards: ['well', 'water', 'heal'],
    effect: 'reduce_risk', duration: 'daily', risk: -40, maxQuantity: 1,
  },
  cursed_market: {
    name: '저주받은 시장', cards: ['market', 'gold', 'curse'],
    effect: 'instant_income', duration: 'instant', risk: 25, maxQuantity: null,
    instantIncome: 600, banDays: 1,
  },
  tree_of_time: {
    name: '시간의 나무', cards: ['tower', 'ancient_tree', 'curse'],
    effect: 'double', duration: 'today', risk: 8, maxQuantity: null, multiplier: 2,
  },
} satisfies {
  [K in SpecialRecipeId]: Recipe & { maxQuantity: K extends PersistentRecipeId ? number : null }
    & Record<string, unknown>
};

export const entityBase = {
  gold: 140, monster: 120, gem: 160, water: 80, ancient_tree: 100,
} satisfies Record<EntityId, number>;

export const propertyEffects = {
  multiply: { multiplier: 1.5, risk: 8 },
  greed: { multiplier: 2, risk: 15 },
  duplicate: { multiplier: 1.5, risk: 5 },
  heal: { multiplier: 0.5, risk: -15 },
  curse: { multiplier: 3, risk: 25 },
} satisfies Record<PropertyId, { multiplier: number; risk: number }>;

// 조합 식별만 한다. 수량 초과 판정은 마을 상태와 config를 받는 쪽에서 한다.
export function lookupRecipe(place: CardId, entity: CardId, property: CardId): RecipeId {
  return lookupRecipeIn(recipes, place, entity, property);
}

export function lookupRecipeIn(
  table: Record<SpecialRecipeId, Pick<Recipe, 'cards'>>,
  place: CardId, entity: CardId, property: CardId,
): RecipeId {
  return specialRecipeIds.find(id => {
    const [p, e, a] = table[id].cards;
    return place === p && entity === e && property === a;
  }) ?? 'generic';
}

export const emptyRumorCounts = {
  golden_tree: 0, gold_eater: 0, infinite_crystal: 0, sacred_well: 0,
} as const satisfies Record<PersistentRecipeId, number>;

// 새 소문 한 개와 아직 누적되지 않은 일수·금액의 초기값.
export const initialQuantity = 1;
export const initialFedStreak = 0;
export const noIncome = 0;
export const noRiskChange = 0;
export const baseMultiplier = 1;
export const dayStep = 1;
export const lastTurnIndex = -1;

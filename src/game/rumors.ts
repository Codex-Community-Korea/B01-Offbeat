import {
  slotsByPlace, type ActiveRumor, type BalanceConfig, type GameState,
  type PersistentRecipeId, type PlaceId, type ResidentId, type SlotId, type TurnResult,
} from '../shared';
import { dayStep, emptyRumorCounts, initialFedStreak, initialQuantity, lookupRecipeIn } from '../shared/recipes';

export function countRumors(rumors: readonly ActiveRumor[]) {
  const counts: Record<PersistentRecipeId, number> = { ...emptyRumorCounts };
  for (const { recipeId, quantity } of rumors) counts[recipeId] += quantity;
  return counts;
}

type Placement = Pick<TurnResult, 'recipeId' | 'genericReason' | 'newRumorId' | 'effectSlotId'> & {
  activeRumors: ActiveRumor[];
};

export const slots = {
  golden_tree: ['forest_1', 'forest_2'],
  gold_eater: ['forest_3'],
  infinite_crystal: slotsByPlace.mine,
  sacred_well: slotsByPlace.well,
} as const satisfies Record<PersistentRecipeId, readonly SlotId[]>;

export function placeRumor(
  state: GameState, cards: TurnResult['cards'], residentId: ResidentId, config: BalanceConfig,
): Placement {
  const { activeRumors, day, runId } = state;
  const { place, entity, property } = cards;
  const recipeId = lookupRecipeIn(config.recipes, place, entity, property);
  const [effectSlotId] = slotsByPlace[place as PlaceId];
  const transient = { activeRumors, effectSlotId, newRumorId: null };
  if (recipeId === 'generic') return { ...transient, recipeId, genericReason: 'not_recipe' };
  if (recipeId === 'cursed_market' || recipeId === 'tree_of_time') {
    return { ...transient, recipeId, genericReason: null };
  }

  const recipe = config.recipes[recipeId];
  if (countRumors(activeRumors)[recipeId] >= recipe.maxQuantity) {
    return { ...transient, recipeId: 'generic', genericReason: 'limit' };
  }
  const persistent = { recipeId, genericReason: null, effectSlotId: null };
  if (recipeId === 'gold_eater') {
    const pack = activeRumors.find(r => r.recipeId === recipeId);
    if (pack) {
      return {
        ...persistent, newRumorId: pack.id,
        activeRumors: activeRumors.map(r => r === pack ? { ...r, quantity: r.quantity + initialQuantity } : r),
      };
    }
  }
  const slotId = slots[recipeId].find(slot => !activeRumors.some(r => r.slotId === slot));
  if (!slotId) throw new Error(`수량 한도와 배치 슬롯이 일치하지 않습니다: ${recipeId}`);
  const rumor: ActiveRumor = {
    id: `${runId}:${day}:${recipeId}`, recipeId, title: recipe.name, location: place, slotId,
    createdDay: day, quantity: initialQuantity, assetKey: `obj-${recipeId}`,
    residentId, fedStreak: initialFedStreak, description: '',
  };
  return { ...persistent, newRumorId: rumor.id, activeRumors: [...activeRumors, rumor] };
}

// 판매와 위험 계산이 끝난 후에만 무리를 갱신한다.
export function feedMonsters(
  rumors: ActiveRumor[], fed: boolean, day: number, config: BalanceConfig,
) {
  const growthEvents: TurnResult['growthEvents'] = [];
  const { maxQuantity, growthAmount } = config.recipes.gold_eater;
  const activeRumors = rumors.map(r => {
    if (r.recipeId !== 'gold_eater' || r.quantity >= maxQuantity) return r;
    const fedStreak = fed ? r.fedStreak + dayStep : initialFedStreak;
    if (fedStreak < config.monsterGrowthDays) return { ...r, fedStreak };
    growthEvents.push({ rumorId: r.id, kind: 'breed', effectiveDay: day + dayStep });
    return { ...r, quantity: Math.min(maxQuantity, r.quantity + growthAmount), fedStreak: initialFedStreak };
  });
  return { activeRumors, growthEvents };
}

import { countRumors } from './rumors';
import { defaultConfig, residents, specialRecipeIds } from '../shared';
import { selectResident } from './selection';
import { keepableCards } from './payment';
import type {
  BalanceConfig, CardId, GameState, ResidentId, SpecialRecipeId, TurnResult,
} from '../shared';
export { createGame, startGame } from './createGame';
export { selectCard } from './selection';
export { selectResident };
export { createRng, type RngPurpose } from './rng';

export { reduce, type ReduceResult } from './reduce';

export type HandCardView = {
  id: CardId;
  state: 'default' | 'selected' | 'locked' | 'kept';
};
export type ResidentView = {
  id: ResidentId;
  state: 'default' | 'selected' | 'disabled';
  effectText: string;
  reason?: string;
};
export type KeepView = { cards: CardId[]; keptId: CardId | null };
export type Clue = TurnResult['cards'] & { recipeId: SpecialRecipeId };

export { previewTurn } from './previewTurn';

export { resolveDone, openShop, skipShop, goKeep, goPay, restart } from './flow';
export { buy, canBuy, getShopView, type ShopItemView } from './shop';
export { keepCard, pay } from './payment';
export { attachTurnText } from './turnText';

export function getHandView(state: GameState): HandCardView[] {
  const selected = Object.values(state.selection);
  return state.hand.map(id => {
    if (state.phase !== 'select') return { id, state: 'locked' };
    if (selected.includes(id)) return { id, state: 'selected' };
    return { id, state: id === state.storedCard ? 'kept' : 'default' };
  });
}

export function getResidentViews(state: GameState, config: BalanceConfig): ResidentView[] {
  return (Object.keys(residents) as ResidentId[]).map(id => {
    const view = { id, effectText: residents[id].effectText(config) };
    if (state.phase !== 'select') return { ...view, state: 'disabled' };
    const { reason } = selectResident(state, id);
    if (reason) return { ...view, state: 'disabled', reason };
    return { ...view, state: id === state.residentId ? 'selected' : 'default' };
  });
}

export function getKeepView(state: GameState, config: BalanceConfig = defaultConfig): KeepView {
  return { cards: keepableCards(state, config), keptId: state.storedCard };
}

// 이전 손패 전용 호출에는 마을 상태가 없어 수량과 금지 장소는 상태 호출에서만 검사한다.
export function getClue(
  ...args: [state: GameState, config?: BalanceConfig] | [hand: CardId[], discovered: GameState['discoveredRecipes']]
): Clue | null {
  const [input, options] = args;
  const state = Array.isArray(input) ? undefined : input;
  if (state && state.phase !== 'select') return null;
  const hand = Array.isArray(input) ? input : input.hand;
  const config = options && !Array.isArray(options) ? options : defaultConfig;
  const discovered = Array.isArray(options) ? options : state?.discoveredRecipes ?? [];
  const counts = countRumors(state?.activeRumors ?? []);
  let known: Clue | null = null;
  for (const recipeId of specialRecipeIds) {
    const { cards } = config.recipes[recipeId];
    const [place, entity, property] = cards;
    if (place === state?.bannedPlaceToday || !cards.every(id => hand.includes(id))) continue;
    if (recipeId !== 'tree_of_time' && recipeId !== 'cursed_market'
      && counts[recipeId] >= config.recipes[recipeId].maxQuantity) continue;
    const clue = { recipeId, place, entity, property };
    if (!discovered.some(entry => entry.id === recipeId)) return clue;
    known ??= clue;
  }
  return known;
}

export { confirmTurn, computeTurn, getFee } from './turn';
export { dealHand } from './dealHand';
export { buildEndingSummary } from './endingSummary';
export { buildRumorTextRequest } from './rumorTextContext';

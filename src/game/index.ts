import { defaultConfig, residents } from '../shared';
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

// 이예주의 notebook.ts 구현이 준비되면 교체한다.
export function getClue(
  ..._args: [state: GameState] | [hand: CardId[], discovered: GameState['discoveredRecipes']]
): Clue | null {
  return null;
}

export { confirmTurn, computeTurn, getFee } from './turn';
export { dealHand } from './dealHand';
export { buildEndingSummary } from './endingSummary';
export { buildRumorTextRequest } from './rumorTextContext';

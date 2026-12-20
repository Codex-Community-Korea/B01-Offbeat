import { keepableCards } from './payment';
import type {
  BalanceConfig, CardId, GameState, ResidentId, SpecialRecipeId, TurnResult,
} from '../shared';
export { createGame, startGame } from './createGame';
export { selectCard, selectResident } from './selection';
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
  return [];
}

export function getResidentViews(state: GameState, config: BalanceConfig): ResidentView[] {
  return [];
}

export function getKeepView(state: GameState, config: BalanceConfig): KeepView {
  return { cards: keepableCards(state, config), keptId: state.storedCard };
}

// 이예주의 notebook.ts 구현이 준비되면 교체한다.
export function getClue(hand: CardId[], discovered: GameState['discoveredRecipes']): Clue | null {
  return null;
}

export { confirmTurn, computeTurn, getFee } from './turn';
export { dealHand } from './dealHand';

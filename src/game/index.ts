import type {
  BalanceConfig, CardId, GameState, ResidentId, SpecialRecipeId, TurnPreview, TurnResult, TurnText, UpgradeId,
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
export type ShopItemView = {
  id: UpgradeId;
  state: 'available' | 'owned' | 'sold' | 'insufficient';
  reason?: string;
};
export type KeepView = { cards: CardId[]; keptId: CardId | null };
export type Clue = TurnResult['cards'] & { recipeId: SpecialRecipeId };

export function previewTurn(state: GameState, config: BalanceConfig): TurnPreview | null {
  return null;
}

export function resolveDone(state: GameState, config: BalanceConfig): GameState {
  return state;
}

export function openShop(state: GameState, config: BalanceConfig): GameState {
  return state;
}

export function skipShop(state: GameState, config: BalanceConfig): GameState {
  return state;
}

export function buy(
  state: GameState, id: UpgradeId, config: BalanceConfig, targetRumorId?: string,
): GameState {
  return state;
}

export function goKeep(state: GameState, config: BalanceConfig): GameState {
  return state;
}

export function keepCard(state: GameState, id: CardId | null, config: BalanceConfig): GameState {
  return state;
}

export function goPay(state: GameState, config: BalanceConfig): GameState {
  return state;
}

export function pay(state: GameState, config: BalanceConfig): GameState {
  return state;
}

export function restart(state: GameState, runId: string, seed: number): GameState {
  return state;
}

export function attachTurnText(state: GameState, day: number, text: TurnText): GameState {
  return state;
}

export function getHandView(state: GameState): HandCardView[] {
  return [];
}

export function getResidentViews(state: GameState, config: BalanceConfig): ResidentView[] {
  return [];
}

export function getShopView(state: GameState, config: BalanceConfig): ShopItemView[] {
  return [];
}

export function getKeepView(state: GameState, config: BalanceConfig): KeepView {
  return { cards: [], keptId: null };
}

// 이예주의 notebook.ts 구현이 준비되면 교체한다.
export function getClue(hand: CardId[], discovered: GameState['discoveredRecipes']): Clue | null {
  return null;
}

export function canBuy(
  state: GameState, id: UpgradeId, config: BalanceConfig, targetRumorId?: string,
): boolean {
  return false;
}

export { confirmTurn, computeTurn, getFee } from './turn';
export { dealHand } from './dealHand';
export { buildRumorTextRequest } from './rumorTextContext';

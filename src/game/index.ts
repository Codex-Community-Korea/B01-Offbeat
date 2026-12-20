import { residents } from '../shared';
import { selectResident } from './selection';
import type {
  BalanceConfig, CardId, GameState, ResidentId,
} from '../shared';
export { createGame, startGame } from './createGame';
export { selectCard } from './selection';
export { selectResident };
export { createRng, type RngPurpose } from './rng';

export { reduce, type ReduceResult } from './reduce';

export type HandCardView = {
  id: CardId;
  state: 'default' | 'selected' | 'locked';
};
export type ResidentView = {
  id: ResidentId;
  state: 'default' | 'selected' | 'disabled';
  effectText: string;
  reason?: string;
};


export { previewTurn } from './previewTurn';

export { resolveDone, openShop, skipShop, goPay, restart } from './flow';
export { buy, canBuy, getGoldAfterPurchase, getShopView, type ShopItemView } from './shop';
export { pay } from './payment';
export { attachTurnText } from './turnText';

export function getHandView(state: GameState): HandCardView[] {
  const selected = Object.values(state.selection);
  return state.hand.map(id => {
    if (state.phase !== 'select') return { id, state: 'locked' };
    if (selected.includes(id)) return { id, state: 'selected' };
    return { id, state: 'default' };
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

export { getClue, loadDiscoveredRecipes, saveDiscoveredRecipes, type Clue } from './notebook';
export { confirmTurn, computeTurn, getFee } from './turn';
export { dealHand } from './dealHand';
export { buildEndingSummary } from './endingSummary';
export { buildRumorTextRequest } from './rumorTextContext';

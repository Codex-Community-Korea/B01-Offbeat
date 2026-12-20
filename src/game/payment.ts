import { wrongPhase } from './devWarn';
import type { BalanceConfig, CardId, GameState } from '../shared';
import { dayStep, lastTurnIndex } from '../shared/recipes';
import { dealHand } from './dealHand';
import { isCollapsed } from './flow';
import { getFee } from './turn';

export function keepableCards(state: GameState, config: BalanceConfig): CardId[] {
  if (state.phase !== 'keep' || isCollapsed(state, config) || state.day === config.totalDays) return [];
  const used = Object.values(state.selection);
  const marketBanned = state.history.at(lastTurnIndex)?.recipeId === 'cursed_market';
  return state.hand.filter(id => !used.includes(id) && !(marketBanned && id === 'market'));
}

export function keepCard(state: GameState, id: CardId | null, config: BalanceConfig): GameState {
  if (state.phase !== 'keep') return wrongPhase(state, 'KEEP_CARD');
  if (isCollapsed(state, config) || state.day === config.totalDays || id === state.storedCard) return state;
  if (id !== null && !keepableCards(state, config).includes(id)) return state;
  return { ...state, storedCard: id };
}

export function pay(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'payment') return wrongPhase(state, 'PAY');
  if (isCollapsed(state, config)) return state;
  const fee = getFee(state, config);
  if (state.gold < fee) return { ...state, phase: 'ending', ending: 'bankruptcy' };
  const gold = state.gold - fee;
  if (state.day === config.totalDays) return { ...state, gold, phase: 'ending', ending: 'success' };

  // 보관 카드와 시장 금지를 먼저 새 손패에 반영하고, 금지만 해제한다.
  const tomorrow = { ...state, gold, day: state.day + dayStep };
  const hand = dealHand(tomorrow, config);
  return {
    ...tomorrow, hand, bannedPlaceToday: null, phase: 'select', clueStatus: 'loading',
    selection: { place: null, entity: null, property: null }, residentId: null, shopPurchases: [],
  };
}

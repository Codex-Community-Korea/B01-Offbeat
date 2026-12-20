import { wrongPhase } from './devWarn';
import type { BalanceConfig, GameState } from '../shared';
import { dayStep, lastTurnIndex } from '../shared/recipes';
import { dealHand } from './dealHand';
import { isCollapsed } from './flow';
import { getFee } from './turn';

export function pay(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'payment') return wrongPhase(state, 'PAY');
  if (isCollapsed(state, config)) return state;
  const fee = getFee(state, config);
  if (state.gold < fee) return { ...state, phase: 'ending', ending: 'bankruptcy' };
  const gold = state.gold - fee;
  if (state.day === config.totalDays) return { ...state, gold, phase: 'ending', ending: 'success' };

  // 새 손패에 시장 금지를 반영한 뒤 해제한다.
  const tomorrow = { ...state, gold, day: state.day + dayStep };
  const hand = dealHand(tomorrow, config);
  return {
    ...tomorrow, hand, bannedPlaceToday: null, phase: 'select', clueStatus: 'loading',
    selection: { place: null, entity: null, property: null }, residentId: null, shopPurchases: [],
  };
}

import { lastTurnIndex } from '../shared/recipes';
import { wrongPhase } from './devWarn';
import { defaultConfig, type BalanceConfig, type GameState } from '../shared';
import { createGame } from './createGame';
import { fillPendingDescriptions } from './notebook';

export function resolveDone(state: GameState, _config?: BalanceConfig): GameState {
  return state.phase === 'resolving' ? { ...state, phase: 'settlement' } : wrongPhase(state, 'RESOLVE_DONE');
}

export function isCollapsed(state: GameState, config: BalanceConfig): boolean {
  const result = state.history.at(lastTurnIndex);
  return (result?.riskAfter ?? state.risk) >= config.collapseRisk;
}

// 정산 연출 뒤에는 진행 이벤트 중 어느 것이 먼저 와도 붕괴가 우선이다.
function collapseAfterSettlement(state: GameState, config: BalanceConfig): GameState | null {
  if (state.phase !== 'settlement' || !isCollapsed(state, config)) return null;
  return { ...state, phase: 'ending', ending: 'collapse' };
}

export function openShop(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'settlement') return wrongPhase(state, 'OPEN_SHOP');
  const end = collapseAfterSettlement(state, config);
  if (end) return end;
  if (state.day === config.totalDays && config.skipDay7Shop) return state;
  return { ...state, phase: 'shop' };
}

export function skipShop(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'settlement') return wrongPhase(state, 'SKIP_SHOP');
  return collapseAfterSettlement(state, config) ?? { ...state, phase: 'payment' };
}

export function goPay(state: GameState, config: BalanceConfig): GameState {
  if (state.phase === 'settlement') return collapseAfterSettlement(state, config) ?? wrongPhase(state, 'GO_PAY');
  if (state.phase !== 'shop') return wrongPhase(state, 'GO_PAY');
  if (isCollapsed(state, config)) return state;
  return { ...state, phase: 'payment' };
}

export function backToShop(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'payment') return wrongPhase(state, 'BACK_TO_SHOP');
  if (isCollapsed(state, config) || (state.day === config.totalDays && config.skipDay7Shop)) return state;
  return { ...state, phase: 'shop' };
}

export function restart(
  state: GameState, runId: string, seed: number, config: BalanceConfig = defaultConfig,
): GameState {
  return createGame(seed, config, runId, fillPendingDescriptions(state.discoveredRecipes, state.history));
}

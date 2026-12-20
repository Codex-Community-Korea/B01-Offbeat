import { defaultConfig, type BalanceConfig, type GameState } from '../shared';
import { createGame } from './createGame';
import { fillPendingDescriptions } from './notebook';

export function resolveDone(state: GameState, _config?: BalanceConfig): GameState {
  return state.phase === 'resolving' ? { ...state, phase: 'settlement' } : state;
}

export function isCollapsed(state: GameState, config: BalanceConfig): boolean {
  const result = state.history.at(-1);
  return (result?.riskAfter ?? state.risk) >= config.collapseRisk;
}

// 정산 연출 뒤에는 네 가지 진행 이벤트 중 어느 것이 먼저 와도 붕괴가 우선이다.
function collapseAfterSettlement(state: GameState, config: BalanceConfig): GameState | null {
  if (state.phase !== 'settlement' || !isCollapsed(state, config)) return null;
  return { ...state, phase: 'ending', ending: 'collapse' };
}

export function openShop(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'settlement') return state;
  const end = collapseAfterSettlement(state, config);
  if (end) return end;
  if (state.day === config.totalDays && config.skipDay7Shop) return state;
  return { ...state, phase: 'shop' };
}

function enterKeep(state: GameState, config: BalanceConfig): GameState {
  const phase = state.day === config.totalDays ? 'payment' : 'keep';
  return { ...state, phase, storedCard: null };
}

export function skipShop(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'settlement') return state;
  return collapseAfterSettlement(state, config) ?? enterKeep(state, config);
}

export function goKeep(state: GameState, config: BalanceConfig): GameState {
  if (state.phase === 'settlement') return collapseAfterSettlement(state, config) ?? state;
  if (state.phase !== 'shop' || isCollapsed(state, config)) return state;
  return enterKeep(state, config);
}

export function goPay(state: GameState, config: BalanceConfig): GameState {
  if (state.phase === 'settlement') return collapseAfterSettlement(state, config) ?? state;
  if (state.phase !== 'keep' || isCollapsed(state, config)) return state;
  return { ...state, phase: 'payment' };
}

export function restart(
  state: GameState, runId: string, seed: number, config: BalanceConfig = defaultConfig,
): GameState {
  return createGame(seed, config, runId, fillPendingDescriptions(state.discoveredRecipes, state.history));
}

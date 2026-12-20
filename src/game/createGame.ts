import { wrongPhase } from './devWarn';
import { dealHand } from './dealHand';
import type { BalanceConfig, GameState } from '../shared';
import { initialEchoBought, startDay } from '../shared/fees';

export function createGame(
  seed: number,
  config: BalanceConfig,
  runId: string,
  discovered: GameState['discoveredRecipes'] = [],
): GameState {
  return {
    runId, seed, phase: 'title', day: startDay,
    gold: config.startGold, risk: config.startRisk,
    hand: [], selection: { place: null, entity: null, property: null },
    residentId: null, lastResidentId: null, activeRumors: [],
    ownedGoldenTongue: false, storedCard: null, bannedPlaceToday: null,
    echoPending: false, echoBought: initialEchoBought, shopPurchases: [],
    discoveredRecipes: discovered.map(entry => ({ ...entry })),
    clueStatus: 'loading', history: [], turnTexts: {}, ending: null,
  };
}

export function startGame(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'title') return wrongPhase(state, 'START');
  return { ...state, phase: 'select', clueStatus: 'loading', hand: dealHand(state, config) };
}

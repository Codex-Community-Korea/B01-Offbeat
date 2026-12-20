import { resolveDone, openShop, skipShop, goPay, backToShop, restart } from './flow';
import { buy } from './shop';
import { pay } from './payment';
import { confirmTurn } from './turn';
import type { BalanceConfig, GameEvent, GameState } from '../shared';
import { startGame } from './createGame';
import { selectCard, selectResident } from './selection';

export type ReduceResult = { state: GameState; reason?: string };

export function reduce(state: GameState, event: GameEvent, config: BalanceConfig): ReduceResult {
  switch (event.type) {
    case 'START':
      return { state: startGame(state, config) };
    case 'SELECT_CARD':
      return selectCard(state, event.id);
    case 'SELECT_RESIDENT':
      return selectResident(state, event.id);
    case 'CONFIRM':
      return { state: confirmTurn(state, config) };
    case 'RESOLVE_DONE':
      return { state: resolveDone(state) };
    case 'OPEN_SHOP':
      return { state: openShop(state, config) };
    case 'SKIP_SHOP':
      return { state: skipShop(state, config) };
    case 'BUY':
      return { state: buy(state, event.id, config, event.targetRumorId) };
    case 'GO_PAY':
      return { state: goPay(state, config) };
    case 'BACK_TO_SHOP':
      return { state: backToShop(state, config) };
    case 'PAY':
      return { state: pay(state, config) };
    case 'RESTART':
      return { state: restart(state, event.runId, event.seed, config) };
    default:
      event satisfies never;
      return { state };
  }
}

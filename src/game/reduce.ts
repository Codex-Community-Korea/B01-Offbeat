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
    case 'OPEN_SHOP':
    case 'SKIP_SHOP':
    case 'BUY':
    case 'GO_KEEP':
    case 'KEEP_CARD':
    case 'GO_PAY':
    case 'PAY':
    case 'RESTART':
      return { state };
    default:
      event satisfies never;
      return { state };
  }
}

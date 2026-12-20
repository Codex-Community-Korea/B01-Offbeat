import type { GameEvent, GameState } from '../shared';

export function devWarn(msg: string): void {
  if (import.meta.env?.DEV) console.warn(msg);
}

export function wrongPhase(state: GameState, event: GameEvent['type']): GameState {
  if (import.meta.env?.DEV) devWarn(`[RUMOR] phase=${state.phase}에서 ${event} 무시`);
  return state;
}

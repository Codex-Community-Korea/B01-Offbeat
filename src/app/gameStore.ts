import { useReducer } from 'react'
import { createGame, reduce, type GameEvent, type GameState } from './mockGame'

function gameReducer(state: GameState, event: GameEvent): GameState {
  return reduce(state, event).state
}

export function useGameStore() {
  return useReducer(gameReducer, undefined, createGame)
}

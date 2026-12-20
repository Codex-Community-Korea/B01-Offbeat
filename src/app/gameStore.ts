import { useEffect, useReducer } from 'react'
import { attachTurnText, createGame, reduce } from '../game'
import { makeRunId } from '../game/runId'
import { defaultConfig, type GameEvent, type GameState, type TurnText } from '../shared'
import { useRumorText } from '../ai/useRumorText'

export function newRun() {
  return { runId: makeRunId(), seed: crypto.getRandomValues(new Uint32Array(1))[0] }
}

type Action = GameEvent | { type: 'TEXT'; runId: string; day: number; text: TurnText }

export function gameReducer(state: GameState, event: Action) {
  if (event.type === 'TEXT') {
    if (state.phase !== 'resolving' || state.runId !== event.runId || state.day !== event.day) return state
    const saved = attachTurnText(state, event.runId, event.day, event.text)
    return reduce(saved, { type: 'RESOLVE_DONE' }, defaultConfig).state
  }
  return reduce(state, event, defaultConfig).state
}

export function useGameStore() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => {
    const { seed, runId } = newRun()
    return createGame(seed, defaultConfig, runId)
  })
  const text = useRumorText(state)
  const { phase, runId, day } = state
  useEffect(() => {
    if (phase === 'resolving' && text) dispatch({ type: 'TEXT', runId, day, text })
  }, [phase, runId, day, text])
  return [state, dispatch] as const
}

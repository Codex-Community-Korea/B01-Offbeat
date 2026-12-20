import { fillPendingDescriptions } from '../game/notebook'
import { useCallback, useEffect, useMemo, useReducer } from 'react'
import { attachTurnText, createGame, reduce } from '../game'
import { loadDiscovered, saveDiscovered } from '../game/persistence'
import { makeRunId } from './runId'
import { defaultConfig, type GameEvent, type GameState, type TurnText } from '../shared'
import { useRumorText } from '../ai/useRumorText'

export function newRun() {
  return { runId: makeRunId(), seed: crypto.getRandomValues(new Uint32Array(1))[0] }
}

type Action = GameEvent | { type: 'TEXT'; runId: string; day: number; text: TurnText }

export function gameReducer(state: GameState, event: Action) {
  if (event.type === 'TEXT') {
    if (event.runId !== state.runId || state.turnTexts[event.day] ||
        !state.history.some(turn => turn.day === event.day)) return state
    return attachTurnText(state, event.runId, event.day, event.text)
  }
  const next = reduce(state, event, defaultConfig).state
  // Settlement is ready as soon as the engine finishes. Text arrives independently.
  return next.phase === 'resolving'
    ? reduce(next, { type: 'RESOLVE_DONE' }, defaultConfig).state
    : next
}

export function notebookEntries(state: GameState) {
  return fillPendingDescriptions(state.discoveredRecipes, state.history)
}

function begin(state: GameState) {
  const discoveredRecipes = notebookEntries(state)
  state = { ...state, discoveredRecipes }
  return { state, startDiscovered: state.discoveredRecipes.map(entry => entry.id) }
}

function runReducer(run: ReturnType<typeof begin>, action: Action) {
  const state = gameReducer(run.state, action)
  if (state === run.state) return run
  return action.type === 'RESTART' ? begin(state) : { ...run, state }
}

export function useGameStore() {
  const [{ state, startDiscovered }, dispatch] = useReducer(runReducer, undefined, () => {
    const { seed, runId } = newRun()
    return begin(createGame(seed, defaultConfig, runId, loadDiscovered()))
  })
  const accept = useCallback((runId: string, day: number, text: TurnText) => {
    dispatch({ type: 'TEXT', runId, day, text })
  }, [])
  const text = useRumorText(state, accept)
  const notebook = useMemo(() => notebookEntries(state), [state.discoveredRecipes, state.history])
  useEffect(() => {
    saveDiscovered(notebook)
  }, [notebook])
  return { state, dispatch, text, startDiscovered, notebook }
}

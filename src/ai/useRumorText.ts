import { useMemo } from 'react'
import { buildRumorTextRequest } from '../game/rumorTextContext'
import type { GameState, TurnText } from '../shared/types'
import { requestRumorText } from './requestText'
import { useAiText } from './useAiText'

export function useRumorText(state: GameState): TurnText | null {
  const { runId, day, activeRumors, history, turnTexts } = state
  const turn = history.at(-1)
  const savedText = turnTexts[day]
  const request = useMemo(() => (
    !savedText && turn?.day === day ? buildRumorTextRequest(runId, turn, activeRumors) : null
  ), [runId, day, turn, activeRumors, savedText])

  const response = useAiText(request, requestRumorText)
  return savedText ?? response
}

import { useMemo } from 'react'
import { getClue, type Clue } from '../game'
import { isCardId, type ClueTextRequest } from '../shared/ai'
import type { GameState, TurnText } from '../shared/types'
import { getClueFallback } from './fallback'
import { requestClueText } from './requestText'
import { useAiText } from './useAiText'

type ClueText = { clueText: string; source: TurnText['source'] | 'loading' }

export function useClueText(state: GameState, clue?: Clue | null): ClueText | null {
  const { runId, day, phase } = state
  const candidate = phase === 'select' && clue === undefined ? getClue(state) : clue
  const { place, entity } = candidate || {}
  const request = useMemo((): ClueTextRequest | null => {
    if (phase !== 'select' || !isCardId('place', place) || !isCardId('entity', entity)) return null
    return { runId, day, requestId: runId + '-d' + day + '-clue', place, entity }
  }, [runId, day, phase, place, entity])
  const response = useAiText(request, requestClueText)

  if (phase !== 'select') return null
  if (!request) return { clueText: getClueFallback(null), source: 'fallback' }
  return response ?? { clueText: getClueFallback(request.place), source: 'loading' }
}

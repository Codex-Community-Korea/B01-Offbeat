import { useMemo } from 'react'
import { buildChronicleRequest } from '../game/chronicleContext'
import type { EndingSummary, GameState } from '../shared/types'
import { requestChronicleText } from './requestText'
import { useAiText } from './useAiText'

export function useChronicleText(state: GameState, summary: EndingSummary | null) {
  const request = useMemo(() => summary && buildChronicleRequest(state, summary), [state, summary])
  const response = useAiText(request, requestChronicleText)
  return {
    loading: request !== null && response === null,
    chronicle: response?.source === 'ai' ? response : null,
  }
}

import { useEffect, useMemo, useRef } from 'react'
import { buildRumorTextRequest } from '../game/rumorTextContext'
import type { GameState, TurnText } from '../shared/types'
import { getRumorFallback } from './fallback'
import { requestRumorText } from './requestText'
import { useAiText } from './useAiText'

type OnRumorTextResolved = (runId: string, day: number, text: TurnText) => void

// 반환값은 화면 표시용이다. 장부에는 onResolved로 받은 최종 문장만 저장한다.
export function useRumorText(state: GameState, onResolved?: OnRumorTextResolved): TurnText | null {
  const { runId, day, activeRumors, history, turnTexts } = state
  const turn = history.at(-1)
  const settledText = turn && turnTexts[turn.day]
  const request = useMemo(() => (
    turn && !settledText ? buildRumorTextRequest(runId, turn, activeRumors) : null
  ), [runId, turn, activeRumors, settledText])

  const response = useAiText(request, requestRumorText)
  const delivered = useRef<string | null>(null)
  useEffect(() => {
    if (!onResolved || !request || !response || response.requestId !== request.requestId
      || delivered.current === request.requestId) return
    delivered.current = request.requestId
    const { requestId: _requestId, ...text } = response
    onResolved(request.runId, request.day, text)
  }, [onResolved, request, response])

  if (turnTexts[day]) return turnTexts[day]
  if (!request || request.day !== day) return null
  if (response?.requestId !== request.requestId) return getRumorFallback(request)
  const { requestId: _requestId, ...text } = response
  return text
}

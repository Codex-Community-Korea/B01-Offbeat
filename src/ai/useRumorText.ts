import { useEffect, useMemo, useRef, useState } from 'react'
import { buildRumorTextRequest } from '../game/rumorTextContext'
import type { RumorTextRequest } from '../shared/ai'
import type { GameState, TurnText } from '../shared/types'
import { getRumorFallback } from './fallback'
import { requestRumorText } from './requestText'

type OnRumorTextResolved = (runId: string, day: number, text: TurnText) => void

type ResolvedRumorText = { runId: string; day: number; text: TurnText }

export function createRumorRequestTracker(load = requestRumorText) {
  let currentRun: { runId: string; requestedDays: Set<number> } | undefined

  return function track(runId: string, request: RumorTextRequest | null): Promise<ResolvedRumorText | null> | undefined {
    if (currentRun?.runId !== runId) currentRun = { runId, requestedDays: new Set() }
    const run = currentRun
    if (!request || request.runId !== runId || run.requestedDays.has(request.day)) return
    run.requestedDays.add(request.day)

    return load(request).then(response => {
      if (currentRun !== run || response.requestId !== request.requestId) return null
      const { requestId: _requestId, ...text } = response
      return { runId, day: request.day, text }
    })
  }
}

// 반환값은 화면 표시용이다. 장부에는 onResolved로 받은 최종 문장만 저장한다.
export function useRumorText(state: GameState, onResolved?: OnRumorTextResolved): TurnText | null {
  const { runId, day, activeRumors, history, turnTexts } = state
  const turn = history.at(-1)
  const settledText = turn && turnTexts[turn.day]
  const request = useMemo(() => (
    turn && !settledText ? buildRumorTextRequest(runId, turn, activeRumors) : null
  ), [runId, turn, activeRumors, settledText])

  const [track] = useState(createRumorRequestTracker)
  const [resolved, setResolved] = useState<ResolvedRumorText[]>([])
  const mounted = useRef(false)
  const delivered = useRef<{ runId: string; days: Set<number> }>({ runId, days: new Set() })

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    void track(runId, request)?.then(result => {
      if (!mounted.current || !result) return
      setResolved(previous => [...previous.filter(entry => entry.runId === result.runId), result])
    })
  }, [request, runId, track])

  useEffect(() => {
    if (!onResolved) return
    if (delivered.current.runId !== runId) delivered.current = { runId, days: new Set() }

    for (const result of resolved) {
      if (result.runId !== runId || delivered.current.days.has(result.day)) continue
      delivered.current.days.add(result.day)
      onResolved(result.runId, result.day, result.text)
    }
  }, [onResolved, resolved, runId])

  const receivedText = resolved.find(result => result.runId === runId && result.day === day)?.text
  return turnTexts[day] ?? receivedText ?? (request?.day === day ? getRumorFallback(request) : null)
}

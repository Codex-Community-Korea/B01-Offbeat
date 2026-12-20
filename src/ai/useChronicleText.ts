import { useEffect, useState } from 'react'
import { buildChronicleRequest } from '../game/chronicleContext'
import type { ChronicleRequest } from '../shared/chronicle'
import type { EndingSummary, GameState } from '../shared/types'
import { requestChronicleText } from './requestText'
import { useAiText } from './useAiText'

const FINAL_DIALOGUE_WAIT_MS = 1500

export function useChronicleText(state: GameState, summary: EndingSummary | null) {
  const [expiredRun, setExpiredRun] = useState<string>()
  const [snapshot, setSnapshot] = useState<{ runId: string; request: ChronicleRequest | null }>()
  const { runId, phase, history, turnTexts } = state
  const lastDay = history.at(-1)?.day
  const active = phase === 'ending' && summary !== null && lastDay !== undefined
  const frozen = snapshot?.runId === runId ? snapshot : undefined
  const waiting = active && !frozen && !turnTexts[lastDay] && expiredRun !== runId

  useEffect(() => {
    if (!waiting) return
    const timer = setTimeout(() => setExpiredRun(runId), FINAL_DIALOGUE_WAIT_MS)
    return () => clearTimeout(timer)
  }, [waiting, runId])

  useEffect(() => {
    if (!active || !summary || waiting || frozen) return
    const request = buildChronicleRequest(state, summary)
    setSnapshot(previous => previous?.runId === runId ? previous : { runId, request })
  }, [active, frozen, runId, state, summary, waiting])

  const request = active ? frozen?.request ?? null : null
  const response = useAiText(request, requestChronicleText)
  return {
    loading: active && (!frozen || (request !== null && response === null)),
    chronicle: response?.source === 'ai' ? response : null,
  }
}

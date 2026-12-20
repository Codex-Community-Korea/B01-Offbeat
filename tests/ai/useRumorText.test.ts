import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { createRumorRequestTracker, useRumorText } from '../../src/ai/useRumorText'
import { buildRumorTextRequest, confirmTurn } from '../../src/game'
import { v13, type GameState, type TurnText } from '../../src/shared'
import type { RumorTextResponse } from '../../src/shared/ai'
import { sampleState } from '../fixtures/sampleState'

const settled = confirmTurn({
  ...sampleState, residentId: 'merchant',
  selection: { place: 'forest', entity: 'gold', property: 'multiply' },
}, v13)

function renderDay(state: GameState) {
  function Screen() {
    const text = useRumorText(state)
    return createElement('p', null, text?.eventDescription, ' ', text?.source)
  }
  return renderToStaticMarkup(createElement(Screen))
}

const aiText: TurnText = {
  rumorTitle: '황금 나무', rumorText: '숲에 금이 돋아난대.', residentDialogue: '제법이구려.',
  eventDescription: '숲길이 금빛으로 물들었다.', source: 'ai',
}

it('확정일에는 기본 문장을 즉시 표시하고 현재 날짜에 저장된 문장을 우선한다', () => {
  expect(renderDay(sampleState)).not.toContain('fallback')
  expect(renderDay(settled)).toContain('fallback')
  expect(renderDay({ ...settled, day: 2, phase: 'select' })).not.toContain('fallback')

  const saved = { ...settled, turnTexts: { [settled.day]: aiText } }
  expect(renderDay(saved)).toContain(aiText.eventDescription)
})

it('다음 턴이 먼저 응답해도 이전 턴의 요청 당시 실행과 날짜를 유지한다', async () => {
  const runId = settled.runId
  const turn = settled.history[0]
  const first = buildRumorTextRequest(runId, turn, settled.activeRumors)!
  const second = buildRumorTextRequest(runId, { ...turn, day: 2 }, settled.activeRumors)!
  const pending = new Map<string, (response: RumorTextResponse) => void>()
  const load = vi.fn((request: typeof first) => new Promise<RumorTextResponse>(resolve => {
    pending.set(request.requestId, resolve)
  }))
  const track = createRumorRequestTracker(load)

  const firstResult = track(runId, first)
  expect(track(runId, first)).toBeUndefined()
  const secondResult = track(runId, second)
  pending.get(second.requestId)?.({ requestId: second.requestId, ...aiText })
  await expect(secondResult).resolves.toEqual({ runId, day: 2, text: aiText })

  pending.get(first.requestId)?.({ requestId: first.requestId, ...aiText })
  await expect(firstResult).resolves.toEqual({ runId, day: 1, text: aiText })
  expect(load).toHaveBeenCalledTimes(2)
})

it('다시 시작하면 이전 실행의 응답을 무시하고 요청 ID가 다른 응답도 버린다', async () => {
  const request = buildRumorTextRequest(settled.runId, settled.history[0], settled.activeRumors)!
  const load = vi.fn(async () => ({ requestId: request.requestId, ...aiText }))
  const track = createRumorRequestTracker(load)
  const stale = track(settled.runId, request)
  track('new-run', null)
  await expect(stale).resolves.toBeNull()

  const current = { ...request, runId: 'new-run', requestId: 'new-run-d1' }
  await expect(track('new-run', current)).resolves.toBeNull()
})

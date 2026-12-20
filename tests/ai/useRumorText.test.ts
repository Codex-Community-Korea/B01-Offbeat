import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import { requestRumorText } from '../../src/ai/requestText'
import { useAiText } from '../../src/ai/useAiText'
import { useRumorText } from '../../src/ai/useRumorText'
import { confirmTurn } from '../../src/game/turn'
import { v13, type GameState, type TurnText } from '../../src/shared'
import type { RumorTextResponse } from '../../src/shared/ai'
import { sampleState } from '../fixtures/sampleState'

vi.mock('../../src/ai/useAiText', () => ({ useAiText: vi.fn() }))
const client = vi.mocked(useAiText)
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

beforeEach(() => client.mockReset().mockReturnValue(null))

it('확정 전에는 요청하지 않고 확정한 턴의 기본 문장을 즉시 표시한다', () => {
  expect(renderDay(sampleState)).not.toContain('fallback')
  expect(client).toHaveBeenLastCalledWith(null, requestRumorText)
  expect(renderDay(settled)).toContain('fallback')
  expect(client).toHaveBeenLastCalledWith(expect.objectContaining({
    requestId: `${settled.runId}-d${settled.day}`, recipeId: 'golden_tree',
  }), requestRumorText)
})

it('현재 요청의 응답만 화면에 보여 주고, 저장된 문장은 다시 요청하지 않는다', () => {
  const response: RumorTextResponse = { ...aiText, requestId: `${settled.runId}-d${settled.day}` }
  client.mockReturnValue(response)
  expect(renderDay(settled)).toContain(aiText.eventDescription)
  expect(renderDay({ ...settled, runId: 'new-run' })).not.toContain(aiText.eventDescription)
  expect(renderDay({ ...settled, day: 2, phase: 'select' })).not.toContain(aiText.eventDescription)

  const saved = { ...settled, turnTexts: { [settled.day]: aiText } }
  expect(renderDay(saved)).toContain(aiText.eventDescription)
  expect(client).toHaveBeenLastCalledWith(null, requestRumorText)
})

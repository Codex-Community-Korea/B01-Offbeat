import { afterEach, expect, test, vi } from 'vitest'
import { buildRumorTextRequest, reduce } from '../../src/game'
import { getClueFallback, getRumorFallback } from '../../src/ai/fallback'
import { requestClueText, requestRumorText } from '../../src/ai/requestText'
import { v13 } from '../../src/shared'
import { sampleState } from '../fixtures/sampleState'

const state = reduce({
  ...sampleState,
  selection: { place: 'forest', entity: 'gold', property: 'multiply' },
  residentId: 'merchant',
}, { type: 'CONFIRM' }, v13).state

const turn = state.history[0]
const request = buildRumorTextRequest(state.runId, turn, state.activeRumors)!

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('정산이 확정한 카드, 수익 등급과 위험 변화로 소문을 요청한다', () => {
  expect(request).toMatchObject({
    runId: state.runId,
    day: turn.day,
    requestId: state.runId + '-d' + turn.day,
    cards: turn.cards,
    recipeId: turn.recipeId,
    residentId: turn.residentId,
    risk: turn.riskAfter,
    todayResult: { income: 'high', riskChange: 'up' },
    activeRecipeIds: ['golden_tree'],
  })
  expect(request.effectSummary).toMatch(/황금을 팔았다/)
})

test('수익 등급은 당일 납부액, 위험 변화는 정산 전후 값으로 분류한다', () => {
  const nearLimit = {
    ...turn, riskBefore: 100, riskAfter: 100, riskDelta: 5, totalIncome: turn.fee,
  }
  expect(buildRumorTextRequest(state.runId, nearLimit, [])?.todayResult)
    .toEqual({ income: 'normal', riskChange: 'same' })
  expect(buildRumorTextRequest(state.runId, {
    ...nearLimit, riskAfter: 80, totalIncome: turn.fee - 1,
  }, [])?.todayResult).toEqual({ income: 'low', riskChange: 'down' })
})

test('요청 ID가 일치하는 정상 응답을 반환하고 다른 요청의 응답은 폴백으로 교체한다', async () => {
  const ai = { ...getRumorFallback(request), requestId: request.requestId, source: 'ai' }
  const fetch = vi.fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json(ai))
    .mockResolvedValueOnce(Response.json({ ...ai, requestId: 'previous-run-d1' }))
  vi.stubGlobal('fetch', fetch)

  await expect(requestRumorText(request)).resolves.toEqual(ai)
  expect(fetch).toHaveBeenCalledWith('/api/rumor-text', expect.objectContaining({
    method: 'POST', body: JSON.stringify(request),
  }))
  await expect(requestRumorText(request)).resolves.toEqual({
    ...getRumorFallback(request), requestId: request.requestId,
  })
})

test('HTTP 오류와 JSON 파싱 오류에서 각각 로컬 폴백을 반환한다', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response('invalid JSON')))
  await expect(requestRumorText(request)).resolves.toMatchObject({ source: 'fallback' })
  await expect(requestClueText({
    runId: request.runId, day: request.day, requestId: request.requestId + '-clue',
    place: 'forest', entity: 'gold',
  })).resolves.toMatchObject({ clueText: '오늘 손패에 숲의 소문이 숨어 있습니다.', source: 'fallback' })
})

test.each(['황금이 １２개 열렸소.', '사람들이 술렁인다더라더라.', '가'.repeat(51)])(
  '수치, 어미 오류, 글자 수 초과가 있는 대사는 전체 폴백으로 교체한다', async residentDialogue => {
    const fallback = getRumorFallback(request)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      ...fallback, requestId: request.requestId, residentDialogue, source: 'ai',
    })))
    await expect(requestRumorText(request)).resolves.toEqual({ requestId: request.requestId, ...fallback })
  },
)

test('4초에 진행 중인 요청을 중단하고 로컬 폴백을 반환한다', async () => {
  vi.useFakeTimers()
  let signal: AbortSignal | null | undefined
  vi.stubGlobal('fetch', vi.fn<typeof globalThis.fetch>((_url, options) => {
    signal = options?.signal
    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => reject(signal?.reason), { once: true })
    })
  }))

  const result = requestRumorText(request)
  await vi.advanceTimersByTimeAsync(3999)
  expect(signal?.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(signal?.aborted).toBe(true)
  await expect(result).resolves.toEqual({ requestId: request.requestId, ...getRumorFallback(request) })
})

const wellClue = { runId: 'clue-run', day: 2, requestId: 'clue-run-d2-clue', place: 'well', entity: 'water' } as const

test('대상 이름이 장소에 포함돼 있어도 장소만 공개한 단서는 허용한다', async () => {
  const response = { requestId: wellClue.requestId, clueText: '우물 깊은 곳에서 맑은 것이 찰랑인대.', source: 'ai' }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(response)))
  await expect(requestClueText(wellClue)).resolves.toEqual(response)
})

test.each([
  ['우물 깊은 곳에 맑은 물이 고인대.', 'ai'],
  ['우물 가까이에 치 유의 흔적이 보인대.', 'ai'],
  ['우물에 신성한 우물이라는 이름이 붙었대.', 'ai'],
  ['맑은 것이 어디선가 찰랑인대.', 'ai'],
  ['우물에서 물이 보인대.', 'fallback'],
])('정답 단어를 담았거나 형식에 어긋난 응답은 로컬 장소 단서로 교체한다', async (clueText, source) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ requestId: wellClue.requestId, clueText, source })))
  await expect(requestClueText(wellClue)).resolves.toEqual({
    requestId: wellClue.requestId, clueText: '오늘 손패에 우물의 소문이 숨어 있습니다.', source: 'fallback',
  })
})

test.each([
  ['우물에서 물이 솟는대.', 'fallback'],
  ['우물에서 치 유가 시작된대.', 'fallback'],
  ['광산에서 맑은 것이 솟는대.', 'fallback'],
  ['우물에서 맑은 것이 솟는대.', 'ai'],
])('단서 공개 범위 %s', async (clueText, source) => {
  const input = { ...request, requestId: request.requestId + '-clue', place: 'well', entity: 'water' } as const
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ requestId: input.requestId, source: 'ai', clueText })))
  expect(await requestClueText(input)).toMatchObject({
    source, clueText: source === 'ai' ? clueText : getClueFallback('well'),
  })
})

test('중단을 무시한 단서 응답도 제한 시간이 지나면 버린다', async () => {
  vi.useFakeTimers()
  const input = { ...request, requestId: request.requestId + '-clue', place: 'forest', entity: 'gold' } as const
  vi.stubGlobal('fetch', vi.fn(async () => {
    await new Promise(resolve => setTimeout(resolve, 4100))
    return Response.json({ requestId: input.requestId, source: 'ai', clueText: '숲에 빛나는 무언가가 자란대.' })
  }))
  const response = requestClueText(input)
  await vi.advanceTimersByTimeAsync(4100)
  expect(await response).toMatchObject({ source: 'fallback', clueText: getClueFallback('forest') })
})

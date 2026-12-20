import { afterEach, expect, it, vi } from 'vitest'
import { handleAiRequest } from '../../server/ai/routes'
import { requestChronicleText } from '../../src/ai/requestText'
import { buildChronicleRequest } from '../../src/game/chronicleContext'
import { attachTurnText, buildEndingSummary, confirmTurn } from '../../src/game'
import { recipes, v13, type GameState, type RecipeId, type ResidentId, type TurnResult } from '../../src/shared'
import { buildChronicleEvents, chronicleTitles } from '../../src/shared/chronicleEvents'
import { chronicleMaxBytes, renderChroniclePlan, type ChronicleRequest } from '../../src/shared/chronicle'
import { makeSelectState, settleAndAdvance } from '../helpers/baselineRunner'
import { sampleState } from '../fixtures/sampleState'

const choices = [
  ['golden_tree', 'merchant'], ['gold_eater', 'priest'], ['infinite_crystal', 'merchant'],
  ['golden_tree', 'merchant'], ['sacred_well', 'priest'], ['tree_of_time', 'merchant'], ['infinite_crystal', 'priest'],
] as const

function play(state: GameState, [place, entity, property]: readonly [string, string, string], resident: ResidentId) {
  const cards = { place, entity, property } as TurnResult['cards']
  const selected = makeSelectState(state.day, state.gold, state.risk, state.activeRumors, state, cards, resident)
  const confirmed = confirmTurn(selected, v13)
  return settleAndAdvance(attachTurnText(confirmed, state.runId, state.day, {
    source: 'ai', rumorTitle: '소문의 자취', rumorText: '변화가 찾아왔대.',
    eventDescription: '마을에 소문이 번졌다.', residentDialogue: '모두 장부를 살피시오.',
  }))
}

const game = (ending: 'success' | 'bankruptcy' | 'collapse') => {
  let state = { ...sampleState, runId: 'chronicle-' + ending }
  if (ending === 'success') {
    for (const [id, resident] of choices) state = play(state, recipes[id].cards, resident)
  } else if (ending === 'bankruptcy') {
    while (!state.ending) state = play(state, ['forest', 'water', 'heal'], 'merchant')
  } else {
    state = play({ ...state, risk: 90 }, recipes.golden_tree.cards, 'merchant')
  }
  expect(state.ending).toBe(ending)
  return state
}

function input(ending: 'success' | 'bankruptcy' | 'collapse'): ChronicleRequest {
  const state = game(ending)
  const summary = buildEndingSummary(state, [] as RecipeId[])!
  const request = buildChronicleRequest({ ...state, history: [...state.history].reverse() }, summary)
  if (!request) throw new Error('실제 게임 기록에서 연대기 요청을 만들 수 없습니다.')
  return request
}

function generated(request: ChronicleRequest) {
  const events = buildChronicleEvents(request.facts)
  const included = new Set(events.filter(event => event.required).map(event => event.id))
  for (const event of events) {
    const length = events.filter(item => included.has(item.id)).map(item => item.sentence).join(' ').length
    if (length >= 300 && included.size >= 3) break
    included.add(event.id)
  }
  const ids = events.filter(event => included.has(event.id)).map(event => event.id)
  const size = Math.ceil(ids.length / 3)
  const groups = [ids.slice(0, size), ids.slice(size, size * 2), ids.slice(size * 2)]
  return { title: chronicleTitles(request.facts.ending)[0], paragraphs: groups }
}

function model(output: unknown) {
  return Response.json({ status: 'completed', output: [
    { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(output) }] },
  ] })
}

function post(data: unknown) {
  return new Request('http://localhost/api/chronicle-text', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

it.each(['success', 'bankruptcy', 'collapse'] as const)('실제 %s 엔딩의 일별 기록을 날짜순으로 전달한다', async ending => {
  const request = input(ending)
  vi.spyOn(console, 'info').mockImplementation(() => {})
  const plan = generated(request)
  const text = renderChroniclePlan(plan, request.facts)?.text
  expect(text).toBeDefined()
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(model(plan))
  vi.stubGlobal('fetch', fetchMock)
  const response = await handleAiRequest(post(request), 'chronicle-text', 'mock-key')
  expect(await response.json()).toEqual({ runId: request.runId, requestId: request.requestId, source: 'ai', plan, ...text })
  const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
  const { facts, events } = JSON.parse(payload.input)
  expect(facts).toEqual(request.facts)
  expect(events[0]).toMatchObject({ id: 'D1-E01', day: 1, type: 'rumor_spread', confirmed: true })
  expect(console.info).toHaveBeenCalledWith('AI chronicle outcome', expect.objectContaining({ source: 'ai', attempted: true, durationMs: expect.any(Number) }))
  expect(facts.days.map((day: {day: number}) => day.day)).toEqual(
    Array.from({ length: facts.daysPlayed }, (_, index) => index + 1),
  )
  expect(facts.days[0]).toMatchObject({ residentId: 'merchant', text: { residentDialogue: '모두 장부를 살피시오.' } })
  expect(payload.text.format.schema.properties.paragraphs).toMatchObject({ type: 'array', minItems: 3, maxItems: 5 })
  if (ending === 'success') expect(facts).toMatchObject({ daysPlayed: 7, finalGold: 4899, bestProduction: 2560, counts: { sacred_well: 1 } })
  if (ending === 'bankruptcy') expect(facts).toMatchObject({ finalGold: 110, daysPlayed: 4, bestProduction: null })
  if (ending === 'collapse') expect(facts).toMatchObject({ finalRisk: 100, counts: { golden_tree: 1 } })
})

it.each([
  ['자유 서술', { paragraphs: [['상인은 마을의 황금을 독차지하려 했다.'], ['D1-E03'], ['D1-E04']] }],
  ['미확인 사건', { paragraphs: [['D1-E01', 'D3-E02'], ['D1-E03'], ['D1-E04']] }],
  ['날짜 순서와 중복', { paragraphs: [['D1-E03'], ['D1-E01'], ['D1-E03', 'D1-E04']] }],
  ['임의 제목', { title: '상인의 숨겨진 욕심' }],
] as const)('%s 응답은 폴백으로 처리한다', async (_kind, invalid) => {
  const request = input('collapse')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(model({ ...generated(request), ...invalid })))
  expect(await (await handleAiRequest(post(request), 'chronicle-text', 'mock-key')).json()).toEqual({
    runId: request.runId, requestId: request.requestId, source: 'fallback',
  })
})

it('엔딩에서 수집한 마지막 대사를 정확히 인용하고 누락 때는 기존 기본 대사를 사용한다', () => {
  const state = game('collapse')
  const summary = buildEndingSummary(state, [])!
  const withText = buildChronicleRequest(state, summary)!
  const withoutText = buildChronicleRequest({ ...state, turnTexts: {} }, summary)!
  expect(buildChronicleEvents(withText.facts).find(event => event.type === 'dialogue')?.sentence)
    .toContain(state.turnTexts[state.day].residentDialogue)
  expect(withoutText.facts.days[0].text?.source).toBe('fallback')
  expect(buildChronicleEvents(withoutText.facts).find(event => event.type === 'dialogue')?.sentence)
    .toContain(withoutText.facts.days[0].text?.residentDialogue)
  expect(state.turnTexts[state.day].source).toBe('ai')
})

it('브라우저는 서버가 보내는 자유 문장 대신 확인한 사건으로 본문을 조립한다', async () => {
  const request = input('collapse')
  const plan = generated(request)
  const text = renderChroniclePlan(plan, request.facts)!.text
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    runId: request.runId, requestId: request.requestId, source: 'ai', plan,
    title: '확인되지 않은 제목', paragraphs: ['상인은 마을의 황금을 독차지하려 했다.'],
  })))
  await expect(requestChronicleText(request)).resolves.toMatchObject({ source: 'ai', ...text })
})

it('키 없음, 잘못된 기록, 초과 크기에서는 모델을 호출하지 않는다', async () => {
  const request = input('collapse')
  vi.spyOn(console, 'info').mockImplementation(() => {})
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  expect(await (await handleAiRequest(post(request), 'chronicle-text')).json()).toMatchObject({ source: 'fallback' })
  expect((await handleAiRequest(post({ ...request, facts: { ...request.facts, finalRisk: 99 } }), 'chronicle-text', 'key')).status).toBe(400)
  expect((await handleAiRequest(post({ ...request, extra: 'x'.repeat(chronicleMaxBytes) }), 'chronicle-text', 'key')).status).toBe(413)
  expect(fetchMock).not.toHaveBeenCalled()
})

it('브라우저는 이전 실행의 응답, HTTP 오류, 타임아웃을 폴백으로 바꾼다', async () => {
  const request = input('collapse')
  const mockFetch = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ requestId: request.requestId, runId: 'previous', source: 'ai', plan: generated(request) }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true })
    }))
  vi.stubGlobal('fetch', mockFetch)
  await expect(requestChronicleText(request)).resolves.toMatchObject({ source: 'fallback' })
  await expect(requestChronicleText(request)).resolves.toMatchObject({ source: 'fallback' })

  vi.useFakeTimers()
  const pending = requestChronicleText(request)
  await vi.advanceTimersByTimeAsync(9000)
  await expect(pending).resolves.toMatchObject({ source: 'fallback' })
})

it('7일차 과다 선택과 결말 누락을 보정하고 실제 사건과 AI 제목을 유지한다', async () => {
  const request = input('success')
  const events = buildChronicleEvents(request.facts)
  const ids = events.slice(0, -1).map(e => e.id)
  const title = chronicleTitles('success')[1]
  const paragraphs = [ids.slice(0, 6), ids.slice(6, 12), ids.slice(12, 18), ids.slice(18)]
  expect(renderChroniclePlan({ title, paragraphs }, request.facts)).toBeNull()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(model({ title, paragraphs })))
  const response = await handleAiRequest(post(request), 'chronicle-text', 'mock-key')
  const result = await response.json()
  expect(result).toMatchObject({ source: 'ai', title })
  expect(renderChroniclePlan(result.plan, request.facts)?.text.paragraphs).toEqual(result.paragraphs)
  expect(result.paragraphs.at(-1)).toContain(events.at(-1)!.sentence)
})

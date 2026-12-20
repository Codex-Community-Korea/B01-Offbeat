import { afterEach, expect, it, vi } from 'vitest'
import { handleAiRequest } from '../../server/ai/routes'
import { requestChronicleText } from '../../src/ai/requestText'
import { buildChronicleRequest } from '../../src/game/chronicleContext'
import { attachTurnText, buildEndingSummary, confirmTurn } from '../../src/game'
import { recipes, v13, type GameState, type RecipeId, type ResidentId, type TurnResult } from '../../src/shared'
import { chronicleMaxBytes, type ChronicleRequest } from '../../src/shared/chronicle'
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

const paragraphs = [
  '처음 고른 카드가 소문이 되어 마을에 전해졌다. 상인은 그날 장부를 살피며 무엇을 얻었고 무엇이 불안의 씨앗이 되었는지를 헤아렸다. 마을에 번진 말과 장부에 남은 결과는 저마다 다른 무게를 지녔다.',
  '길게 울려 퍼진 이야기는 시간이 지나도 처음과 같은 얼굴을 하고 있지 않았다. 기록된 수익과 마을의 의심을 함께 돌아보니, 손에 쥔 몫만으로는 그날 마을의 변화를 다 설명할 수 없었다.',
  '이 기록에는 그때 실제로 고른 카드와 마을에 남은 결과를 이어 적었다. 마을이 맞이한 결말은 장부의 마지막 칸에 남았다. 다시 읽어도 지나온 선택의 무게는 첫 장을 열었을 때와 같지 않았다.',
]

const endingLine = {
  success: ' 마침내 모든 납부를 마친 뒤 마을을 떠났다.',
  bankruptcy: ' 끝내 납부액을 마련하지 못해 파산했다.',
  collapse: ' 의심이 한계에 닿자 마을은 무너졌다.',
} as const

function generated(ending: keyof typeof endingLine) {
  return { title: '마을에 남은 이야기', paragraphs: [...paragraphs.slice(0, 2), paragraphs[2] + endingLine[ending]] }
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
  const text = generated(ending)
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(model(text))
  vi.stubGlobal('fetch', fetchMock)
  const response = await handleAiRequest(post(request), 'chronicle-text', 'mock-key')
  expect(await response.json()).toEqual({ runId: request.runId, requestId: request.requestId, source: 'ai', ...text })
  const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
  const facts = JSON.parse(payload.input)
  expect(facts).toMatchObject(request.facts)
  expect(facts.days.map((day: {day: number}) => day.day)).toEqual(
    Array.from({ length: facts.daysPlayed }, (_, index) => index + 1),
  )
  expect(facts.days[0]).toMatchObject({ residentName: '상인', text: { residentDialogue: '모두 장부를 살피시오.' } })
  expect(payload.text.format.schema.properties.paragraphs).toMatchObject({ type: 'array', minItems: 3, maxItems: 5 })
  if (ending === 'success') expect(facts).toMatchObject({ daysPlayed: 7, finalGold: 4899, bestProduction: 2560, counts: { sacred_well: 1 } })
  if (ending === 'bankruptcy') expect(facts).toMatchObject({ finalGold: 110, daysPlayed: 4, bestProduction: null })
  if (ending === 'collapse') expect(facts).toMatchObject({ finalRisk: 100, counts: { golden_tree: 1 } })
})

it.each([
  { title: '사제가 찾아온 날' },
  { title: '무한 수정의 등장' },
  { title: '가'.repeat(21) },
  { paragraphs: ['가'.repeat(241), ...paragraphs.slice(1)] },
  { paragraphs: ['한 문단에 끝난 이야기'] },
])('기록에 없는 주민·소문과 규격 위반 응답은 폴백으로 처리한다', async invalid => {
  const request = input('collapse')
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(model({ ...generated('collapse'), ...invalid })))
  expect(await (await handleAiRequest(post(request), 'chronicle-text', 'mock-key')).json()).toEqual({
    runId: request.runId, requestId: request.requestId, source: 'fallback',
  })
})

it('키 없음, 잘못된 기록, 초과 크기에서는 모델을 호출하지 않는다', async () => {
  const request = input('collapse')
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
    .mockResolvedValueOnce(Response.json({ requestId: request.requestId, runId: 'previous', source: 'ai', ...generated('collapse') }))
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

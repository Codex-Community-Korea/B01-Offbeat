import { validateRumorTextRequest } from '../../src/shared/ai'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { handleAiRequest } from '../../server/ai/routes.ts'
import { getClueFallback, getRumorFallback } from '../../src/ai/fallback.ts'

const rumor = {
  runId: 'r_test',
  day: 3,
  requestId: 'r_test-d3',
  cards: { place: 'mine', entity: 'gem', property: 'duplicate' },
  recipeId: 'infinite_crystal',
  residentId: 'priest',
  risk: 70,
  todayResult: { income: 'high', riskChange: 'up' },
  activeRecipeIds: ['golden_tree', 'gold_eater'],
  effectSummary: '보석의 값이 크게 뛰고 마을이 불안해한다',
} as const

const clue = { runId: 'r_test', day: 3, requestId: 'r_test-d3-clue', place: 'well', entity: 'water' }
const modelRumor = {
  rumorTitle: '푸른 돌의 메아리',
  rumorText: '푸른 수정에 보석을 비추면 상인들이 값을 더 부른대.',
  residentDialogue: '풍요 속에서도 이웃의 수군거림을 살피시오.',
  eventDescription: '광산 입구에서 주민들이 서로 눈치를 살폈다.',
}

function request(body: unknown, route = 'rumor-text') {
  return new Request(`http://localhost/api/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function modelResponse(output: object) {
  return Response.json({
    status: 'completed',
    output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(output) }] }],
  })
}

beforeEach(() => vi.spyOn(console, 'warn').mockImplementation(() => {}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('Responses API에 스키마를 보내고 특수 소문 제목은 게임 이름으로 유지한다', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(modelResponse(modelRumor))
  vi.stubGlobal('fetch', fetchMock)
  const response = await handleAiRequest(request(rumor), 'rumor-text', 'mock-key')

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({
    ...modelRumor, rumorTitle: '무한 수정', requestId: rumor.requestId, source: 'ai',
  })
  const [url, options] = fetchMock.mock.calls[0]
  expect(url).toBe('https://api.openai.com/v1/responses')
  const payload = JSON.parse(String(options?.body))
  expect(payload).toMatchObject({
    model: 'gpt-5.4-mini',
    reasoning: { effort: 'none' },
    store: false,
    text: { format: { type: 'json_schema', strict: true, schema: { required: Object.keys(modelRumor) } } },
  })
  expect(JSON.parse(payload.input).mood).toContain('불안')
})

test.each([
  { residentDialogue: '골드 12개를 받았소.' },
  { rumorText: '가'.repeat(71) },
  { eventDescription: '' },
])('소문 필드 하나가 규격에 어긋나면 전부 폴백으로 바꾼다', async invalid => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(modelResponse({ ...modelRumor, ...invalid })))
  const response = await handleAiRequest(request(rumor), 'rumor-text', 'mock-key')
  expect(await response.json()).toEqual({ requestId: rumor.requestId, ...getRumorFallback(rumor) })
})

test('키가 없으면 API 호출 없이 폴백을 반환하고, 시간이 지나면 대기 중인 호출을 중단한다', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockImplementation((_url, options) => new Promise((_resolve, reject) => {
    const signal = options?.signal
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  vi.stubGlobal('fetch', fetchMock)
  const noKey = await handleAiRequest(request(rumor), 'rumor-text')
  expect(await noKey.json()).toMatchObject({ source: 'fallback' })
  expect(fetchMock).not.toHaveBeenCalled()

  const abort = new AbortController()
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(abort.signal)
  const pending = handleAiRequest(request(rumor), 'rumor-text', 'mock-key')
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
  abort.abort()
  expect(timeout).toHaveBeenCalledWith(3000)
  expect(await (await pending).json()).toMatchObject({ source: 'fallback' })
  expect(console.warn).toHaveBeenCalledWith('AI text fallback', {
    route: 'rumor-text', requestId: rumor.requestId, reason: 'timeout',
  })
})

test.each([
  [429, { error: { code: 'rate_limit_exceeded' } }],
  [200, { status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal' }] }] }],
])('요청 제한이나 모델 거절 시 재시도 없이 폴백을 반환한다', async (status, body) => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(body, { status }))
  vi.stubGlobal('fetch', fetchMock)
  const response = await handleAiRequest(request(rumor), 'rumor-text', 'mock-key')
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ source: 'fallback' })
  expect(fetchMock).toHaveBeenCalledOnce()
  expect(console.warn).toHaveBeenCalledWith('AI text fallback', {
    route: 'rumor-text',
    requestId: rumor.requestId,
    ...(status === 429 ? { reason: 'upstream_http', status } : { reason: 'invalid_response' }),
  })
})

test.each([
  ['우물 깊은 곳에서 맑은 것이 찰랑인대.', 'ai'],
  ['우물에서 맑은 물이 찰랑인대.', 'fallback'],
  ['바닥에서 투명한 것이 찰랑인대.', 'fallback'],
])('단서는 장소를 공개하고 대상 카드명은 숨긴다', async (clueText, source) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(modelResponse({ clueText })))
  const response = await handleAiRequest(request(clue, 'clue-text'), 'clue-text', 'mock-key')
  expect(await response.json()).toEqual({
    requestId: clue.requestId, clueText: source === 'ai' ? clueText : getClueFallback('well'), source,
  })
})

test('잘못된 ID와 UTF-8 기준 2KB 초과 요청은 유료 호출 전에 거절한다', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  const invalid = await handleAiRequest(
    request({ ...rumor, cards: { ...rumor.cards, place: 'constructor' } }), 'rumor-text', 'mock-key',
  )
  const tooBig = await handleAiRequest(
    request({ ...rumor, effectSummary: '가'.repeat(700) }), 'rumor-text', 'mock-key',
  )
  expect(invalid.status).toBe(400)
  expect(tooBig.status).toBe(413)
  expect(fetchMock).not.toHaveBeenCalled()
})

test('소문과 단서가 호출 한도를 공유하고 시간이 지나면 OpenAI 호출을 재개한다', async () => {
  vi.resetModules()
  const { handleAiRequest: freshHandler } = await import('../../server/ai/routes.ts')
  const clock = vi.spyOn(Date, 'now').mockReturnValue(100_000)
  const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
    const { text: { format: { name } } } = JSON.parse(String(init?.body))
    return modelResponse(name === 'clue_text' ? { clueText: '우물 깊은 곳에서 맑은 것이 찰랑인대.' } : modelRumor)
  })
  vi.stubGlobal('fetch', fetchMock)

  for (let index = 0; index < 30; index++) {
    expect((await freshHandler(request(rumor), 'rumor-text', 'mock-key')).status).toBe(200)
    expect((await freshHandler(request(clue, 'clue-text'), 'clue-text', 'mock-key')).status).toBe(200)
  }
  const limited = await freshHandler(request(rumor), 'rumor-text', 'mock-key')
  expect(limited.status).toBe(429)
  expect(limited.headers.get('Retry-After')).toBe('60')
  expect(fetchMock).toHaveBeenCalledTimes(60)
  expect((await freshHandler(request(rumor), 'rumor-text')).status).toBe(200)

  clock.mockReturnValue(160_000)
  expect((await freshHandler(request(clue, 'clue-text'), 'clue-text', 'mock-key')).status).toBe(200)
  expect(fetchMock).toHaveBeenCalledTimes(61)
})

const bytes = (input: unknown) => new TextEncoder().encode(JSON.stringify(input)).byteLength
const exact = rumor.effectSummary + 'a'.repeat(2048 - bytes(rumor))

test.each([
  [true, {}], [true, { day: 7, requestId: 'r_test-d7', risk: 100 }],
  [true, { risk: 0, activeRecipeIds: [], recipeId: 'generic' }],
  [false, { todayResult: undefined }], [false, { todayResult: { income: 'low', riskChange: 'bad' } }],
  [false, { risk: 10.5 }], [false, { risk: -1 }], [false, { risk: 101 }],
  [false, { day: 0, requestId: 'r_test-d0' }], [false, { day: 8, requestId: 'r_test-d8' }],
  [false, { day: 1.5, requestId: 'r_test-d1.5' }], [false, { effectSummary: '' }], [false, { effectSummary: '  ' }], [false, { activeRecipeIds: ['cursed_market'] }],
  [false, { requestId: 'other-d1' }], [false, { runId: 'a b', requestId: 'a b-d1' }],
  [false, { residentId: 'unknown' }], [false, { cards: { ...rumor.cards, entity: 'tower' } }],
  [false, { activeRecipeIds: ['tree_of_time'] }], [false, { activeRecipeIds: ['generic'] }],
  [true, { effectSummary: exact }], [false, { effectSummary: exact + 'a' }],
] as const)('공통 검사와 소문 라우트의 허용 여부가 같다 %#', async (accepted, patch) => {
  const input = { ...rumor, ...patch }
  const response = await handleAiRequest(request(input), 'rumor-text')
  expect(validateRumorTextRequest(input).length === 0).toBe(accepted)
  expect(response.status).toBe(accepted ? 200 : bytes(input) > 2048 ? 413 : 400)
})

test.each([[69, '보석 판매가 이어졌다.'], [70, '불안한 눈빛'], [100, '의심은 한계']] as const)(
  '위험도 %s에서 실제 분위기를 보완하되 대사와 글자 수를 보존한다', async (risk, scene) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(modelResponse({
      ...modelRumor, eventDescription: '보석 판매가 이어졌다.',
    })))
    const response = await handleAiRequest(request({ ...rumor, risk }), 'rumor-text', 'mock-key')
    const result = await response.json()
    expect(result).toMatchObject({ source: 'ai', residentDialogue: modelRumor.residentDialogue })
    expect(result.eventDescription).toContain(scene)
    expect([...result.eventDescription].length).toBeLessThanOrEqual(60)
    if (risk === 69) expect(result.eventDescription).toBe(scene)
  },
)

import { entities, getClueFallback, getRumorFallback, places, properties, reactions, special } from '../../src/ai/fallback.ts'
import { isValidAiText } from '../../src/ai/textValidation.ts'
import { generateText, type TextFailure } from './openai.ts'
import { reserveAiCall } from './rateLimit.ts'
import { cluePrompt, rumorPrompt } from './prompts.ts'

const MAX_BODY_BYTES = 2048
const rumorLimits = { rumorTitle: 16, rumorText: 70, residentDialogue: 50, eventDescription: 60 } as const
const propertyNames: Record<keyof typeof properties, string> = {
  multiply: '증식', greed: '탐욕', duplicate: '복제', heal: '치유', curse: '저주',
}

type Route = 'rumor-text' | 'clue-text'
type Input = Parameters<typeof getRumorFallback>[0]
type RumorText = Omit<ReturnType<typeof getRumorFallback>, 'source'>
type RecipeId = Input['recipeId']

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasKey<T extends object>(value: unknown, options: T): value is Extract<keyof T, string> {
  return typeof value === 'string' && Object.hasOwn(options, value)
}

function isRecipeId(value: unknown): value is RecipeId {
  return value === 'generic' || hasKey(value, special)
}

function isRequestId(data: Record<string, unknown>, route: Route): data is Record<string, unknown> & {
  requestId: string
  day: number
} {
  const { runId, day, requestId } = data
  if (typeof runId !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(runId)) return false
  if (typeof day !== 'number' || !Number.isInteger(day) || day < 1 || day > 7) return false
  const suffix = route === 'clue-text' ? '-clue' : ''
  return requestId === `${runId}-d${day}${suffix}`
}

function parseRumor(data: Record<string, unknown>) {
  const { cards, recipeId, residentId, risk, todayResult, activeRecipeIds, effectSummary } = data
  if (!isObject(cards) || !hasKey(cards.place, places) ||
      !hasKey(cards.entity, entities) || !hasKey(cards.property, properties)) return null
  if (!isRecipeId(recipeId) || !hasKey(residentId, reactions)) return null
  if (typeof risk !== 'number' || !Number.isInteger(risk) || risk < 0 || risk > 100) return null
  if (!isObject(todayResult)) return null
  const { income, riskChange } = todayResult
  if (income !== 'low' && income !== 'normal' && income !== 'high') return null
  if (riskChange !== 'up' && riskChange !== 'same' && riskChange !== 'down') return null
  if (!Array.isArray(activeRecipeIds) || !activeRecipeIds.every(isRecipeId)) return null
  if (typeof effectSummary !== 'string') return null

  const fallbackInput: Input = {
    cards: { place: cards.place, entity: cards.entity, property: cards.property },
    recipeId, residentId, risk, todayResult: { income, riskChange },
  }
  return { fallbackInput, activeRecipeIds, effectSummary, risk }
}

function parseRumorText(output: unknown): RumorText | null {
  if (!isObject(output)) return null
  const { rumorTitle, rumorText, residentDialogue, eventDescription } = output
  if (!isValidAiText(rumorTitle, rumorLimits.rumorTitle) || !isValidAiText(rumorText, rumorLimits.rumorText) ||
      !isValidAiText(residentDialogue, rumorLimits.residentDialogue) ||
      !isValidAiText(eventDescription, rumorLimits.eventDescription)) return null
  return {
    rumorTitle: rumorTitle.trim(),
    rumorText: rumorText.trim(),
    residentDialogue: residentDialogue.trim(),
    eventDescription: eventDescription.trim(),
  }
}

function parseClueText(output: unknown, place: string, entity: string): string | null {
  if (!isObject(output) || !isValidAiText(output.clueText, 50)) return null
  const clue = output.clueText.trim()
  if (!clue.includes(place) || !/(?:대|더라)[.!?]?$/.test(clue) ||
      /[.!?].+/.test(clue)) return null

  // 장소 이름 자체에 대상이 포함되는 경우(우물 / 물)는 공개된 장소를 제외하고 검사한다.
  const normalized = clue.normalize('NFKC').replace(/\s+/gu, '')
  const withoutPlace = normalized.replaceAll(place, '')
  const hiddenTerms = [...Object.values(propertyNames), ...Object.values(special).map(text => text.rumorTitle)]
  if (withoutPlace.includes(entity) ||
      hiddenTerms.some(term => normalized.includes(term.replace(/\s+/gu, '')))) return null
  return clue
}

function json(body: object, status = 200, headers?: Record<string, string>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

function rateLimitResponse(): Response | null {
  const retryAfter = reserveAiCall()
  return retryAfter === null ? null : json({ error: 'rate_limited' }, 429, { 'Retry-After': String(retryAfter) })
}

function reportFallback(route: Route, requestId: string, failure: TextFailure) {
  const status = failure.reason === 'upstream_http' ? failure.status : undefined
  console.warn('AI text fallback', { route, requestId, reason: failure.reason, ...(status === undefined ? {} : { status }) })
}

async function readJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) throw new SyntaxError('Empty request body')

  let bytes = 0
  let text = ''
  const decoder = new TextDecoder('utf-8', { fatal: true })
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BODY_BYTES) throw new RangeError('Request too large')
      text += decoder.decode(value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } catch (error) {
    void reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}

async function generateRumor(data: Record<string, unknown> & { requestId: string; day: number }, apiKey?: string) {
  const input = parseRumor(data)
  if (!input) return json({ error: 'invalid_rumor_request' }, 400)

  const { requestId, day } = data
  const { fallbackInput, risk, activeRecipeIds, effectSummary } = input
  const fallback = getRumorFallback(fallbackInput)
  if (apiKey) {
    const limited = rateLimitResponse()
    if (limited) return limited
    const { cards, recipeId, residentId, todayResult } = fallbackInput
    const result = await generateText(apiKey, {
      name: 'rumor_text',
      instructions: rumorPrompt,
      fields: Object.keys(rumorLimits),
      maxOutputTokens: 350,
      data: {
        day,
        place: places[cards.place],
        entity: entities[cards.entity],
        property: propertyNames[cards.property],
        title: recipeId === 'generic' ? null : fallback.rumorTitle,
        resident: { merchant: '상인', priest: '사제', child: '아이' }[residentId],
        todayResult,
        mood: risk >= 70 ? '주민들이 서로 의심하고 불안해한다' : '마을은 잔잔하다',
        existing: activeRecipeIds.flatMap(id => id === 'generic' ? [] : [special[id].rumorTitle]),
        effectSummary,
      },
    })
    const text = result.ok ? parseRumorText(result.output) : null
    if (text) {
      const rumorTitle = recipeId === 'generic' ? text.rumorTitle : fallback.rumorTitle
      return json({ requestId, ...text, rumorTitle, source: 'ai' })
    }
    reportFallback('rumor-text', requestId, result.ok ? { reason: 'invalid_response' } : result)
  }
  return json({ requestId, ...fallback })
}

async function generateClue(data: Record<string, unknown> & { requestId: string }, apiKey?: string) {
  const { place, entity, requestId } = data
  if (!hasKey(place, places) || !hasKey(entity, entities)) return json({ error: 'invalid_clue_request' }, 400)
  if (apiKey) {
    const limited = rateLimitResponse()
    if (limited) return limited
    const result = await generateText(apiKey, {
      name: 'clue_text',
      instructions: cluePrompt,
      data: { place: places[place], entity: entities[entity] },
      fields: ['clueText'],
      maxOutputTokens: 120,
    })
    const clueText = result.ok ? parseClueText(result.output, places[place], entities[entity]) : null
    if (clueText) return json({ requestId, clueText, source: 'ai' })
    reportFallback('clue-text', requestId, result.ok ? { reason: 'invalid_response' } : result)
  }
  return json({ requestId, clueText: getClueFallback(place), source: 'fallback' })
}

export async function handleAiRequest(request: Request, route: Route, apiKey?: string): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' })
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) return json({ error: 'request_too_large' }, 413)
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return json({ error: 'unsupported_content_type' }, 415)
  }

  let data: unknown
  try {
    data = await readJson(request)
  } catch (error) {
    return error instanceof RangeError ? json({ error: 'request_too_large' }, 413) : json({ error: 'invalid_json' }, 400)
  }
  if (!isObject(data) || !isRequestId(data, route)) return json({ error: 'invalid_request_id' }, 400)
  return route === 'rumor-text' ? generateRumor(data, apiKey) : generateClue(data, apiKey)
}

import { cards as cardCatalog } from '../../src/shared/cards.ts'
import { residents } from '../../src/shared/residents.ts'
import { buildChronicleEvents, chronicleTitles, exampleChroniclePlan } from '../../src/shared/chronicleEvents.ts'
import { type ChronicleFacts, chronicleLimits, chronicleMaxBytes, chronicleTimeoutMs, isChronicleRequest, renderChroniclePlan } from '../../src/shared/chronicle.ts'
import { rumorRequestMaxBytes as MAX_BODY_BYTES, rumorTextLimits as rumorLimits, validateRequestId, validateRumorTextRequest, type RumorTextRequest } from '../../src/shared/ai.ts'
import { entities, getClueFallback, getRumorFallback, places, special } from '../../src/ai/fallback.ts'
import { isValidAiText, validateClueText, validateRumorEvent } from '../../src/ai/textValidation.ts'
import { generateText, type TextFailure } from './openai.ts'
import { reserveAiCall } from './rateLimit.ts'
import { chroniclePrompt, cluePrompt, rumorPrompt } from './prompts.ts'

type TurnRoute = 'rumor-text' | 'clue-text'
export type AiRoute = TurnRoute | 'chronicle-text'
type Input = Parameters<typeof getRumorFallback>[0]
type RumorText = Omit<ReturnType<typeof getRumorFallback>, 'source'>

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasKey<T extends object>(value: unknown, options: T): value is Extract<keyof T, string> {
  return typeof value === 'string' && Object.hasOwn(options, value)
}

function isRequestId(data: Record<string, unknown>, route: TurnRoute): data is Record<string, unknown> & {
  requestId: string
  day: number
} {
  return validateRequestId(data, route).length === 0
}

function parseRumor(data: unknown) {
  if (validateRumorTextRequest(data).length) return null
  const { cards, recipeId, residentId, risk, todayResult, activeRecipeIds, effectSummary } = data as RumorTextRequest
  const fallbackInput: Input = {
    cards: { place: cards.place, entity: cards.entity, property: cards.property },
    recipeId, residentId, risk, todayResult: { income: todayResult.income, riskChange: todayResult.riskChange },
  }
  return { fallbackInput, activeRecipeIds, effectSummary, risk }
}

function parseRumorText(output: unknown, riskChange: RumorTextRequest['todayResult']['riskChange']): RumorText | null {
  if (!isObject(output)) return null
  const { rumorTitle, rumorText, residentDialogue, eventDescription } = output
  if (!isValidAiText(rumorTitle, rumorLimits.rumorTitle) || !isValidAiText(rumorText, rumorLimits.rumorText) ||
      !isValidAiText(residentDialogue, rumorLimits.residentDialogue) ||
      !validateRumorEvent(eventDescription, rumorLimits.eventDescription, riskChange)) return null
  return {
    rumorTitle: rumorTitle.trim(),
    rumorText: rumorText.trim(),
    residentDialogue: residentDialogue.trim(),
    eventDescription: eventDescription.trim(),
  }
}

function finishEventDescription(scene: string, risk: number, fallback: string): string {
  if (risk < 70 || (risk < 100 && /불안|의심|수군|눈치/.test(scene)) || (risk === 100 && /한계|붕괴/.test(scene))) {
    return scene
  }
  const mood = risk === 100 ? '마을의 의심은 한계에 닿았다.' : '마을에는 불안한 눈빛이 감돌았다.'
  const combined = scene.replace(/[.!?。！？]$/u, '') + ', ' + mood
  return isValidAiText(combined, rumorLimits.eventDescription) ? combined : fallback
}

function json(body: object, status = 200, headers?: Record<string, string>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

function rateLimitResponse(): Response | null {
  const retryAfter = reserveAiCall()
  return retryAfter === null ? null : json({ error: 'rate_limited' }, 429, { 'Retry-After': String(retryAfter) })
}

function reportFallback(route: AiRoute, requestId: string, failure: TextFailure) {
  const status = failure.reason === 'upstream_http' ? failure.status : undefined
  console.warn('AI text fallback', { route, requestId, reason: failure.reason, ...(status === undefined ? {} : { status }) })
}

async function readJson(request: Request, maxBytes: number): Promise<unknown> {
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
      if (bytes > maxBytes) throw new RangeError('Request too large')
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
        property: cardCatalog[cards.property].name,
        title: recipeId === 'generic' ? null : fallback.rumorTitle,
        resident: residents[residentId].name,
        todayResult,
        mood: risk === 100 ? '의심이 한계에 닿아 불안이 가장 깊다'
          : risk >= 70 ? '정산 뒤에도 마을의 불안이 크다' : '정산 뒤 마을의 불안이 경계 아래다',
        existing: activeRecipeIds.map(id => special[id].rumorTitle),
        effectSummary,
      },
    })
    const text = result.ok ? parseRumorText(result.output, todayResult.riskChange) : null
    if (text) {
      const rumorTitle = recipeId === 'generic' ? text.rumorTitle : fallback.rumorTitle
      const eventDescription = finishEventDescription(text.eventDescription, risk, fallback.eventDescription)
      return json({ requestId, ...text, rumorTitle, eventDescription, source: 'ai' })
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
    const clueText = result.ok && isObject(result.output) ? validateClueText(result.output.clueText, place, entity) : null
    if (clueText) return json({ requestId, clueText, source: 'ai' })
    reportFallback('clue-text', requestId, result.ok ? { reason: 'invalid_response' } : result)
  }
  return json({ requestId, clueText: getClueFallback(place), source: 'fallback' })
}

// Only repair omissions and length errors. Never accept invented or reordered events.
function fitChronicle(value: unknown, facts: ChronicleFacts) {
  const valid = renderChroniclePlan(value, facts)
  if (valid) return valid
  if (!value || typeof value !== 'object' || Object.keys(value).length !== 2
    || !('title' in value) || !('paragraphs' in value)) return null
  const { title, paragraphs } = value
  const limits = chronicleLimits
  if (!Array.isArray(paragraphs) || paragraphs.length < limits.minParagraphs
    || paragraphs.length > limits.maxParagraphs) return null
  const events = buildChronicleEvents(facts)
  const selected = new Set<string>()
  let previous = -1
  for (const group of paragraphs) {
    if (!Array.isArray(group) || !group.length || group.length > 12) return null
    for (const id of group) {
      const index = events.findIndex(event => event.id === id)
      if (index <= previous) return null
      selected.add(id)
      previous = index
    }
  }

  const kept = new Set(events.filter(e => e.required).map(e => e.id))
  const length = () => [...events.filter(e => kept.has(e.id)).map(e => e.sentence).join(' ')].length
  // Prefer AI-selected highlights over repeated daily settlement summaries.
  for (const event of [...events].sort((a, b) => Number(a.type === 'settlement') - Number(b.type === 'settlement'))) {
    if (kept.has(event.id) || !selected.has(event.id)) continue
    if (length() + 1 + [...event.sentence].length <= limits.maxBody) kept.add(event.id)
  }
  for (const event of events) {
    if (length() >= limits.minBody && kept.size >= limits.minParagraphs) break
    kept.add(event.id)
  }

  const groups: string[][] = [[]]
  let size = 0
  for (const event of events.filter(e => kept.has(e.id))) {
    const width = [...event.sentence].length
    if (size + width > limits.paragraph || groups.at(-1)!.length === 12) {
      groups.push([])
      size = 0
    }
    groups.at(-1)!.push(event.id)
    size += width + 1
  }
  while (groups.length < paragraphs.length) {
    const largest = groups.reduce((a, b) => a.length >= b.length ? a : b)
    if (largest.length < 2) break
    groups.splice(groups.indexOf(largest) + 1, 0, largest.splice(Math.ceil(largest.length / 2)))
  }
  return renderChroniclePlan({ title, paragraphs: groups }, facts)
}

async function generateChronicle(data: unknown, apiKey?: string) {
  if (!isChronicleRequest(data)) return json({ error: 'invalid_chronicle_request' }, 400)

  const started = performance.now()
  const { runId, requestId, facts } = data
  const fallback = { runId, requestId, source: 'fallback' }
  const record = (source: 'ai' | 'fallback', reason: string, attempted: boolean) => {
    console.info('AI chronicle outcome', {
      source, reason, attempted, durationMs: Math.round(performance.now() - started),
    })
  }

  if (!apiKey) {
    record('fallback', 'no_key', false)
    return json(fallback)
  }
  const limited = rateLimitResponse()
  if (limited) {
    record('fallback', 'rate_limited', false)
    return limited
  }

  const events = buildChronicleEvents(facts)
  const example = renderChroniclePlan(exampleChroniclePlan(facts, events), facts)?.plan
  const result = await generateText(apiKey, {
    name: 'chronicle_text',
    instructions: chroniclePrompt,
    fields: ['title', 'paragraphs'],
    properties: {
      title: { type: 'string', enum: chronicleTitles(facts.ending) },
      paragraphs: {
        type: 'array', minItems: chronicleLimits.minParagraphs, maxItems: chronicleLimits.maxParagraphs,
        items: { type: 'array', minItems: 1, maxItems: 12, items: { type: 'string', enum: events.map(event => event.id) } },
      },
    },
    maxOutputTokens: 600,
    timeoutMs: chronicleTimeoutMs,
    data: { facts, events, titles: chronicleTitles(facts.ending), examplePlan: example },
  })
  const rendered = result.ok ? fitChronicle(result.output, facts) : null
  if (rendered) {
    record('ai', 'success', true)
    return json({ runId, requestId, source: 'ai', plan: rendered.plan, ...rendered.text })
  }
  const failure = result.ok ? { reason: 'invalid_response' } as const : result
  record('fallback', failure.reason, true)
  reportFallback('chronicle-text', requestId, failure)
  return json(fallback)
}

export async function handleAiRequest(request: Request, route: AiRoute, apiKey?: string): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST' })
  const maxBytes = route === 'chronicle-text' ? chronicleMaxBytes : MAX_BODY_BYTES
  if (Number(request.headers.get('content-length')) > maxBytes) return json({ error: 'request_too_large' }, 413)
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    return json({ error: 'unsupported_content_type' }, 415)
  }

  let data: unknown
  try {
    data = await readJson(request, maxBytes)
  } catch (error) {
    return error instanceof RangeError ? json({ error: 'request_too_large' }, 413) : json({ error: 'invalid_json' }, 400)
  }
  if (route === 'chronicle-text') return generateChronicle(data, apiKey)
  if (!isObject(data) || !isRequestId(data, route)) return json({ error: 'invalid_request_id' }, 400)
  return route === 'rumor-text' ? generateRumor(data, apiKey) : generateClue(data, apiKey)
}

import { rumorTextLimits } from '../shared/ai'
import type { ClueTextRequest, ClueTextResponse, RumorTextRequest, RumorTextResponse } from '../shared/ai'
import { places, entities, getClueFallback, getRumorFallback } from './fallback'
import { isValidAiText, parseClueText } from './textValidation'

const CLIENT_TIMEOUT_MS = 4000

type Request = ClueTextRequest | RumorTextRequest
type TextResponse = Record<string, unknown> & Pick<RumorTextResponse, 'requestId' | 'source'>

function isTextResponse(response: unknown, requestId: string): response is TextResponse {
  if (!response || typeof response !== 'object') return false
  const body = response as Record<string, unknown>
  return body.requestId === requestId && (body.source === 'ai' || body.source === 'fallback')
}

async function postText(url: string, request: Request): Promise<TextResponse | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    })
    if (!response.ok) return null

    const body: unknown = await response.json()
    return !controller.signal.aborted && isTextResponse(body, request.requestId) ? body : null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

export async function requestRumorText(request: RumorTextRequest): Promise<RumorTextResponse> {
  const response = await postText('/api/rumor-text', request)
  if (response) {
    const { rumorTitle, rumorText, residentDialogue, eventDescription, source } = response
    if (isValidAiText(rumorTitle, rumorTextLimits.rumorTitle) && isValidAiText(rumorText, rumorTextLimits.rumorText)
      && isValidAiText(residentDialogue, rumorTextLimits.residentDialogue)
      && isValidAiText(eventDescription, rumorTextLimits.eventDescription)) {
      return { requestId: request.requestId, rumorTitle, rumorText, residentDialogue, eventDescription, source }
    }
  }

  return { requestId: request.requestId, ...getRumorFallback(request) }
}

export async function requestClueText(request: ClueTextRequest): Promise<ClueTextResponse> {
  const response = await postText('/api/clue-text', request)
  const clueText = response && parseClueText({ clueText: response.clueText }, places[request.place], entities[request.entity])
  if (response && clueText) {
    return { requestId: request.requestId, clueText, source: response.source }
  }

  return { requestId: request.requestId, clueText: getClueFallback(request.place), source: 'fallback' }
}

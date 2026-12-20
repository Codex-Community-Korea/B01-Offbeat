import { rumorTextLimits } from '../shared/ai'
import { chronicleTimeoutMs, renderChroniclePlan, type ChronicleRequest, type ChronicleResponse } from '../shared/chronicle'
import type { ClueTextRequest, ClueTextResponse, RumorTextRequest, RumorTextResponse } from '../shared/ai'
import { getClueFallback, getRumorFallback } from './fallback'
import { isValidAiText, validateClueText } from './textValidation'

const CLIENT_TIMEOUT_MS = 4000

type Request = ClueTextRequest | RumorTextRequest | ChronicleRequest
type TextResponse = Record<string, unknown> & Pick<RumorTextResponse, 'requestId' | 'source'>

function isTextResponse(response: unknown, requestId: string): response is TextResponse {
  if (!response || typeof response !== 'object') return false
  const body = response as Record<string, unknown>
  return body.requestId === requestId && (body.source === 'ai' || body.source === 'fallback')
}

async function postText(url: string, request: Request, timeoutMs = CLIENT_TIMEOUT_MS): Promise<TextResponse | null> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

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
  const clueText = response?.source === 'ai' ? validateClueText(response.clueText, request.place, request.entity) : null
  if (clueText) return { requestId: request.requestId, clueText, source: 'ai' }

  return { requestId: request.requestId, clueText: getClueFallback(request.place), source: 'fallback' }
}

export async function requestChronicleText(request: ChronicleRequest): Promise<ChronicleResponse> {
  const { runId, requestId, facts } = request
  const response = await postText('/api/chronicle-text', request, chronicleTimeoutMs + 1000)
  const text = response?.source === 'ai' && response.runId === runId
    ? renderChroniclePlan(response.plan, facts)?.text : null
  return text ? { runId, requestId, source: 'ai', ...text } : { runId, requestId, source: 'fallback' }
}

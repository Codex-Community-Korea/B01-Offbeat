const ENDPOINT = 'https://api.openai.com/v1/responses'
const TIMEOUT_MS = 3000

type SchemaField =
  | { type: 'string'; maxLength?: number }
  | { type: 'array'; minItems: number; maxItems: number; items: { type: 'string'; maxLength: number } }

type TextRequest = {
  name: string
  instructions: string
  data: object
  fields: readonly string[]
  maxOutputTokens: number
  properties?: Record<string, SchemaField>
  timeoutMs?: number
}

export type TextFailure =
  | { reason: 'timeout' | 'upstream_error' | 'invalid_response' }
  | { reason: 'upstream_http'; status: number }

type TextResult = { ok: true; output: unknown } | ({ ok: false } & TextFailure)

export async function generateText(apiKey: string, input: TextRequest): Promise<TextResult> {
  const signal = AbortSignal.timeout(input.timeoutMs ?? TIMEOUT_MS)
  let response: Response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      signal,
      body: JSON.stringify({
        model: 'gpt-5.4-mini',
        reasoning: { effort: 'none' },
        store: false,
        max_output_tokens: input.maxOutputTokens,
        instructions: input.instructions,
        input: JSON.stringify(input.data),
        text: {
          format: {
            type: 'json_schema',
            name: input.name,
            strict: true,
            schema: {
              type: 'object',
              properties: input.properties ?? Object.fromEntries(input.fields.map(field => [field, { type: 'string' }])),
              required: input.fields,
              additionalProperties: false,
            },
          },
        },
      }),
    })
  } catch {
    return { ok: false, reason: signal.aborted ? 'timeout' : 'upstream_error' }
  }
  if (!response.ok) return { ok: false, reason: 'upstream_http', status: response.status }

  try {
    const result: {
      status?: string
      output?: { type: string; content?: { type: string; text?: string }[] }[]
    } = await response.json()
    if (result.status !== 'completed') return { ok: false, reason: 'invalid_response' }

    const content = result.output?.flatMap(item => item.type === 'message' ? item.content ?? [] : []) ?? []
    if (content.some(part => part.type === 'refusal')) return { ok: false, reason: 'invalid_response' }
    const text = content.filter(part => part.type === 'output_text').map(part => part.text).join('')
    return text ? { ok: true, output: JSON.parse(text) } : { ok: false, reason: 'invalid_response' }
  } catch {
    return { ok: false, reason: signal.aborted ? 'timeout' : 'invalid_response' }
  }
}

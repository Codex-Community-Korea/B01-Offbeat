const ENDPOINT = 'https://api.openai.com/v1/responses'
const TIMEOUT_MS = 3000

type TextRequest = {
  name: string
  instructions: string
  data: object
  fields: readonly string[]
  maxOutputTokens: number
}

export async function generateText(apiKey: string, input: TextRequest): Promise<unknown> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const response = await fetch(ENDPOINT, {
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
            properties: Object.fromEntries(input.fields.map(field => [field, { type: 'string' }])),
            required: input.fields,
            additionalProperties: false,
          },
        },
      },
    }),
  })
  if (!response.ok) return null

  const result: {
    status?: string
    output?: { type: string; content?: { type: string; text?: string }[] }[]
  } = await response.json()
  if (result.status !== 'completed') return null

  const content = result.output?.flatMap(item => item.type === 'message' ? item.content ?? [] : []) ?? []
  if (content.some(part => part.type === 'refusal')) return null
  const text = content.filter(part => part.type === 'output_text').map(part => part.text).join('')
  return text ? JSON.parse(text) : null
}

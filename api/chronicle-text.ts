import { handleAiRequest } from '../server/ai/routes.ts'

export default {
  fetch(request: Request) {
    return handleAiRequest(request, 'chronicle-text', process.env.OPENAI_API_KEY)
  },
}

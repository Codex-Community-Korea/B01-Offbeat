import { handleAiRequest } from '../server/ai/routes.ts'

export default {
  fetch(request: Request) {
    return handleAiRequest(request, 'clue-text', process.env.OPENAI_API_KEY)
  },
}

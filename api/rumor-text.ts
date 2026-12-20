import { handleAiRequest } from '../server/ai/routes.ts'

export default {
  fetch(request: Request) {
    return handleAiRequest(request, 'rumor-text', process.env.OPENAI_API_KEY)
  },
}

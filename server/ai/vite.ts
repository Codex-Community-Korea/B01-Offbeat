import { Readable } from 'node:stream'
import { loadEnv, type Connect, type Plugin } from 'vite'
import { handleAiRequest, type AiRoute } from './routes.ts'

const routes: Record<string, AiRoute> = {
  '/api/rumor-text': 'rumor-text',
  '/api/clue-text': 'clue-text',
  '/api/chronicle-text': 'chronicle-text',
}

export function localAiApi(): Plugin {
  let apiKey: string | undefined

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (!path || !Object.hasOwn(routes, path)) return next()
    const route = routes[path]
    const headers = new Headers()
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, typeof value === 'string' ? value : value.join(', '))
    }

    const init: RequestInit & { duplex: 'half' } = {
      method: req.method,
      headers,
      body: req.method === 'POST' ? Readable.toWeb(req) as ReadableStream<Uint8Array> : undefined,
      duplex: 'half',
    }
    const request = new Request(`http://localhost${path}`, init)

    void handleAiRequest(request, route, apiKey)
      .then(async result => {
        res.statusCode = result.status
        result.headers.forEach((value, name) => res.setHeader(name, value))
        res.end(await result.text())
      })
      .catch(next)
  }

  return {
    name: 'rumor-local-ai-api',
    configResolved(config) {
      apiKey = loadEnv(config.mode, config.envDir, 'OPENAI_API_KEY').OPENAI_API_KEY
    },
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

import { useEffect, useRef, useState } from 'react'

type Identified = { requestId: string }

export function useAiText<Request extends Identified, Response extends Identified>(
  request: Request | null, load: (request: Request) => Promise<Response>,
): Response | null {
  const pending = useRef<{ requestId: string; result: Promise<Response> } | null>(null)
  const [response, setResponse] = useState<Response | null>(null)

  useEffect(() => {
    if (!request) return
    const { requestId } = request
    if (pending.current?.requestId !== requestId) {
      pending.current = { requestId, result: load(request) }
    }

    let current = true
    void pending.current.result.then(result => {
      if (current && result.requestId === requestId) setResponse(result)
    })
    return () => { current = false }
  }, [request, load])

  return request && response?.requestId === request.requestId ? response : null
}

const MAX_CALLS_PER_INSTANCE = 60
const WINDOW_MS = 60_000
const callStarts: number[] = []

export function reserveAiCall(now = Date.now()): number | null {
  const cutoff = now - WINDOW_MS
  while (callStarts.length && callStarts[0] <= cutoff) callStarts.shift()

  if (callStarts.length >= MAX_CALLS_PER_INSTANCE) {
    return Math.ceil((callStarts[0] + WINDOW_MS - now) / 1000)
  }

  callStarts.push(now)
  return null
}

import { useEffect, useState } from 'react'

const steps = [
  ['place', '장소', '장소 카드 한 장을 고르세요'],
  ['entity', '대상', '대상 카드 한 장을 고르세요'],
  ['property', '속성', '속성 카드 한 장을 고르세요'],
  ['resident', '주민', '소문을 전할 주민을 고르세요'],
  ['confirm', '소문 퍼뜨리기', '오른쪽 아래 ‘소문 퍼뜨리기’를 누르세요'],
] as const

type Step = typeof steps[number][0]
const storageKey = 'rumor.firstRumorComplete.v1'
let sessionComplete = false

function completed() {
  try {
    return sessionComplete || localStorage.getItem(storageKey) === '1'
  } catch {
    return sessionComplete
  }
}

export function useFirstRumorGuide(day: number, realizing: boolean, busy: boolean) {
  const [seen, setSeen] = useState(completed)
  // Only a committed turn enters the reveal. Cancelling a warning keeps the guide.
  useEffect(() => {
    if (day !== 1 || !realizing || seen) return
    sessionComplete = true
    setSeen(true)
    try {
      localStorage.setItem(storageKey, '1')
    } catch {
      // Keep the session flag when storage is unavailable.
    }
  }, [day, realizing, seen])
  return day === 1 && !seen && !busy
}

export function guideProgress(selected: readonly { category: Exclude<Step, "resident" | "confirm"> }[], resident: boolean) {
  const done = new Set<Step>(selected.map(card => card.category))
  if (resident) done.add('resident')
  return { done, current: steps.find(([id]) => !done.has(id))! }
}

export function FirstRumorGuide({ done, current }: ReturnType<typeof guideProgress>) {
  return (
    <div className="rumor-guide">
      <ol aria-label="첫 소문 순서">
        {steps.map(([id, label], index) => (
          <li key={id} aria-current={id === current[0] ? 'step' : undefined}>
            <b>{done.has(id) ? '✓' : index + 1}</b>{label}
          </li>
        ))}
      </ol>
      <strong role="status">{current[2]}</strong>
    </div>
  )
}

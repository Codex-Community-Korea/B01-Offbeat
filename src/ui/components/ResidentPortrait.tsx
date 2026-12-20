import { useEffect, useState } from 'react'
import { manifest } from '../../assets/manifest'
import { riskDisplay } from '../../shared/riskDisplay'
import type { ResidentId, TurnResult } from '../../shared'
import AssetImage from './AssetImage'

type Reaction = 'happy' | 'worried'
type Signals = {
  risk: number
  disabled?: boolean
  reaction?: Reaction
  talking?: boolean
  anticipating?: boolean
  selected?: boolean
  hovered?: boolean
}

export function expression(s: Signals) {
  if (s.disabled) return 'disabled'
  if (s.reaction) return s.reaction
  if (s.talking) return 'talking'
  if (s.anticipating) return 'anticipation'
  if (s.risk >= riskDisplay.critical) return 'fear'
  if (s.risk >= riskDisplay.danger) return 'concerned'
  if (s.selected) return 'selected'
  if (s.hovered) return 'hover'
  return s.risk >= 40 ? 'tense' : 'idle'
}

type Result = Pick<TurnResult, 'residentId' | 'residentOutcome' | 'riskAfter' | 'goldAfterIncome' | 'fee'>

export function reactionFor(r: Result): Reaction {
  if (r.residentOutcome === 'child_gold') return 'happy'
  if (r.residentOutcome === 'child_risk') return 'worried'
  return r.riskAfter >= riskDisplay.collapse || r.goldAfterIncome < r.fee ? 'worried' : 'happy'
}

// Use only the file names. Public assets stay at their original URLs.
const files = new Set(Object.keys(import.meta.glob('/public/assets/residents/animated/*.gif')))
function animation(id: ResidentId, pose: ReturnType<typeof expression>) {
  const path = manifest[`resident-${id}`].replace('/residents/', '/residents/animated/').replace('.png', `-${pose}.gif`)
  return files.has('/public' + path) ? path : undefined
}

export function ResidentPortrait({ id, ...signals }: Signals & { id: ResidentId }) {
  const [motion, setMotion] = useState(false)
  useEffect(() => {
    if (!files.size || !window.matchMedia) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setMotion(!media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!motion || !signals.selected) return
    for (const pose of ['anticipation', 'happy', 'worried', 'talking'] as const) {
      const src = animation(id, pose)
      if (src) new Image().src = src
    }
  }, [id, motion, signals.selected])

  const pose = expression(signals)
  return <AssetImage asset={`resident-${id}`} animation={motion ? animation(id, pose) : undefined}/>
}

export function SpeakingPortrait({ result, dialogue }: { result: Result; dialogue?: string }) {
  const [reacting, setReacting] = useState(true)
  const [spoken, setSpoken] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setReacting(false), 1200)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (reacting || !dialogue) return
    const timer = setTimeout(() => setSpoken(dialogue), Math.min(5000, 800 + dialogue.length * 100))
    return () => clearTimeout(timer)
  }, [reacting, dialogue])

  return <ResidentPortrait id={result.residentId} risk={result.riskAfter}
    reaction={reacting ? reactionFor(result) : undefined} talking={!!dialogue && dialogue !== spoken}/>
}

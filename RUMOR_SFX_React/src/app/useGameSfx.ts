import { useEffect, useRef } from 'react'
import type { GameState } from '../shared'

const levels = { card_select: .45, card_combine: .42, rumor_create: .32,
  gold_gain: .38, risk_up: .42, success: .55, failure: .55 }
type Cue = keyof typeof levels

export function useGameSfx(state: GameState) {
  const previous = useRef(state)
  const sounds = useRef(new Map<Cue, HTMLAudioElement>())
  const timers = useRef(new Set<number>())
  function stop() {
    timers.current.forEach(id => window.clearTimeout(id))
    timers.current.clear()
    sounds.current.forEach(audio => audio.pause())
  }
  useEffect(() => {
    if (typeof Audio === 'undefined') return
    for (const key of Object.keys(levels) as Cue[]) {
      const audio = new Audio(import.meta.env.BASE_URL + 'sfx/' + key + '.wav')
      audio.volume = levels[key]
      sounds.current.set(key, audio)
    }
    return stop
  }, [])
  useEffect(() => {
    const old = previous.current
    previous.current = state
    function play(key: Cue, delay = 0) {
      if (delay) {
        const id = window.setTimeout(() => {
          timers.current.delete(id)
          play(key)
        }, delay)
        timers.current.add(id)
        return
      }
      const sound = sounds.current.get(key)
      if (!sound) return
      sound.currentTime = 0
      void sound.play()?.catch(() => {})
    }
    if (old.runId !== state.runId || state.phase === 'title') return stop()
    if (state.ending && !old.ending) {
      stop()
      play(state.ending === 'success' ? 'success' : 'failure')
      return
    }
    if (state.phase === 'select' && old.phase === 'select' &&
        (['place','entity','property'] as const).some(k =>
          state.selection[k] && state.selection[k] !== old.selection[k])) play('card_select')
    if (state.history.length > old.history.length) {
      play('card_combine')
      play('rumor_create', 300)
      if (state.gold > old.gold) play('gold_gain', 740)
      if (state.risk > old.risk) play('risk_up', 1050)
    }
  }, [state])
}

import { useEffect, useRef, useState } from 'react'
import type { GameState } from '../shared'

const levels = { card_select: .45, card_combine: .42, rumor_create: .32,
  gold_gain: .38, risk_up: .42, success: .55, failure: .55 }
type Sample = keyof typeof levels
// Short, softly attacked notes leave the longer recorded effects in the foreground.
const notes = {
  tick: [740], back: [440, 330], open: [392, 523], warning: [294, 220, 196],
  deal: [330, 392, 494, 659], ready: [523, 659, 784], keep: [587, 880],
  child: [659, 988], merchant: [392, 587], priest: [294, 440, 587],
  shop: [659, 880, 784], buy: [988, 1319], remove: [494, 330, 247],
  stamp: [196, 98], relief: [523, 392, 330], discovery: [784, 988, 1175, 1568],
  chain: [494, 740, 988], growth: [330, 440, 660], collapse: [147, 110, 73],
  bankruptcy: [392, 294, 196],
}
type Cue = Sample | keyof typeof notes
type SoundEvent = [Cue, number?]

export function gameSounds(old: GameState, state: GameState): SoundEvent[] {
  if (old.runId !== state.runId || state.phase === 'title') return []
  if (state.ending) {
    if (old.ending) return []
    return state.ending === 'success' ? [['stamp'], ['success', 160]] : [[state.ending], ['failure', 180]]
  }
  if (state.history.length > old.history.length) {
    const turn = state.history.at(-1)!
    const cues: SoundEvent[] = [['card_combine'], ['rumor_create', 250]]
    if (turn.firstDiscovery) cues.push(['discovery', 460])
    else if (turn.growthEvents.length) cues.push(['growth', 460])
    else if (turn.comboEvents.length) cues.push(['chain', 460])
    if (state.gold > old.gold) cues.push(['gold_gain', 780])
    if (state.risk > old.risk) cues.push(['risk_up', 1100])
    if (state.risk < old.risk) cues.push(['relief', 1100])
    return cues
  }
  if (old.phase !== state.phase) {
    switch (state.phase) {
      case 'select': return old.phase === 'payment' ? [['stamp'], ['deal', 180]] : [['deal']]
      case 'shop': return [['shop']]
      case 'keep': return [['open']]
      case 'payment': return [[state.gold < state.history.at(-1)!.fee ? 'warning' : 'stamp']]
    }
  }
  if (state.phase === 'select') {
    const key = (['place','entity','property'] as const).find(k => state.selection[k] !== old.selection[k])
    if (key) {
      if (!state.selection[key]) return [['back']]
      return Object.values(state.selection).every(Boolean) ? [['card_select'], ['ready', 85]] : [['card_select']]
    }
    if (old.residentId !== state.residentId) return [[state.residentId ?? 'back']]
  }
  if (state.phase === 'shop' && state.shopPurchases.length > old.shopPurchases.length)
    return state.shopPurchases.at(-1) === 'oblivion' ? [['buy'], ['remove', 170]] : [['buy'], ['gold_gain', 140]]
  if (state.phase === 'keep' && old.storedCard !== state.storedCard) return [[state.storedCard ? 'keep' : 'back']]
  return []
}

const volumeKey = 'rumor.sfx.volume'
function initialVolume() {
  if (typeof window === 'undefined') return 75
  try {
    const value = localStorage.getItem(volumeKey)
    if (value !== null && Number.isFinite(+value)) return Math.max(0, Math.min(100, +value))
  } catch { /* Storage can be disabled. */ }
  return 75
}

function createPlayer(initial: number) {
  let volume = initial / 100
  let ctx: AudioContext | undefined
  const samples = new Map<Sample, HTMLAudioElement>()
  const timers = new Set<number>()
  const voices = new Set<OscillatorNode>()
  for (const key of Object.keys(levels) as Sample[]) {
    const audio = new Audio(import.meta.env.BASE_URL + 'sfx/' + key + '.wav')
    audio.volume = levels[key] * volume
    samples.set(key, audio)
  }
  function unlock() {
    if (!volume || !window.AudioContext) return
    try {
      ctx ??= new AudioContext()
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    } catch { /* Recorded cues still work without Web Audio. */ }
  }
  function stop() {
    timers.forEach(id => window.clearTimeout(id))
    timers.clear()
    samples.forEach(audio => audio.pause())
    voices.forEach(node => node.stop())
    voices.clear()
  }
  function play(key: Cue, delay = 0) {
    if (!volume || document.hidden) return
    if (delay) {
      const id = window.setTimeout(() => { timers.delete(id); play(key) }, delay)
      timers.add(id)
      return
    }
    if (key in levels) {
      const sound = samples.get(key as Sample)!
      sound.currentTime = 0
      void sound.play().catch(() => {})
      return
    }
    const context = ctx
    if (!context || context.state !== 'running') return
    const tick = key === 'tick'
    notes[key as keyof typeof notes].forEach((hz, i) => {
      const osc = context.createOscillator()
      const gain = context.createGain()
      const start = context.currentTime + i * (key === 'stamp' ? .03 : .075)
      const end = start + (tick ? .045 : key === 'stamp' ? .11 : .21)
      osc.type = key === 'stamp' || key === 'warning' ? 'triangle' : 'sine'
      osc.frequency.value = hz
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume * (tick ? .035 : .12), start + .006)
      gain.gain.exponentialRampToValueAtTime(.0001, end)
      osc.connect(gain).connect(context.destination)
      voices.add(osc)
      osc.onended = () => { voices.delete(osc); gain.disconnect(); osc.disconnect() }
      osc.start(start)
      osc.stop(end)
    })
  }
  function setVolume(value: number) {
    volume = value / 100
    samples.forEach((audio, key) => { audio.volume = levels[key] * volume })
    if (!volume) stop()
    else unlock()
  }
  return { play, unlock, stop, setVolume, dispose() { stop(); void ctx?.close() } }
}

export function useGameSfx(state: GameState) {
  const previous = useRef(state)
  const player = useRef<ReturnType<typeof createPlayer> | null>(null)
  const [volume, setVolume] = useState(initialVolume)
  useEffect(() => {
    if (typeof Audio === 'undefined') return
    const audio = createPlayer(volume)
    player.current = audio
    let lastTick = -Infinity
    function interact(e: Event) {
      const el = e.target
      if (!(el instanceof Element) || !el.closest('.game-stage')) return
      if (e.type === 'pointerdown' || e.type === 'keydown') return audio.unlock()
      if (e.type === 'close') return audio.play('back')
      if (e.type === 'change' && el.matches('select,input[type=checkbox]')) return audio.play('tick')
      const button = el.closest('button:enabled')
      if (!button) return
      if (e.type === 'pointerover' || e.type === 'focusin') {
        if (e instanceof MouseEvent && e.relatedTarget instanceof Node && button.contains(e.relatedTarget)) return
        if (performance.now() - lastTick < 140 || (e.type === 'focusin' && !button.matches(':focus-visible'))) return
        lastTick = performance.now()
        audio.play('tick')
      } else if (e.type === 'click') {
        if (button.matches('.s03-confirm') && document.querySelector('.rum-warning[open]')) audio.play('warning')
        else if (button.matches('.pause-open')) { audio.stop(); audio.play('open') }
        else if (button.matches('.map-open,.notebook-open,.lv-link')) audio.play('open')
        else if (button.closest('.screen-pause,.tutorial-layer')) audio.play('tick')
      }
    }
    const events = ['pointerdown','keydown','pointerover','focusin','change','click','close']
    events.forEach(name => document.addEventListener(name, interact, name === 'close'))
    const hide = () => { if (document.hidden) audio.stop() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      events.forEach(name => document.removeEventListener(name, interact, name === 'close'))
      document.removeEventListener('visibilitychange', hide)
      player.current = null
      audio.dispose()
    }
  }, [])
  useEffect(() => {
    const old = previous.current
    previous.current = state
    if (old.phase !== state.phase || old.runId !== state.runId) player.current?.stop()
    for (const [cue, delay] of gameSounds(old, state)) player.current?.play(cue, delay)
  }, [state])
  return { volume, onVolume(value: number) {
    setVolume(value)
    player.current?.setVolume(value)
    try { localStorage.setItem(volumeKey, String(value)) } catch { /* Session only. */ }
  } }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameState } from '../shared'

const levels = { card_select: .45, card_combine: .31, rumor_create: .27,
  gold_gain: .33, risk_up: .23, success: .34, failure: .34,
  card_shuffle: .24, map_unfold: .26, special_rumor: .29, shop_buy: .39,
  day_start: .22, payment_stamp: .34, risk_down: .32, card_deselect: .38,
  notebook_open: .33, quill_write: .29, npc_tick: .21, village_murmur: .17,
  danger_heartbeat: .34, village_collapse: .31, shop_enter: .31,
  settlement_scroll: .25, ui_hover: .18, ui_click: .31, ui_invalid: .32, ui_close: .28,
}
type Sample = keyof typeof levels
// Short, softly attacked notes leave the longer recorded effects in the foreground.
const notes = {
  tick: [740], back: [440, 330], open: [392, 523], warning: [294, 220, 196],
  deal: [330, 392, 494, 659], ready: [523, 659, 784],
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
    if (state.ending === 'success') return [['payment_stamp'], ['success', 260]]
    if (state.ending === 'collapse') return [['village_collapse'], ['failure', 820]]
    return [['bankruptcy'], ['failure', 240]]
  }
  if (state.history.length > old.history.length) {
    const turn = state.history.at(-1)!
    const cues: SoundEvent[] = [['rumor_create', 210]]
    if (turn.firstDiscovery) cues.push(['special_rumor', 430])
    else if (turn.growthEvents.length || turn.comboEvents.length) cues.push(['village_murmur', 440])
    if (state.gold > old.gold) cues.push(['gold_gain', 780])
    if (old.risk < 80 && state.risk >= 80) cues.push(['danger_heartbeat', 1020])
    else if (state.risk > old.risk) cues.push(['risk_up', 1020])
    else if (state.risk < old.risk) cues.push(['risk_down', 1020])
    return cues
  }
  if (old.phase !== state.phase) {
    switch (state.phase) {
      case 'select': return old.phase === 'payment'
        ? [['payment_stamp'], ['day_start', 270], ['card_shuffle', 850]]
        : [['map_unfold'], ['card_shuffle', 510]]
      case 'shop': return [['shop_enter']]
      case 'payment': return state.gold < state.history.at(-1)!.fee ? [['ui_invalid']] : []
    }
  }
  if (state.phase === 'select') {
    const key = (['place','entity','property'] as const).find(k => state.selection[k] !== old.selection[k])
    if (key) {
      if (!state.selection[key]) return [['card_deselect']]
      return Object.values(state.selection).every(Boolean) ? [['card_select'], ['ready', 85]] : [['card_select']]
    }
    if (old.residentId !== state.residentId) return [[state.residentId ?? 'back']]
  }
  if (state.phase === 'shop' && state.shopPurchases.length > old.shopPurchases.length)
    return state.shopPurchases.at(-1) === 'oblivion' ? [['shop_buy'], ['remove', 330]] : [['shop_buy']]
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

const sampleKeys = Object.keys(levels) as Sample[]
const sampleUrl = (key: Sample) => import.meta.env.BASE_URL + 'sfx/' + key + '.mp3'
const decoded = new Map<Sample, AudioBuffer>()
const pending = new Set<Sample>()
const fallback: Record<Sample, keyof typeof notes> = {
  card_select: 'tick', card_combine: 'ready', rumor_create: 'chain',
  gold_gain: 'buy', risk_up: 'warning', success: 'discovery', failure: 'collapse',
  card_shuffle: 'deal', map_unfold: 'open', special_rumor: 'discovery', shop_buy: 'buy',
  day_start: 'open', payment_stamp: 'stamp', risk_down: 'relief', card_deselect: 'back',
  notebook_open: 'open', quill_write: 'tick', npc_tick: 'tick', village_murmur: 'chain',
  danger_heartbeat: 'warning', village_collapse: 'collapse', shop_enter: 'shop',
  settlement_scroll: 'open', ui_hover: 'tick', ui_click: 'tick', ui_invalid: 'warning', ui_close: 'back',
}

// Cache decoded clips across remounts. A late download must never replay a stale cue.
function preload(decoder: BaseAudioContext) {
  for (const key of sampleKeys) {
    if (decoded.has(key) || pending.has(key)) continue
    pending.add(key)
    void fetch(sampleUrl(key))
      .then(response => {
        if (!response.ok) throw Error('Unavailable effect')
        return response.arrayBuffer()
      })
      .then(bytes => decoder.decodeAudioData(bytes))
      .then(buffer => decoded.set(key, buffer))
      .catch(() => { /* Use the short synthesized cue until a retry succeeds. */ })
      .finally(() => pending.delete(key))
  }
}

function createPlayer(initial: number) {
  let volume = initial / 100
  let ctx: AudioContext | undefined
  const samples = new Map<Sample, HTMLAudioElement>()
  const active = new Map<Sample, { source: AudioBufferSourceNode; gain: GainNode }>()
  let output: GainNode | undefined
  const timers = new Set<number>()
  const voices = new Map<OscillatorNode, GainNode>()
  function useMediaElements() {
    if (samples.size) return
    for (const key of sampleKeys) {
      const audio = new Audio(sampleUrl(key))
      audio.volume = levels[key] * volume
      samples.set(key, audio)
    }
  }
  if (!window.AudioContext) useMediaElements()
  else if (window.OfflineAudioContext) {
    try { preload(new OfflineAudioContext(2, 1, 44100)) } catch { /* Retry at unlock. */ }
  }
  function unlock() {
    if (!volume || samples.size) return
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: 'interactive' })
        output = ctx.createGain()
        output.gain.value = volume
        output.connect(ctx.destination)
        preload(ctx)
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    } catch { useMediaElements() }
  }
  function release(source: AudioScheduledSourceNode, gain: GainNode) {
    const now = source.context.currentTime
    if (typeof gain.gain.cancelAndHoldAtTime === 'function') {
      gain.gain.cancelAndHoldAtTime(now)
    } else {
      const level = gain.gain.value
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(level, now)
    }
    gain.gain.linearRampToValueAtTime(0, now + .04)
    source.stop(now + .04)
  }
  function stop() {
    timers.forEach(id => window.clearTimeout(id))
    timers.clear()
    samples.forEach(audio => audio.pause())
    active.forEach(({ source, gain }) => release(source, gain))
    active.clear()
    voices.forEach((gain, node) => release(node, gain))
    voices.clear()
  }
  function play(key: Cue, delay = 0) {
    if (!volume || document.hidden) return
    if (delay) {
      const id = window.setTimeout(() => { timers.delete(id); play(key) }, delay)
      timers.add(id)
      return
    }
    const context = ctx
    if (key in levels) {
      const sample = key as Sample
      const sound = samples.get(sample)
      if (sound) {
        sound.currentTime = 0
        void sound.play().catch(() => {})
        return
      }
      const buffer = decoded.get(sample)
      if (context && output && buffer) {
        const prior = active.get(sample)
        if (prior) release(prior.source, prior.gain)
        const source = context.createBufferSource()
        const gain = context.createGain()
        source.buffer = buffer
        gain.gain.value = levels[sample]
        source.connect(gain).connect(output)
        source.onended = () => {
          if (active.get(sample)?.source === source) active.delete(sample)
          source.disconnect()
          gain.disconnect()
        }
        active.set(sample, { source, gain })
        source.start()
        return
      }
      key = fallback[sample]
    }
    const destination = output
    if (!context || !destination) return
    const tick = key === 'tick'
    notes[key as keyof typeof notes].forEach((hz, i) => {
      const osc = context.createOscillator()
      const gain = context.createGain()
      const start = context.currentTime + i * (key === 'stamp' ? .03 : .075)
      const end = start + (tick ? .045 : key === 'stamp' ? .11 : .21)
      osc.type = key === 'stamp' || key === 'warning' ? 'triangle' : 'sine'
      osc.frequency.value = hz
      gain.gain.value = 0 // A cancelled future note must never start at unity gain.
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(tick ? .025 : .085, start + .006)
      gain.gain.exponentialRampToValueAtTime(.0001, end)
      osc.connect(gain).connect(destination)
      voices.set(osc, gain)
      osc.onended = () => { voices.delete(osc); gain.disconnect(); osc.disconnect() }
      osc.start(start)
      osc.stop(end)
    })
  }
  function setVolume(value: number) {
    volume = value / 100
    if (output && ctx) output.gain.setTargetAtTime(volume, ctx.currentTime, .008)
    samples.forEach((audio, key) => { audio.volume = levels[key] * volume })
    if (!volume) stop()
    else unlock()
  }
  return { play, unlock, stop, setVolume, dispose() { stop(); void ctx?.close() } }
}

export function useGameSfx(state: GameState, revealing = false) {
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
      if (e.type === 'pointerdown' || e.type === 'keydown') {
        audio.unlock()
        if (e.type === 'pointerdown' && el.closest('button:disabled') &&
            !el.closest('[inert], .story-intro')) audio.play('ui_invalid')
        return
      }
      if (e.type === 'close') {
        if (el.matches('.game-notebook')) audio.stop()
        return audio.play('ui_close')
      }
      if (e.type === 'change' && el.matches('select,input[type=checkbox]')) return audio.play('ui_click')
      const button = el.closest('button:enabled')
      if (!button) return
      if (e.type === 'pointerover' || e.type === 'focusin') {
        if (e instanceof MouseEvent && e.relatedTarget instanceof Node && button.contains(e.relatedTarget)) return
        if (performance.now() - lastTick < 140 || (e.type === 'focusin' && !button.matches(':focus-visible'))) return
        lastTick = performance.now()
        audio.play('ui_hover')
      } else if (e.type === 'click') {
        if (button.matches('.s03-confirm') && document.querySelector('.rum-warning[open]')) audio.play('ui_invalid')
        else if (button.matches('.pause-open')) { audio.stop(); audio.play('ui_click') }
        else if (button.matches('.map-open')) audio.play('open')
        else if (!document.querySelector('.game-notebook[open]') &&
          button.closest('.screen-pause,.tutorial-layer,.story-intro,.lv-link')) audio.play('ui_click')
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
    if ((old.phase !== state.phase && state.phase !== 'settlement') || old.runId !== state.runId) player.current?.stop()
    for (const [cue, delay] of gameSounds(old, state)) player.current?.play(cue, delay)
  }, [state])
  // Show the ledger only once, after the reveal animation or its skip.
  const ledgerVisible = state.phase === 'settlement' && !revealing
  useEffect(() => {
    if (ledgerVisible) player.current?.play('settlement_scroll')
  }, [ledgerVisible])
  const onSpeech = useCallback(() => player.current?.play('npc_tick'), [])
  const onBook = useCallback((fresh: boolean) => {
    player.current?.play('notebook_open')
    if (fresh) player.current?.play('quill_write', 820)
  }, [])
  const onClosePanel = useCallback(() => player.current?.play('ui_close'), [])
  function playCombination() {
    // Start before the settlement render. The warning dialog calls this only after acceptance.
    player.current?.stop()
    player.current?.play('card_combine')
  }
  return { volume, playCombination, onSpeech, onBook, onClosePanel, onVolume(value: number) {
    setVolume(value)
    player.current?.setVolume(value)
    try { localStorage.setItem(volumeKey, String(value)) } catch { /* Session only. */ }
  } }
}

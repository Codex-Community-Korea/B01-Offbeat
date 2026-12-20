import { useEffect, useRef, useState } from 'react'
import { riskDisplay } from '../shared/riskDisplay'
import type { GameState } from '../shared'

const storageKey = 'rumor.music.volume'
const files = { title: 'midnight-bells.mp3', main: 'main.mp3', danger: 'danger.mp3', prologue: 'prologue.mp3' }
type Track = keyof typeof files

export function musicFor(phase: GameState['phase'], risk: number, intro = false): Track | null {
  if (phase === 'ending') return null
  if (intro) return 'prologue'
  if (phase === 'title') return 'title'
  return risk >= riskDisplay.danger ? 'danger' : 'main'
}

function initialVolume() {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(storageKey)
      if (saved !== null && Number.isFinite(+saved)) return Math.max(0, Math.min(100, +saved))
    } catch { /* Storage may be blocked. */ }
  }
  return 35
}

// Decode before the first gesture without opening a live audio output.
// Share in-flight work across StrictMode mounts and subsequent track changes.
const buffers = new Map<Track, Promise<AudioBuffer>>()
function load(track: Track, decoder: BaseAudioContext) {
  const cached = buffers.get(track)
  if (cached) return cached
  const promise = fetch(import.meta.env.BASE_URL + 'music/' + files[track])
    .then(response => {
      if (!response.ok) throw Error('Unavailable music')
      return response.arrayBuffer()
    })
    .then(data => decoder.decodeAudioData(data))
    .catch(error => {
      buffers.delete(track)
      throw error
    })
  buffers.set(track, promise)
  return promise
}

function preloadMusic() {
  if (!window.OfflineAudioContext || buffers.size === Object.keys(files).length) return
  try {
    const decoder = new OfflineAudioContext(2, 1, 32000)
    void Promise.allSettled([load('title', decoder), load('prologue', decoder), load('main', decoder), load('danger', decoder)])
  } catch { /* Use the live context on browsers without offline decoding. */ }
}

// Equal-power envelopes avoid a dip halfway between unrelated tracks.
// Short linear segments let a new transition interrupt an unfinished fade.
function fade(param: AudioParam, now: number, duration: number, incoming: boolean) {
  const start = incoming ? 0 : param.value
  param.cancelScheduledValues(now)
  param.setValueAtTime(start, now)
  for (let i = 1; i <= 24; i++) {
    const t = i / 24
    const level = incoming ? Math.sin(t * Math.PI / 2) : start * Math.cos(t * Math.PI / 2)
    param.linearRampToValueAtTime(level, now + t * duration)
  }
}

function createMusic(setBlocked: (blocked: boolean) => void) {
  const context = new AudioContext()
  const update = () => setBlocked(context.state !== 'running')
  context.onstatechange = update
  update()
  const master = context.createGain()
  master.connect(context.destination)
  let current: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | undefined
  let revision = 0

  function fadeOut(duration: number) {
    if (!current) return
    const { source, gain } = current
    const now = context.currentTime
    fade(gain.gain, now, duration, false)
    source.stop(now + duration)
    current = undefined
  }

  async function sync(track: Track | null, volume: number) {
    const id = ++revision
    master.gain.setTargetAtTime(volume / 100 * .55, context.currentTime, .025)
    if (!track) return fadeOut(.35)
    if (!volume || current?.track === track) return
    try {
      const buffer = await load(track, context)
      if (revision !== id) return
      const source = context.createBufferSource()
      const gain = context.createGain()
      source.buffer = buffer
      source.loop = true
      source.connect(gain).connect(master)
      source.onended = () => { source.disconnect(); gain.disconnect() }
      const duration = !current ? .12 : track === 'prologue' || current.track === 'prologue' ? .55 : 1.2
      fadeOut(duration)
      fade(gain.gain, context.currentTime, duration, true)
      source.start()
      current = { track, source, gain }
    } catch { /* A failed preload is evicted so a later gesture can retry. */ }
  }

  function visibility() {
    if (document.hidden) void context.suspend().catch(() => {})
    else if (context.state !== 'running') void context.resume().catch(() => {})
  }
  return { sync, visibility, dispose() { context.onstatechange = null; revision++; void context.close() } }
}

export function useGameMusic(phase: GameState['phase'], risk: number, intro = false) {
  const [musicVolume, onMusicVolume] = useState(initialVolume)
  const [blocked, setBlocked] = useState(false)
  const track = musicFor(phase, risk, intro)
  const player = useRef<ReturnType<typeof createMusic> | null>(null)
  const enabled = musicVolume > 0
  useEffect(() => { if (enabled) preloadMusic() }, [enabled])
  useEffect(() => {
    function start() {
      if (!window.AudioContext) return
      if (player.current) return player.current.visibility()
      if (!musicVolume || !track) return
      try {
        player.current = createMusic(setBlocked)
        player.current.visibility()
        void player.current.sync(track, musicVolume)
      } catch { /* Keep gameplay available without audio. */ }
    }
    const visibility = () => player.current?.visibility()
    document.addEventListener('pointerdown', start, true)
    document.addEventListener('keydown', start, true)
    document.addEventListener('click', start, true)
    document.addEventListener('visibilitychange', visibility)
    if (player.current) void player.current.sync(track, musicVolume)
    else start()
    return () => {
      document.removeEventListener('pointerdown', start, true)
      document.removeEventListener('keydown', start, true)
      document.removeEventListener('click', start, true)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [track, musicVolume])
  useEffect(() => () => { player.current?.dispose(); player.current = null }, [])
  return { blocked, resumeMusic: () => player.current?.visibility(), musicVolume, onMusicVolume(value: number) {
    if (!player.current && value && window.AudioContext) {
      try { player.current = createMusic(setBlocked); player.current.visibility() } catch { /* Audio unavailable. */ }
    }
    onMusicVolume(value)
    try { localStorage.setItem(storageKey, String(value)) } catch { /* Session only. */ }
  } }
}

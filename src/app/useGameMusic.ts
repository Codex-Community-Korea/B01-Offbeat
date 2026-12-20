import { useEffect, useRef, useState } from 'react'
import { riskDisplay } from '../shared/riskDisplay'
import type { GameState } from '../shared'

const storageKey = 'rumor.music.volume'
const files = { main: 'main.wav', danger: 'danger.wav' }
type Track = keyof typeof files

export function musicFor(phase: GameState['phase'], risk: number): Track | null {
  if (phase === 'ending') return null
  return phase !== 'title' && risk >= riskDisplay.danger ? 'danger' : 'main'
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

function createMusic() {
  const context = new AudioContext()
  const master = context.createGain()
  master.connect(context.destination)
  const buffers = new Map<Track, Promise<AudioBuffer>>()
  let current: { track: Track; source: AudioBufferSourceNode; gain: GainNode } | undefined
  let revision = 0

  function load(track: Track) {
    const cached = buffers.get(track)
    if (cached) return cached
    const promise = fetch(import.meta.env.BASE_URL + 'music/' + files[track])
      .then(response => {
        if (!response.ok) throw Error('Unavailable music')
        return response.arrayBuffer()
      })
      .then(data => context.decodeAudioData(data))
    buffers.set(track, promise)
    return promise
  }

  function fadeOut(duration: number) {
    if (!current) return
    const { source, gain } = current
    const now = context.currentTime
    const level = gain.gain.value
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(level, now)
    gain.gain.linearRampToValueAtTime(0, now + duration)
    source.stop(now + duration)
    current = undefined
  }

  async function sync(track: Track | null, volume: number) {
    const id = ++revision
    master.gain.setTargetAtTime(volume / 100 * .55, context.currentTime, .025)
    if (!track) return fadeOut(.35)
    if (!volume || current?.track === track) return
    try {
      const buffer = await load(track)
      if (revision !== id) return
      const source = context.createBufferSource()
      const gain = context.createGain()
      source.buffer = buffer
      source.loop = true
      source.connect(gain).connect(master)
      source.onended = () => { source.disconnect(); gain.disconnect() }
      const duration = current ? 1.25 : .45
      fadeOut(duration)
      gain.gain.setValueAtTime(0, context.currentTime)
      gain.gain.linearRampToValueAtTime(1, context.currentTime + duration)
      source.start()
      current = { track, source, gain }
    } catch { buffers.delete(track) }
  }

  function visibility() {
    if (document.hidden) void context.suspend().catch(() => {})
    else void context.resume().catch(() => {})
  }
  return { sync, visibility, dispose() { revision++; void context.close() } }
}

export function useGameMusic(phase: GameState['phase'], risk: number) {
  const [musicVolume, onMusicVolume] = useState(initialVolume)
  const track = musicFor(phase, risk)
  const player = useRef<ReturnType<typeof createMusic> | null>(null)
  useEffect(() => {
    function start() {
      if (!window.AudioContext || player.current || !musicVolume) return
      try {
        player.current = createMusic()
        player.current.visibility()
        void player.current.sync(track, musicVolume)
      } catch { /* Keep gameplay available without audio. */ }
    }
    const visibility = () => player.current?.visibility()
    document.addEventListener('pointerdown', start)
    document.addEventListener('keydown', start)
    document.addEventListener('visibilitychange', visibility)
    void player.current?.sync(track, musicVolume)
    return () => {
      document.removeEventListener('pointerdown', start)
      document.removeEventListener('keydown', start)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [track, musicVolume])
  useEffect(() => () => { player.current?.dispose(); player.current = null }, [])
  return { musicVolume, onMusicVolume(value: number) {
    if (!player.current && value && window.AudioContext) {
      try { player.current = createMusic(); player.current.visibility() } catch { /* Audio unavailable. */ }
    }
    onMusicVolume(value)
    try { localStorage.setItem(storageKey, String(value)) } catch { /* Session only. */ }
  } }
}

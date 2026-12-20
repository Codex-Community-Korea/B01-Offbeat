import { expect, it } from 'vitest'
import { musicFor } from '../src/app/useGameMusic'

it('changes music at 70% actual risk and restores morning when risk falls', () => {
  expect(musicFor('select', 69)).toBe('main')
  expect(musicFor('settlement', 70)).toBe('danger')
  expect(musicFor('payment', 95)).toBe('danger')
  expect(musicFor('shop', 65)).toBe('main')
  expect(musicFor('ending', 100)).toBeNull()
  expect(musicFor('title', 100)).toBe('main')
})

it('plays Gatehouse only during narration and respects endings', () => {
  expect(musicFor('title', 0, true)).toBe('prologue')
  expect(musicFor('title', 0, false)).toBe('main')
  expect(musicFor('select', 0, false)).toBe('main')
  expect(musicFor('ending', 100, true)).toBeNull()
})

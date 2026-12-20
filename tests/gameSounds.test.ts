import { expect, it } from 'vitest'
import { gameSounds } from '../src/app/useGameSfx'
import { sampleState as state } from './fixtures/sampleState'
import type { GameState } from '../src/shared'

it('distinguishes card completion, deselection and resident choice', () => {
  const pair: GameState = { ...state, selection: { ...state.selection, place: 'forest', entity: 'gold' } }
  const full: GameState = { ...pair, selection: { ...pair.selection, property: 'multiply' } }
  expect(gameSounds(pair, full)).toEqual([['card_select'], ['ready', 85]])
  expect(gameSounds(full, pair)).toEqual([['back']])
  expect(gameSounds(full, { ...full, residentId: 'child' })).toEqual([['child']])
})

it('only plays purchase and keep sounds for changed state', () => {
  const shop: GameState = { ...state, phase: 'shop' }
  expect(gameSounds(shop, { ...shop })).toEqual([])
  expect(gameSounds(shop, { ...shop, shopPurchases: ['oblivion'] })[1][0]).toBe('remove')
  const keep: GameState = { ...state, phase: 'keep' }
  expect(gameSounds(keep, { ...keep, storedCard: 'gold' })).toEqual([['keep']])
})

it.each(['success','bankruptcy','collapse'] as const)('plays %s once, including late text updates', ending => {
  const end: GameState = { ...state, phase: 'ending', ending }
  expect(gameSounds(state, end).map(([key]) => key)).toEqual(
    ending === 'success' ? ['stamp','success'] : [ending,'failure'])
  expect(gameSounds(end, { ...end, turnTexts: { ...end.turnTexts } })).toEqual([])
  expect(gameSounds(end, { ...state, runId: 'another' })).toEqual([])
})

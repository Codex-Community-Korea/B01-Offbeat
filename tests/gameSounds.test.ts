import { expect, it } from 'vitest'
import { gameSounds } from '../src/app/useGameSfx'
import { sampleState as state } from './fixtures/sampleState'
import type { GameState } from '../src/shared'

it('distinguishes card completion, deselection and resident choice', () => {
  const pair: GameState = { ...state, selection: { ...state.selection, place: 'forest', entity: 'gold' } }
  const full: GameState = { ...pair, selection: { ...pair.selection, property: 'multiply' } }
  expect(gameSounds(pair, full)).toEqual([['card_select'], ['ready', 85]])
  expect(gameSounds(full, pair)).toEqual([['card_deselect']])
  expect(gameSounds(full, { ...full, residentId: 'child' })).toEqual([['child']])
})

it('only plays purchase sounds for changed state', () => {
  const shop: GameState = { ...state, phase: 'shop' }
  expect(gameSounds(shop, { ...shop })).toEqual([])
  expect(gameSounds(shop, { ...shop, shopPurchases: ['oblivion'] })[1][0]).toBe('remove')
})

it.each(['success','bankruptcy','collapse'] as const)('plays %s once, including late text updates', ending => {
  const end: GameState = { ...state, phase: 'ending', ending }
  expect(gameSounds(state, end).map(([key]) => key)).toEqual(
    ending === 'success' ? ['payment_stamp','success'] : [ending === 'collapse' ? 'village_collapse' : ending,'failure'])
  expect(gameSounds(end, { ...end, turnTexts: { ...end.turnTexts } })).toEqual([])
  expect(gameSounds(end, { ...state, runId: 'another' })).toEqual([])
})

it('separates the initial reveal from a paid new day', () => {
  expect(gameSounds({...state, phase:'title'}, state)).toEqual([['map_unfold'],['card_shuffle',510]])
  expect(gameSounds({...state, phase:'payment'}, {...state,day:2})).toEqual(
    [['payment_stamp'],['day_start',270],['card_shuffle',850]])
})

it('plays a heartbeat on crossing 80 only, and relief on falling risk', () => {
  const turn = {growthEvents:[],comboEvents:[]} as unknown as GameState['history'][number]
  const change = (before:number, after:number) => gameSounds({...state,risk:before},
    {...state,phase:'settlement',risk:after,history:[turn]}).map(([key])=>key)
  expect(change(79,80)).toEqual(['rumor_create','danger_heartbeat'])
  expect(change(80,82)).toEqual(['rumor_create','risk_up'])
  expect(change(82,70)).toEqual(['rumor_create','risk_down'])
})

it('gives discovery priority over village chatter and ignores text updates', () => {
  const turn = {growthEvents:[{}],comboEvents:[],firstDiscovery:true} as unknown as GameState['history'][number]
  const next:GameState = {...state,phase:'settlement',history:[turn]}
  expect(gameSounds(state,next)).toEqual([['rumor_create',210],['special_rumor',430]])
  expect(gameSounds(next,{...next,turnTexts:{}})).toEqual([])
  expect(gameSounds(state,{...next,history:[{...turn,firstDiscovery:false}]})).toContainEqual(['village_murmur',440])
})

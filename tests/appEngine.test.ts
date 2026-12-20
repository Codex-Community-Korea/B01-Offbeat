import { mapView } from '../src/app/MapPanel'
import { expect, it } from 'vitest'
import { gameReducer } from '../src/app/gameStore'
import { getClue } from '../src/game'
import { createGame, buildRumorTextRequest } from '../src/game'
import { defaultConfig, recipes, type SpecialRecipeId } from '../src/shared'
import { getRumorFallback } from '../src/ai/fallback'
import { makeSelectState } from './helpers/baselineRunner'

it('routes seven reference hands through app settlement, fallback, shop, payment and restart', () => {
  let state = gameReducer(createGame(1, defaultConfig, 'app'), { type: 'START' })
  const route: SpecialRecipeId[] = ['golden_tree', 'gold_eater', 'infinite_crystal',
    'golden_tree', 'sacred_well', 'tree_of_time', 'infinite_crystal']
  for (const [i, id] of route.entries()) {
    const [place, entity, property] = recipes[id].cards
    const resident = [1, 4, 6].includes(i) ? 'priest' : 'merchant'
    const { hand } = makeSelectState(i+1, state.gold, state.risk, state.activeRumors, state,
      { place, entity, property }, resident)
    state = { ...state, hand }
    expect(getClue(state)).not.toBeNull()
    for (const card of recipes[id].cards) state = gameReducer(state, { type: 'SELECT_CARD', id: card })
    state = gameReducer(state, { type: 'SELECT_RESIDENT', id: resident })
    state = gameReducer(state, { type: 'CONFIRM' })
    expect(state.phase).toBe('settlement')
    const request = buildRumorTextRequest(state.runId, state.history[i], state.activeRumors)!
    const text = getRumorFallback(request)
    const action = { type: 'TEXT', day: state.day, runId: state.runId, text } as const
    expect(gameReducer(state, { ...action, runId: 'old' })).toBe(state)
    state = gameReducer(state, action)
    expect(state.phase).toBe('settlement')
    expect(state.turnTexts[i+1]).toEqual(text)
    if (i === 6) state = gameReducer(state, { type: 'SKIP_SHOP' })
    else {
      state = gameReducer(state, { type: 'OPEN_SHOP' })
      state = gameReducer(state, { type: 'GO_KEEP' })
      state = gameReducer(state, { type: 'GO_PAY' })
    }
    expect(state.phase).toBe('payment')
    state = gameReducer(state, { type: 'PAY' })
  }
  expect(state.ending).toBe('success')
  const next = gameReducer(state, { type: 'RESTART', seed: 2, runId: 'new' })
  expect(next.discoveredRecipes).toEqual(state.discoveredRecipes)
  expect(next.turnTexts).toEqual({})
})

it('places new rumors at their assigned slots and removes temporary effects next day', () => {
  const state = createGame(1, defaultConfig, 'map')
  const selected = makeSelectState(1, state.gold, state.risk, [], state,
    { place: 'forest', entity: 'gold', property: 'multiply' }, 'merchant')
  const settled = gameReducer(selected, { type: 'CONFIRM' })
  expect(mapView(settled).objects).toContainEqual(expect.objectContaining({
    recipeId: 'golden_tree', slotId: settled.activeRumors[0].slotId, state: 'new',
  }))
  const generic = makeSelectState(2, settled.gold, settled.risk, settled.activeRumors, settled,
    { place: 'forest', entity: 'water', property: 'multiply' }, 'merchant')
  const second = gameReducer(generic, { type: 'CONFIRM' })
  expect(mapView(second).objects.map(o => o.state)).toEqual(['active', 'effect'])
  expect(mapView({ ...second, phase: 'select', day: 3 }).objects.map(o => o.state)).toEqual(['active'])
})

it('settles before text arrives and accepts a late reply only for its original run and day', () => {
  const initial = createGame(7, defaultConfig, 'first')
  const selected = makeSelectState(1, initial.gold, initial.risk, [], initial,
    { place: 'forest', entity: 'gold', property: 'multiply' }, 'merchant')
  const settled = gameReducer(selected, { type: 'CONFIRM' })
  expect(settled.phase).toBe('settlement')
  expect(settled.turnTexts).toEqual({})
  const text = getRumorFallback(buildRumorTextRequest('first', settled.history[0], settled.activeRumors)!)
  const reply = { type: 'TEXT', runId: 'first', day: 1, text } as const
  const keep = gameReducer(settled, { type: 'SKIP_SHOP' })
  const tomorrow = gameReducer(gameReducer(keep, { type: 'GO_PAY' }), { type: 'PAY' })
  expect(tomorrow.day).toBe(2)
  expect(gameReducer(tomorrow, { ...reply, day: 2 })).toBe(tomorrow)
  const updated = gameReducer(tomorrow, reply)
  expect(updated.phase).toBe('select')
  expect(updated.turnTexts[1]).toEqual(text)
  expect(updated.discoveredRecipes[0].description).toBe(text.eventDescription)
  expect(gameReducer(updated, reply)).toBe(updated)
  const restarted = gameReducer(tomorrow, { type: 'RESTART', seed: 8, runId: 'second' })
  expect(gameReducer(restarted, reply)).toBe(restarted)
})

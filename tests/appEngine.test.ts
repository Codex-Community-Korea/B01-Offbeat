import { expect, it } from 'vitest'
import { gameReducer } from '../src/app/gameStore'
import { dailyClue } from '../src/app/gameViews'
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
    expect(dailyClue(state)).not.toBeNull()
    for (const card of recipes[id].cards) state = gameReducer(state, { type: 'SELECT_CARD', id: card })
    state = gameReducer(state, { type: 'SELECT_RESIDENT', id: resident })
    state = gameReducer(state, { type: 'CONFIRM' })
    expect(state.phase).toBe('resolving')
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

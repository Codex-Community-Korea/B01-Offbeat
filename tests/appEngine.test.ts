import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { existsSync } from 'node:fs'
import { assetList } from '../src/assets/manifest'
import VillageMap from '../src/ui/components/VillageMap'
import { mapView } from '../src/app/MapPanel'
import { expect, it } from 'vitest'
import { gameReducer, notebookEntries } from '../src/app/gameStore'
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
    const view = mapView(state)
    const html = renderToStaticMarkup(createElement(VillageMap, view))
    expect(html).toContain('/assets/map/map-base.png')
    expect(html).toContain('/assets/objects/obj-' + id + '.png')
    const pack = view.objects.find(o => o.recipeId === 'gold_eater')
    if (state.day === 4) {
      expect(pack?.quantity).toBe(1)
      expect(view.chains).toHaveLength(2)
    }
    if (state.day === 5) {
      expect(pack?.quantity).toBe(2)
      expect(html).toContain('×2')
    }
    if (state.day === 6) expect(view.objects.some(o => o.state === 'effect')).toBe(true)
    if (state.day === 7) expect(html).not.toContain('obj-tree_of_time.png')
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
  const pending = notebookEntries(settled)
  expect(pending[0].description).toBe(text.eventDescription)
  const earlyRestart = gameReducer(settled, { type: 'RESTART', runId: 'restart', seed: 42 })
  expect(earlyRestart.discoveredRecipes).toEqual(pending)
  const ai = { ...text, eventDescription: '숲에 금빛 열매가 맺혔다.', source: 'ai' as const }
  const resolved = gameReducer(settled, { type: 'TEXT', runId: 'first', day: 1, text: ai })
  expect(notebookEntries(resolved)[0].description).toBe(ai.eventDescription)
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

it('loads the 25 declared assets and drops forgotten objects from the shop map', () => {
  expect(assetList).toHaveLength(25)
  for (const asset of assetList) expect(existsSync('public' + asset.path), asset.path).toBe(true)
  const initial = createGame(1, defaultConfig, 'forget')
  const selected = makeSelectState(1, initial.gold, initial.risk, [], initial,
    { place: 'forest', entity: 'gold', property: 'multiply' }, 'merchant')
  const settled = gameReducer(selected, { type: 'CONFIRM' })
  const shop = gameReducer(settled, { type: 'OPEN_SHOP' })
  expect(mapView(shop).objects).toHaveLength(1)
  const removed = gameReducer(shop, { type: 'BUY', id: 'oblivion', targetRumorId: shop.activeRumors[0].id })
  expect(mapView(removed)).toEqual({ objects: [], chains: [] })
  expect(renderToStaticMarkup(createElement(VillageMap, mapView(removed)))).not.toContain('obj-golden_tree.png')
})

it('renders the cursed market for settlement only', () => {
  const state = createGame(1, defaultConfig, 'market')
  const selected = makeSelectState(1, state.gold, state.risk, [], state,
    { place: 'market', entity: 'gold', property: 'curse' }, 'merchant')
  const settled = gameReducer(selected, { type: 'CONFIRM' })
  expect(renderToStaticMarkup(createElement(VillageMap, mapView(settled)))).toContain('obj-cursed_market.png')
  expect(mapView(gameReducer(settled, { type: 'OPEN_SHOP' })).objects).toEqual([])
})

it.each(['', '이전 판의 기록'])('이월한 설명 "%s"은 빈 기록, 재발견, AI 도착 및 재시작에서 유지된다', description => {
  const prior = [{ id: 'golden_tree' as const, description }]
  const initial = createGame(7, defaultConfig, 'carried', prior)
  expect(notebookEntries(initial)).toEqual(prior)
  const selected = makeSelectState(1, initial.gold, initial.risk, [], initial,
    { place: 'forest', entity: 'gold', property: 'multiply' }, 'merchant')
  const settled = gameReducer(selected, { type: 'CONFIRM' })
  const text = getRumorFallback(buildRumorTextRequest('carried', settled.history[0], settled.activeRumors)!)
  const updated = gameReducer(settled, { type: 'TEXT', runId: 'carried', day: 1,
    text: { ...text, source: 'ai', eventDescription: '이번 판의 소문' } })
  expect(notebookEntries(updated)).toEqual(prior)
  expect(gameReducer(updated, { type: 'RESTART', seed: 8, runId: 'next' }).discoveredRecipes).toEqual(prior)
})

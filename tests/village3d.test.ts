import { expect, test } from 'vitest'
import { mapView } from '../src/app/MapPanel'
import { gameReducer } from '../src/app/gameStore'
import { createGame } from '../src/game'
import { defaultConfig, slotsByPlace, specialRecipeIds, type GameEvent, type RecipeId } from '../src/shared'
import { slots, ground } from '../src/three/slots'
import { model } from '../src/three/Rumors'
import { village } from '../src/three/world'

test('all eight slot IDs have unique positions on the terrain', () => {
  expect(Object.keys(slots).sort()).toEqual(Object.values(slotsByPlace).flat().sort())
  expect(new Set(Object.values(slots).map((p) => p.join())).size).toBe(8)
  for (const [x, y, z] of Object.values(slots)) {
    expect(y).toBe(ground(x, z))
    expect((x / 8.65) ** 2 + (z / 5.35) ** 2).toBeLessThan(1)
  }
})

test.each<RecipeId>([...specialRecipeIds, 'generic'])('%s has a finite luminous mesh', (id) => {
  const { lit, solid } = model(id)
  expect(lit.getAttribute('position').count).toBeGreaterThan(0)
  for (const g of [lit, solid]) {
    expect(g.getAttribute('position').array.every(Number.isFinite)).toBe(true)
    g.dispose()
  }
})

test('terrain is repeatable and contains no invalid coordinates', () => {
  const a = village(),
    b = village()
  for (const key of ['solid', 'lit'] as const) {
    const points = a[key].getAttribute('position').array
    expect(points.every(Number.isFinite)).toBe(true)
    expect(points.every((n, i) => n === b[key].getAttribute('position').array[i])).toBe(true)
    a[key].dispose()
    b[key].dispose()
  }
})

function run(seed: number) {
  let state = createGame(seed, defaultConfig, 'scene')
  function send(event: GameEvent) {
    state = gameReducer(state, event)
    return state
  }
  send({ type: 'START' })
  return {
    send,
    turn(id: RecipeId, priest = false) {
      const hand = id === 'generic' ? (['market', 'gold', 'heal'] as const) : defaultConfig.recipes[id].cards
      for (const card of hand) send({ type: 'SELECT_CARD', id: card })
      send({ type: 'SELECT_RESIDENT', id: priest ? 'priest' : 'merchant' })
      const result = send({ type: 'CONFIRM' })
      expect(result.phase).toBe('settlement')
      expect(result.history.at(-1)?.recipeId).toBe(id)
      return result
    },
  }
}

test('seven real deals, delayed growth, one-shot effect and restart', () => {
  const { turn, send } = run(1784)
  const route = [
    'golden_tree',
    'gold_eater',
    'infinite_crystal',
    'golden_tree',
    'sacred_well',
    'tree_of_time',
    'infinite_crystal',
  ] as const
  for (const [i, id] of route.entries()) {
    const s = turn(id, [1, 4, 6].includes(i))
    const snapshot = structuredClone(s)
    const view = mapView(s)
    expect(s).toEqual(snapshot)
    expect(view.objects.filter((o) => o.state === 'effect')).toHaveLength(id === 'tree_of_time' ? 1 : 0)
    if (i >= 1) expect(view.objects.find((o) => o.recipeId === 'gold_eater')?.quantity).toBe(i >= 4 ? 2 : 1)
    const next = send({ type: 'SKIP_SHOP' })
    expect(mapView(next).objects.some((o) => o.state === 'effect')).toBe(false)
    if (next.phase === 'keep') send({ type: 'GO_PAY' })
    const paid = send({ type: 'PAY' })
    if (i === 6) expect(paid).toMatchObject({ gold: 4899, risk: 56, ending: 'success' })
  }
  expect(mapView(send({ type: 'RESTART', runId: 'next', seed: 2 })).objects).toEqual([])
})

test('oblivion removes a visible object', () => {
  const { turn, send } = run(1784)
  const s = turn('golden_tree')
  expect(mapView(s).objects).toHaveLength(1)
  send({ type: 'OPEN_SHOP' })
  expect(mapView(send({ type: 'BUY', id: 'oblivion', targetRumorId: s.activeRumors[0].id })).objects).toEqual(
    [],
  )
})

test.each(['generic', 'cursed_market'] as const)('%s occupies no slot after settlement', (id) => {
  const { turn, send } = run(id === 'generic' ? 1784 : 2)
  const s = turn(id)
  expect(s.activeRumors).toHaveLength(0)
  expect(mapView(s).objects).toEqual([{ slotId: 'market_1', state: 'effect', quantity: 1, recipeId: id }])
  expect(mapView(send({ type: 'OPEN_SHOP' })).objects).toEqual([])
})

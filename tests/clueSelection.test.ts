import { expect, it } from 'vitest'
import { getClue } from '../src/game/notebook'
import { confirmTurn } from '../src/game/turn'
import { v13 } from '../src/shared'
import { sampleState } from './fixtures/sampleState'

it('손패에서 미발견 소문을 우선하고 없으면 가능한 알려진 소문을 반환한다', () => {
  expect(getClue(sampleState)?.recipeId).toBe('golden_tree')
  const knownTree = [{ id: 'golden_tree' as const, description: '첫 열매' }]
  expect(getClue(sampleState.hand, knownTree)?.recipeId).toBe('infinite_crystal')
  expect(getClue(['forest', 'gold', 'multiply'], knownTree)?.recipeId).toBe('golden_tree')
  expect(getClue(['forest', 'gold'], knownTree)).toBeNull()
})

it('마을 상태와 설정이 주어지면 수량 한도와 금지 장소를 적용한다', () => {
  const settled = confirmTurn({
    ...sampleState, residentId: 'merchant',
    selection: { place: 'forest', entity: 'gold', property: 'multiply' },
  }, v13)
  const config = {
    ...v13,
    recipes: { ...v13.recipes, golden_tree: { ...v13.recipes.golden_tree, maxQuantity: 1 } },
  }
  expect(getClue({ ...sampleState, activeRumors: settled.activeRumors }, config)?.recipeId).toBe('infinite_crystal')
  expect(getClue({ ...sampleState, hand: ['market', 'gold', 'curse'], bannedPlaceToday: 'market' })).toBeNull()
})

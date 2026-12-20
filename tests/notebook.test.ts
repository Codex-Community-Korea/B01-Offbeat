import { expect, it } from 'vitest'
import { special } from '../src/ai/fallback'
import { createNotebookStorage, getClue } from '../src/game/notebook'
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

it('저장소에서 첫 설명을 유지하고 재접속할 때 미완성 기록을 기본 설명으로 복구한다', () => {
  const data = new Map<string, string>()
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) }
  const notebook = createNotebookStorage(() => storage)
  notebook.save([
    { id: 'golden_tree', description: '' },
    { id: 'gold_eater', description: '' },
    { id: 'generic', description: '일반 소문' },
  ])
  notebook.save([{ id: 'golden_tree', description: '첫 열매' }])
  notebook.save([{ id: 'golden_tree', description: '나중 열매' }])

  const reopened = createNotebookStorage(() => storage)
  expect(reopened.load()).toEqual([
    { id: 'golden_tree', description: '첫 열매' },
    { id: 'gold_eater', description: special.gold_eater.eventDescription },
  ])
})

it('저장소 접근이나 JSON 파싱에 실패해도 메모리의 발견 기록을 유지한다', () => {
  const notebook = createNotebookStorage(() => {
    throw new Error('저장소 사용 불가')
  })
  const entry = { id: 'sacred_well' as const, description: '첫 우물' }
  notebook.save([entry])
  const loaded = notebook.load()
  loaded[0].description = '변경'
  expect(notebook.load()).toEqual([entry])
  expect(createNotebookStorage(() => ({ getItem: () => '{', setItem: () => {} })).load()).toEqual([])
})

it('첫 발견의 저장된 기본 설명을 최초 응답으로 갱신하고 재발견의 설명은 무시한다', () => {
  const data = new Map<string, string>()
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) }
  const notebook = createNotebookStorage(() => storage)
  const fallback = { id: 'golden_tree' as const, description: special.golden_tree.eventDescription }
  notebook.save([{ ...fallback, pendingDescription: true }])
  expect(createNotebookStorage(() => storage).load()).toEqual([fallback])

  const firstDescription = { ...fallback, description: '숲길에 금빛 열매가 떨어졌다.' }
  notebook.save([firstDescription])
  notebook.save([{ ...fallback, description: '다른 날의 설명' }])
  expect(createNotebookStorage(() => storage).load()).toEqual([firstDescription])
})

it('keeps first descriptions across both notebook keys and a broken v1 record', () => {
  const data = new Map([
    ['rumor:notebook:v1', '{'],
    ['rumor.discovered.v2', JSON.stringify([{ id: 'golden_tree', description: '첫 열매' }])],
  ])
  const storage = { getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value) }
  const book = createNotebookStorage(() => storage)
  expect(book.load()[0].description).toBe('첫 열매')
  book.save([{ id: 'golden_tree', description: '다른 열매' }, { id: 'gold_eater', description: '발자국' }])
  expect(createNotebookStorage(() => storage).load().map(entry => entry.description))
    .toEqual(['첫 열매', '발자국'])
})

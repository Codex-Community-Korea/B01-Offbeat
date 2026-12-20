import SettlementSheet from '../src/ui/components/SettlementSheet'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { createGame, getHandView, getResidentViews, reduce, type CardId } from '../src/app/mockGame'
import { SelectScreen } from '../src/ui/screens/SelectScreen'

it('renders six V6 cards and reflects swaps and deselection', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  const select = (id: CardId) => {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  const screen = () => renderToStaticMarkup(
    <SelectScreen day={1} hand={getHandView(state)} residents={getResidentViews(state)}
      onSelectCard={select} onSelectResident={() => {}} onConfirm={() => {}} onRestart={() => {}} />,
  )
  expect(screen().match(/class="rum-card"/g)).toHaveLength(6)
  expect(screen().match(/class="rum-resident"/g)).toHaveLength(3)
  expect(screen().match(/disabled=""/g)).toHaveLength(4)
  select('forest')
  select('gold')
  select('multiply')
  expect(screen()).toContain('숲 + 황금 + 증식')
  expect(screen().match(/disabled=""/g)).toHaveLength(2)
  state = reduce(state, { type: 'SELECT_RESIDENT', id: 'merchant' }).state
  expect(screen()).toMatch(/class="table-action confirm"[^>]*?type="button">소문 확정/)
  state = reduce(state, { type: 'SELECT_RESIDENT', id: 'merchant' }).state
  select('mine')
  expect(screen()).toContain('광산 + 황금 + 증식')
  expect(screen().match(/aria-pressed="true"/g)).toHaveLength(3)
  select('mine')
  expect(screen().match(/aria-pressed="true"/g)).toHaveLength(2)
})

it('requires a full hand selection and clears invalid residents', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  function choose(id: 'priest' | 'merchant' | 'child') {
    state = reduce(state, { type: 'SELECT_RESIDENT', id }).state
    return getResidentViews(state).find((resident) => resident.selected)?.id
  }
  expect(choose('merchant')).toBeUndefined()
  for (const id of ['forest', 'gem', 'multiply'] as const) {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  expect(choose('merchant')).toBe('merchant')
  expect(choose('child')).toBe('child')
  expect(choose('child')).toBeUndefined()
  expect(choose('priest')).toBe('priest')
  state = reduce(state, { type: 'SELECT_CARD', id: 'gold' }).state
  expect(state).toMatchObject({ residentId: null })
  expect(choose('priest')).toBeUndefined()
  expect(choose('merchant')).toBe('merchant')
  state = reduce(state, { type: 'SELECT_CARD', id: 'forest' }).state
  expect(state).toMatchObject({ residentId: null })
})

it('settles once after choosing a resident and renders the ledger', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  const confirm = { type: 'CONFIRM', roll: 0.25 } as const
  for (const id of ['forest', 'gold', 'multiply'] as const) {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  expect(reduce(state, confirm).state).toBe(state)
  state = reduce(state, { type: 'SELECT_RESIDENT', id: 'merchant' }).state
  const settled = reduce(state, confirm).state
  if (settled.phase !== 'settlement') throw new Error('Expected settlement')
  expect(settled.result).toMatchObject({
    recipeId: 'golden_tree', totalIncome: 200, riskAfter: 10, goldAfterIncome: 300, fee: 50,
  })
  expect(renderToStaticMarkup(<SettlementSheet result={settled.result} />)).toContain('황금 나무')
  expect(reduce(settled, confirm).state).toBe(settled)
  expect(reduce(settled, { type: 'RESTART' }).state.phase).toBe('title')
})

it('applies one child outcome to a generic rumor', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  for (const id of ['forest', 'gem', 'duplicate'] as const) {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  state = reduce(state, { type: 'SELECT_RESIDENT', id: 'child' }).state
  expect(reduce(state, { type: 'CONFIRM', roll: 0.2 }).state).toMatchObject({
    result: { recipeId: 'generic', totalIncome: 312, riskAfter: 5 },
  })
  expect(reduce(state, { type: 'CONFIRM', roll: 0.8 }).state).toMatchObject({
    result: { totalIncome: 240, riskAfter: 15 },
  })
})

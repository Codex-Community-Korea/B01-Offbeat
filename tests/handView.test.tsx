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
      onSelectCard={select} onSelectResident={() => {}} onRestart={() => {}} />,
  )
  expect(screen().match(/class="rum-card"/g)).toHaveLength(6)
  expect(screen().match(/class="rum-resident"/g)).toHaveLength(3)
  expect(screen().match(/disabled=""/g)).toHaveLength(3)
  select('forest')
  select('gold')
  select('multiply')
  expect(screen()).toContain('숲 + 황금 + 증식')
  expect(screen().match(/disabled=""/g)).toHaveLength(1)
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

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { createGame, getHandView, reduce, type CardId } from '../src/app/mockGame'
import { SelectScreen } from '../src/ui/screens/SelectScreen'

it('renders six V6 cards and reflects swaps and deselection', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  const select = (id: CardId) => {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  const screen = () => renderToStaticMarkup(
    <SelectScreen day={1} hand={getHandView(state)} onSelectCard={select} onRestart={() => {}} />,
  )
  expect(screen().match(/class="rum-card"/g)).toHaveLength(6)
  select('forest')
  select('gold')
  select('multiply')
  expect(screen()).toContain('숲 + 황금 + 증식')
  select('mine')
  expect(screen()).toContain('광산 + 황금 + 증식')
  expect(screen().match(/aria-pressed="true"/g)).toHaveLength(3)
  select('mine')
  expect(screen().match(/aria-pressed="true"/g)).toHaveLength(2)
})

import { describe, expect, it } from 'vitest'
import { createGame, getHandView, reduce, type CardId } from '../src/app/mockGame'

function start() {
  return reduce(createGame(), { type: 'START' }).state
}

function select(...ids: CardId[]) {
  return ids.reduce((state, id) => reduce(state, { type: 'SELECT_CARD', id }).state, start())
}

function selectedIds(state: ReturnType<typeof createGame>) {
  return getHandView(state).filter((card) => card.selected).map((card) => card.id)
}

describe('mock game store', () => {
  it('deals two unique cards per category on the first day', () => {
    const state = start()
    const hand = getHandView(state)

    expect(state).toMatchObject({ phase: 'select', day: 1 })
    expect(new Set(hand.map(({ id }) => id)).size).toBe(6)
    expect(hand.map(({ category }) => category)).toEqual([
      'place', 'place', 'entity', 'entity', 'property', 'property',
    ])
  })

  it('replaces a selection in its category and toggles off a repeated card', () => {
    expect(selectedIds(select('forest', 'gold', 'multiply', 'mine'))).toEqual([
      'mine', 'gold', 'multiply',
    ])
    expect(selectedIds(select('forest', 'gold', 'gold'))).toEqual(['forest'])
  })

  it('ignores selection on the title screen and clears selections on restart', () => {
    const title = createGame()
    expect(reduce(title, { type: 'SELECT_CARD', id: 'forest' }).state).toBe(title)
    const restarted = reduce(select('forest'), { type: 'RESTART' }).state
    expect(restarted.phase).toBe('title')
    expect(selectedIds(reduce(restarted, { type: 'START' }).state)).toEqual([])
  })
})

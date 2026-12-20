import { expect, it } from 'vitest'
import { createGame, reduce, type GameEvent, type CardId, type ResidentId } from '../src/app/mockGame'

function play(roll: number) {
  let state = createGame()
  function send(event: GameEvent) {
    state = reduce(state, event).state
    return state
  }
  send({ type: 'START' })
  function turn(cards: CardId[], id: ResidentId) {
    for (const card of cards) send({ type: 'SELECT_CARD', id: card })
    send({ type: 'SELECT_RESIDENT', id })
    expect(send({ type: 'CONFIRM', roll }).phase).toBe('settlement')
    return send({ type: 'OPEN_SHOP' })
  }
  return { send, turn }
}

const route: CardId[][] = [
  ['forest', 'gold', 'multiply'],
  ['tower', 'gem', 'duplicate'],
  ['forest', 'gold', 'multiply'],
  ['forest', 'gem', 'duplicate'],
  ['tower', 'gem', 'duplicate'],
  ['tower', 'gold', 'multiply'],
  ['forest', 'gem', 'duplicate'],
]

it('plays seven days, carries a card, pays once per day and restarts after escape', () => {
  const { send, turn } = play(0.1)
  for (const [index, cards] of route.entries()) {
    const day = index + 1
    const next = turn(cards, day === 1 || day === 3 ? 'merchant' : 'child')
    if (day < 7) {
      expect(next.phase).toBe('shop')
      if (day === 3) expect(send({ type: 'BUY', id: 'echo' })).toMatchObject({ echoToday: true })
      send({ type: 'GO_KEEP' })
      if (day === 1) {
        expect(send({ type: 'KEEP_CARD', id: 'forest' })).toMatchObject({ keptId: null })
        send({ type: 'KEEP_CARD', id: 'mine' })
      }
      if (day === 3) send({ type: 'KEEP_CARD', id: 'tower' })
      send({ type: 'GO_PAY' })
    } else expect(next.phase).toBe('payment')
    const paid = send({ type: 'PAY' })
    expect(send({ type: 'PAY' })).toBe(paid)
    if (day < 7) {
      expect(paid).toMatchObject({ phase: 'select', day: day + 1 })
      if (paid.phase === 'select') {
        expect(new Set(paid.hand).size).toBe(6)
        if (day === 1) expect(paid.hand).toContain('mine')
        if (day === 3) expect(paid.hand).toContain('tower')
      }
    } else expect(paid).toMatchObject({ phase: 'ending', reason: 'complete', day: 7, gold: 166 })
  }
  expect(send({ type: 'RESTART' })).toEqual(createGame())
})

it('ends immediately when risk reaches 100', () => {
  const { send, turn } = play(0.9)
  for (const cards of route) {
    const next = turn(cards, 'child')
    if (next.phase === 'ending') {
      expect(next.reason).toBe('collapse')
      return
    }
    send({ type: 'GO_KEEP' })
    send({ type: 'GO_PAY' })
    send({ type: 'PAY' })
  }
  throw Error('expected collapse')
})

it('ends when the fee exceeds the balance', () => {
  const { send, turn } = play(0.9)
  for (const cards of [['mine','gem','duplicate'], ['tower','water','heal']] as const) {
    turn([...cards], 'child')
    send({ type: 'GO_KEEP' })
    send({ type: 'GO_PAY' })
    send({ type: 'PAY' })
  }
  expect(send({ type: 'PAY' })).toMatchObject({ phase: 'ending', day: 2, gold: 90, reason: 'unpaid' })
})

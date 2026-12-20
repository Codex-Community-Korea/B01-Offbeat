import { createGame, reduce } from '../src/game'
import { defaultConfig as c } from '../src/shared'
let best = 0
for (let seed = 1; seed < 20000; seed++) {
  let s = createGame(seed, c, 'check')
  const send = (e: any) => (s = reduce(s, e, c).state)
  send({ type: 'START' })
  let i = 0
  for (const r of [
    'golden_tree',
    'gold_eater',
    'infinite_crystal',
    'golden_tree',
    'sacred_well',
    'tree_of_time',
    'infinite_crystal',
  ] as const) {
    const cards = c.recipes[r].cards
    if (!cards.every((id) => s.hand.includes(id))) break
    if (++i > best) {
      console.log(seed, i)
      best = i
    }
    for (const id of cards) send({ type: 'SELECT_CARD', id })
    send({ type: 'SELECT_RESIDENT', id: [2, 5, 7].includes(i) ? 'priest' : 'merchant' })
    for (const type of ['CONFIRM', 'RESOLVE_DONE', 'SKIP_SHOP', ...(i < 7 ? ['GO_PAY'] : []), 'PAY'])
      send({ type })
  }
  if (best >= 7) break
}

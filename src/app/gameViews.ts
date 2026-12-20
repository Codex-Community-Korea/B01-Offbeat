import { getHandView, getResidentViews } from '../game'
import { cards, defaultConfig, residents, type GameState } from '../shared'

export function selectProps(state: GameState) {
  const hand = getHandView(state).map(({ id, state: status }) => ({
    id, ...cards[id], selected: status === 'selected', kept: status === 'kept',
  }))
  const people = getResidentViews(state, defaultConfig).map(view => ({
    ...view, name: residents[view.id].name, selected: view.state === 'selected',
    reason: hand.filter(card => card.selected).length < 3 ? '카드 3장 필요' : view.reason,
  }))
  return { hand, residents: people }
}

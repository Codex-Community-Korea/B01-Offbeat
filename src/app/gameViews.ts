import { getHandView, getResidentViews, previewTurn, type Clue } from '../game'
import { cards, defaultConfig, recipes, residents, specialRecipeIds, type GameState } from '../shared'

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

// The current engine's getClue is a stub. Validate candidates with the engine.
export function dailyClue(state: GameState): Clue | null {
  if (state.phase !== 'select') return null
  let known: Clue | null = null
  for (const recipeId of specialRecipeIds) {
    const [place, entity, property] = recipes[recipeId].cards
    const selection = { place, entity, property }
    if (!Object.values(selection).every(id => state.hand.includes(id))) continue
    const preview = previewTurn({ ...state, selection, residentId: 'merchant' }, defaultConfig)
    if (preview?.recipeId !== recipeId) continue
    const clue = { recipeId, ...selection }
    if (!state.discoveredRecipes.some(entry => entry.id === recipeId)) return clue
    known ??= clue
  }
  return known
}

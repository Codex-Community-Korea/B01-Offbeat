import { defaultConfig, specialRecipeIds, type BalanceConfig, type CardId, type GameState, type SpecialRecipeId } from '../shared'
import type { RumorCards } from '../shared/ai'

import { countRumors } from './rumors'

export type Clue = RumorCards & { recipeId: SpecialRecipeId }
type Entries = GameState['discoveredRecipes']


export function getClue(
  ...args: [state: GameState, config?: BalanceConfig] | [hand: readonly CardId[], discovered: readonly Entries[number][]]
): Clue | null {
  const [input, options] = args
  const state = 'hand' in input ? input : undefined
  if (state && state.phase !== 'select') return null
  const hand = 'hand' in input ? input.hand : input
  const discovered = state?.discoveredRecipes ?? (Array.isArray(options) ? options : [])
  const config = options && 'recipes' in options ? options : defaultConfig
  const counts = countRumors(state?.activeRumors ?? [])
  const handIds = new Set(hand)
  const discoveredIds = new Set(discovered.map(entry => entry.id))
  let known: Clue | null = null

  for (const recipeId of specialRecipeIds) {
    const [place, entity, property] = config.recipes[recipeId].cards
    if (place === state?.bannedPlaceToday || !handIds.has(place) || !handIds.has(entity) || !handIds.has(property)) continue
    if (recipeId !== 'cursed_market' && recipeId !== 'tree_of_time'
      && counts[recipeId] >= config.recipes[recipeId].maxQuantity) continue

    const clue = { recipeId, place, entity, property }
    if (!discoveredIds.has(recipeId)) return clue
    known ??= clue
  }
  return known
}

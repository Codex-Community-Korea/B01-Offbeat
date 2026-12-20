const cards = {
  forest: { category: 'place', name: '숲' },
  mine: { category: 'place', name: '광산' },
  gold: { category: 'entity', name: '황금' },
  gem: { category: 'entity', name: '보석' },
  multiply: { category: 'property', name: '증식' },
  duplicate: { category: 'property', name: '복제' },
} as const

export const cardCategories = ['place', 'entity', 'property'] as const

export type CardCategory = typeof cardCategories[number]
export type CardId = keyof typeof cards

type SelectedCards = Record<CardCategory, CardId | null>

export type GameState =
  | { phase: 'title' }
  | { phase: 'select'; day: number; hand: readonly CardId[]; selection: SelectedCards }

export type GameEvent =
  | { type: 'START' }
  | { type: 'SELECT_CARD'; id: CardId }
  | { type: 'RESTART' }

// Matches the first-day sample in the game API handoff.
const firstHand = ['forest', 'mine', 'gold', 'gem', 'multiply', 'duplicate'] as const

export function createGame(): GameState {
  return { phase: 'title' }
}

export function reduce(state: GameState, event: GameEvent): { state: GameState } {
  switch (event.type) {
    case 'START':
      if (state.phase !== 'title') return { state }
      return {
        state: {
          phase: 'select',
          day: 1,
          hand: firstHand,
          selection: { place: null, entity: null, property: null },
        },
      }
    case 'SELECT_CARD': {
      if (state.phase !== 'select' || !state.hand.includes(event.id)) return { state }
      const { category } = cards[event.id]
      const nextCard = state.selection[category] === event.id ? null : event.id
      return {
        state: { ...state, selection: { ...state.selection, [category]: nextCard } },
      }
    }
    case 'RESTART':
      return { state: createGame() }
  }
}

export function getHandView(state: GameState) {
  if (state.phase !== 'select') return []

  return state.hand.map((id) => {
    const card = cards[id]
    return { id, ...card, selected: state.selection[card.category] === id }
  })
}

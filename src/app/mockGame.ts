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

const residents = [
  { id: 'merchant', name: '상인', effectText: '수익 +10% (최소 50G) · 위험 +5%p' },
  { id: 'priest', name: '사제', effectText: '위험 −5%p' },
  { id: 'child', name: '아이', effectText: '반반 확률로 수익 +30% 또는 위험 +10%p' },
] as const

export type ResidentId = typeof residents[number]['id']

function residentRestriction(selection: SelectedCards, id: ResidentId) {
  if (cardCategories.some((category) => !selection[category])) return '카드 3장 필요'
  if (id === 'priest' && selection.entity === 'gold') return '황금 소문은 거절합니다'
}

export type GameState =
  | { phase: 'title' }
  | { phase: 'select'; day: number; hand: readonly CardId[]; selection: SelectedCards; residentId: ResidentId | null }

export type GameEvent =
  | { type: 'START' }
  | { type: 'SELECT_CARD'; id: CardId }
  | { type: 'SELECT_RESIDENT'; id: ResidentId }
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
          residentId: null,
          selection: { place: null, entity: null, property: null },
        },
      }
    case 'SELECT_CARD': {
      if (state.phase !== 'select' || !state.hand.includes(event.id)) return { state }
      const { category } = cards[event.id]
      const nextCard = state.selection[category] === event.id ? null : event.id
      const selection = { ...state.selection, [category]: nextCard }
      const residentId = state.residentId && residentRestriction(selection, state.residentId)
        ? null
        : state.residentId
      return { state: { ...state, selection, residentId } }
    }
    case 'SELECT_RESIDENT': {
      if (state.phase !== 'select' || residentRestriction(state.selection, event.id)) return { state }
      const residentId = state.residentId === event.id ? null : event.id
      return { state: { ...state, residentId } }
    }
    case 'RESTART':
      return { state: createGame() }
  }
}

export function getResidentViews(state: GameState) {
  if (state.phase !== 'select') return []
  return residents.map((resident) => {
    const reason = residentRestriction(state.selection, resident.id)
    const selected = state.residentId === resident.id
    return { ...resident, selected, reason }
  })
}

export function getHandView(state: GameState) {
  if (state.phase !== 'select') return []

  return state.hand.map((id) => {
    const card = cards[id]
    return { id, ...card, selected: state.selection[card.category] === id }
  })
}

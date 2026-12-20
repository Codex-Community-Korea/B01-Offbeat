import { cardIds } from './ids.ts'
import type { CardCategory, EntityId, PlaceId, PropertyId, RecipeId, ResidentId } from './ids'
import type { PersistentRecipeId, TurnText } from './types'

export type RumorCards = { place: PlaceId; entity: EntityId; property: PropertyId }
export type TodayResult = {
  income: 'low' | 'normal' | 'high'
  riskChange: 'down' | 'same' | 'up'
}

type TextRequest = { runId: string; day: number; requestId: string }

export type RumorTextRequest = TextRequest & {
  cards: RumorCards
  recipeId: RecipeId
  residentId: ResidentId
  risk: number
  todayResult: TodayResult
  activeRecipeIds: PersistentRecipeId[]
  effectSummary: string
}

export type ClueTextRequest = TextRequest & Pick<RumorCards, 'place' | 'entity'>
export type RumorTextResponse = Pick<TextRequest, 'requestId'> & TurnText
export type ClueTextResponse = Pick<TextRequest, 'requestId'> & {
  clueText: string
  source: TurnText['source']
}

export const rumorTextLimits = {
  rumorTitle: 16,
  rumorText: 70,
  residentDialogue: 50,
  eventDescription: 60,
} as const
export const clueTextLimit = 50

// 당일 납부액 대비 수익 등급. 대사 분류에만 사용한다.
export const highIncomeFeeMultiplier = 2

export function isCardId<C extends CardCategory>(
  category: C, value: unknown,
): value is typeof cardIds[C][number] {
  return cardIds[category].some(id => id === value)
}

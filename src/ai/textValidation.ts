import { cards } from '../shared/cards.ts'
import { cardIds, type EntityId, type PlaceId } from '../shared/ids.ts'
import { recipes } from '../shared/recipes.ts'
import { clueTextLimit, type TodayResult } from '../shared/ai.ts'

export function isValidAiText(value: unknown, limit: number): value is string {
  if (typeof value !== 'string' || !value.trim() || [...value].length > limit) return false
  const normalized = value.normalize('NFKC')
  if (/[\p{N}%\p{Cc}\p{Cf}]|퍼센트|골드|\bG\b/iu.test(normalized)) return false
  return !/한다\s*한다더라|(?:는다|인다|진다)대|(?:는다|인다|진다)더라더라/.test(normalized)
}

function compact(text: string): string {
  return text.normalize('NFKC').replace(/\s+/gu, '')
}

const hiddenClueTerms = [
  ...cardIds.property.map(id => cards[id].name),
  ...Object.values(recipes).map(recipe => recipe.name),
].map(compact)

export function validateClueText(value: unknown, place: PlaceId, entity: EntityId): string | null {
  if (!isValidAiText(value, clueTextLimit)) return null
  const clue = value.trim()
  const placeName = cards[place].name
  if (!clue.includes(placeName) || !/(?:대|더라)[.!?]?$/.test(clue) || /[.!?].+/.test(clue)) return null

  // 우물처럼 장소 이름에 대상 이름이 포함될 때는 공개된 장소 부분만 제외한다.
  const normalized = compact(clue)
  const withoutPlace = normalized.replaceAll(compact(placeName), '')
  if (withoutPlace.includes(compact(cards[entity].name))
    || hiddenClueTerms.some(term => normalized.includes(term))) return null
  return clue
}

/** Only reject a direct assertion about the village's net change in the event sentence. */
export function validateRumorEvent(value: unknown, limit: number, change: TodayResult['riskChange']): value is string {
  if (!isValidAiText(value, limit)) return false
  const subject = '(?:마을의\\s*)?(?:불안|의심)(?:이|은|도)\\s*(?:조금|더|크게|한결|한층)?\\s*'
  const easing = new RegExp(subject + '(?:가라앉았다|누그러졌다|줄었다)(?![가-힣])')
  const rising = new RegExp(subject + '(?:커졌다|짙어졌다|늘었다|높아졌다)(?![가-힣])')
  return (change === 'down' || !easing.test(value)) && (change === 'up' || !rising.test(value))
}

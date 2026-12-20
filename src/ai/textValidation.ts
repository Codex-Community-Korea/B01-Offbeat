import { clueTextLimit } from '../shared/ai.ts'
import { special } from './fallback.ts'
import { cards } from '../shared/cards.ts'

export function isValidAiText(value: unknown, limit: number): value is string {
  if (typeof value !== 'string' || !value.trim() || [...value].length > limit) return false
  const normalized = value.normalize('NFKC')
  if (/[\p{N}%\p{Cc}\p{Cf}]|퍼센트|골드|\bG\b/iu.test(normalized)) return false
  return !/한다\s*한다더라|(?:는다|인다|진다)대|(?:는다|인다|진다)더라더라|[가-힣][는인]한대/.test(normalized)
}

export function parseClueText(output: { clueText?: unknown }, place: string, entity: string): string | null {
  if (!isValidAiText(output.clueText, clueTextLimit)) return null
  const clue = output.clueText.trim()
  if (!clue.includes(place) || !/(?:대|더라)[.!?]?$/.test(clue) ||
      /[.!?].+/.test(clue)) return null

  // 장소 이름 자체에 대상이 포함되는 경우(우물 / 물)는 공개된 장소를 제외하고 검사한다.
  const normalized = clue.normalize('NFKC').replace(/\s+/gu, '')
  const withoutPlace = normalized.replaceAll(place, '')
  const hiddenTerms = [
    ...Object.values(cards).filter(card => card.category === 'property').map(card => card.name),
    ...Object.values(special).map(text => text.rumorTitle),
  ]
  if (withoutPlace.includes(entity) ||
      hiddenTerms.some(term => normalized.includes(term.replace(/\s+/gu, '')))) return null
  return clue
}

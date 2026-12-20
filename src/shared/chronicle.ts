import { isCardId, rumorTextLimits, type RumorCards } from './ai.ts'
import { specialRecipeIds, type EndingId, type RecipeId, type ResidentId } from './ids.ts'
import { recipes } from './recipes.ts'
import { residents } from './residents.ts'
import type { PersistentRecipeId, TurnResult, TurnText } from './types.ts'

export const chronicleMaxBytes = 16 * 1024
export const chronicleLimits = { title: 20, minParagraphs: 3, maxParagraphs: 5, paragraph: 240, minBody: 300, maxBody: 600 }
export const chronicleTimeoutMs = 8000

type ChronicleDay = Pick<TurnResult, 'day' | 'recipeId' | 'residentId' | 'residentOutcome' |
  'totalIncome' | 'productionIncome' | 'riskBefore' | 'riskAfter'> & {
  cards: RumorCards
  text: TurnText | null
  combos: TurnResult['comboEvents']
  growthDays: number[]
}

const persistentIds = ['golden_tree', 'gold_eater', 'infinite_crystal', 'sacred_well'] as const

export type ChronicleFacts = {
  ending: EndingId
  daysPlayed: number
  finalGold: number
  finalRisk: number
  totalIncome: number
  bestProduction: number | null
  days: ChronicleDay[]
  activeRumors: { recipeId: PersistentRecipeId; quantity: number; createdDay: number }[]
  counts: Record<PersistentRecipeId, number>
  discovered: (typeof specialRecipeIds)[number][]
}

export type ChronicleRequest = { runId: string; requestId: string; facts: ChronicleFacts }
export type ChronicleText = { title: string; paragraphs: string[] }
export type ChronicleResponse = { requestId: string; runId: string } & (
  { source: 'ai' } & ChronicleText | { source: 'fallback' }
)

export function chronicleRequestId(runId: string): string {
  return runId + '-chronicle'
}

function object(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

function includes(value: unknown, choices: readonly string[]): value is string {
  return typeof value === 'string' && choices.includes(value)
}

function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

function plainText(value: unknown, max: number): value is string {
  return typeof value === 'string' && [...value].length <= max && !/[\p{Cc}\p{Cf}]/u.test(value)
}

const textKeys = ['rumorTitle', 'rumorText', 'residentDialogue', 'eventDescription'] as const

function isRecipe(value: unknown): value is RecipeId {
  return value === 'generic' || includes(value, specialRecipeIds)
}

function validCombo(value: unknown): boolean {
  if (object(value, ['kind', 'from', 'to', 'value'])) {
    return integer(value.value, 1) && (
      (value.kind === 'convert' && value.from === 'golden_tree' && value.to === 'gold_eater')
      || (value.kind === 'amplify' && value.from === 'infinite_crystal' && value.to === 'gold_eater')
    )
  }
  return object(value, ['kind', 'from', 'value']) && value.kind === 'double'
    && includes(value.from, ['tree_of_time', 'echo']) && integer(value.value, 1)
}

function validDay(value: unknown, index: number): value is ChronicleDay {
  if (!object(value, ['day', 'recipeId', 'residentId', 'residentOutcome', 'totalIncome',
    'productionIncome', 'riskBefore', 'riskAfter', 'cards', 'text', 'combos', 'growthDays'])) return false
  const { day, recipeId, residentId, residentOutcome, cards, text, combos, growthDays,
    totalIncome, productionIncome, riskBefore, riskAfter } = value
  if (day !== index + 1 || !isRecipe(recipeId) || !includes(residentId, Object.keys(residents))
    || (residentId === 'child' ? !includes(residentOutcome, ['child_gold', 'child_risk']) : residentOutcome !== residentId)
    || !integer(totalIncome) || !integer(productionIncome, 0, totalIncome)
    || !integer(riskBefore, 0, 100) || !integer(riskAfter, 0, 100)
    || !object(cards, ['place', 'entity', 'property']) || !isCardId('place', cards.place)
    || !isCardId('entity', cards.entity) || !isCardId('property', cards.property)
    || !Array.isArray(combos) || combos.length > 3 || !combos.every(validCombo)
    || !Array.isArray(growthDays) || growthDays.length > 2 || !growthDays.every(item => integer(item, index + 1, 8))) return false

  if (recipeId !== 'generic' && !recipes[recipeId].cards.every((id, position) =>
    id === [cards.place, cards.entity, cards.property][position])) return false

  return text === null || (object(text, [...textKeys, 'source']) && includes(text.source, ['ai', 'fallback'])
    && textKeys.every(key => plainText(text[key], rumorTextLimits[key])))
}

export function isChronicleRequest(value: unknown): value is ChronicleRequest {
  if (!object(value, ['runId', 'requestId', 'facts']) || typeof value.runId !== 'string'
    || !/^[A-Za-z0-9_-]{1,80}$/.test(value.runId) || value.requestId !== chronicleRequestId(value.runId)) return false
  const facts = value.facts
  if (!object(facts, ['ending', 'daysPlayed', 'finalGold', 'finalRisk', 'totalIncome', 'bestProduction',
    'days', 'activeRumors', 'counts', 'discovered'])) return false
  const { ending, daysPlayed, finalGold, finalRisk, totalIncome, bestProduction, days, activeRumors, counts, discovered } = facts
  if (!includes(ending, ['success', 'bankruptcy', 'collapse']) || !integer(daysPlayed, 1, 7)
    || !integer(finalGold) || !integer(finalRisk, 0, 100) || !integer(totalIncome)
    || (ending === 'success' && daysPlayed !== 7) || (ending === 'collapse') !== (finalRisk === 100)
    || !Array.isArray(days) || days.length !== daysPlayed || !days.every(validDay)
    || days.reduce((sum, day) => sum + day.totalIncome, 0) !== totalIncome
    || (Math.max(0, ...days.map(day => day.productionIncome)) || null) !== bestProduction
    || !Array.isArray(activeRumors) || activeRumors.length > 6
    || !object(counts, persistentIds) || !Array.isArray(discovered)
    || discovered.length > specialRecipeIds.length || new Set(discovered).size !== discovered.length
    || !discovered.every(id => includes(id, specialRecipeIds))) return false

  const tally: Record<string, number> = { golden_tree: 0, gold_eater: 0, infinite_crystal: 0, sacred_well: 0 }
  for (const item of activeRumors) {
    if (!object(item, ['recipeId', 'quantity', 'createdDay']) || !includes(item.recipeId, persistentIds)
      || !integer(item.quantity, 1, item.recipeId === 'gold_eater' ? 2 : 1)
      || !integer(item.createdDay, 1, daysPlayed) || days[item.createdDay - 1].recipeId !== item.recipeId) return false
    tally[item.recipeId] += item.quantity
  }
  return persistentIds.every(id => counts[id] === tally[id])
}

export function validateChronicleText(value: unknown, facts: ChronicleFacts): ChronicleText | null {
  if (typeof value !== 'object' || value === null || !('title' in value) || !('paragraphs' in value)) return null
  const { title, paragraphs } = value
  const limits = chronicleLimits
  const koreanLine = (line: unknown, max: number): line is string =>
    plainText(line, max) && /[가-힣]/u.test(line) && !/[\p{N}<>]/u.test(line.normalize('NFKC'))
  if (!koreanLine(title, limits.title) || !Array.isArray(paragraphs)
    || !integer(paragraphs.length, limits.minParagraphs, limits.maxParagraphs)
    || !paragraphs.every(line => koreanLine(line, limits.paragraph))) return null

  const body = paragraphs.map(line => line.trim())
  const length = body.reduce((sum, line) => sum + [...line].length, 0)
  if (!integer(length, limits.minBody, limits.maxBody)) return null

  const story = [title, ...body].join(' ').normalize('NFKC').replace(/\s+/gu, '')
  const selected = new Set(facts.days.map(day => day.residentId))
  if (Object.entries(residents).some(([id, resident]) => !selected.has(id as ResidentId) && story.includes(resident.name))) return null

  const appeared = new Set(facts.days.flatMap(day => [day.recipeId, ...day.combos.flatMap(combo => [combo.from, combo.to])]))
  for (const rumor of facts.activeRumors) appeared.add(rumor.recipeId)
  if (specialRecipeIds.some(id => !appeared.has(id) && story.includes(recipes[id].name.replace(/\s+/gu, '')))) return null

  return { title: title.trim(), paragraphs: body }
}

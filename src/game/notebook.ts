import { defaultConfig, specialRecipeIds, type BalanceConfig, type CardId, type GameState, type SpecialRecipeId, type TurnResult } from '../shared'
import type { RumorCards } from '../shared/ai'
import { getRumorPreview, special } from '../ai/fallback'
import { countRumors } from './rumors'

export type Clue = RumorCards & { recipeId: SpecialRecipeId }
type Entries = GameState['discoveredRecipes']
type NotebookStorage = Pick<Storage, 'getItem' | 'setItem'>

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

function describeRecipe(recipeId: SpecialRecipeId, risk?: number): string {
  const [place, entity, property] = defaultConfig.recipes[recipeId].cards
  return getRumorPreview({ recipeId, cards: { place, entity, property }, risk }).eventDescription
}

export function rememberDiscoveredRecipe(
  entries: Entries, { recipeId, riskAfter }: Pick<TurnResult, 'recipeId' | 'riskAfter'>,
): Entries {
  if (recipeId === 'generic' || entries.some(entry => entry.id === recipeId)) return entries
  return [...entries, { id: recipeId, description: describeRecipe(recipeId, riskAfter), pendingDescription: true }]
}

const storageKey = 'rumor:notebook:v1'

function isSpecialId(id: unknown): id is SpecialRecipeId {
  return typeof id === 'string' && Object.hasOwn(special, id)
}

function mergeEntries(...sources: Iterable<unknown>[]): Entries {
  const entries = new Map<SpecialRecipeId, Entries[number]>()
  for (const source of sources) {
    for (const value of source) {
      if (!value || typeof value !== 'object' || !('id' in value) || !('description' in value)) continue
      const { id, description } = value
      if (!isSpecialId(id) || typeof description !== 'string' || [...description].length > 60) continue
      const pending = 'pendingDescription' in value && value.pendingDescription === true
      const existing = entries.get(id)
      const text = description.trim()
      if (!existing?.description || (existing.pendingDescription && !pending && text)) {
        entries.set(id, pending ? { id, description: text, pendingDescription: true } : { id, description: text })
      }
    }
  }
  return [...entries.values()]
}

export function createNotebookStorage(
  getStorage: () => NotebookStorage | undefined = () => typeof window === 'undefined' ? undefined : window.localStorage,
) {
  let memory: Entries = []

  function readKey(key: string) {
    try {
      const saved: unknown = JSON.parse(getStorage()?.getItem(key) ?? 'null')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  }

  // feat/app과 feat/game의 확정 기록도 읽되 대기 중인 설명은 v1에서만 관리한다.
  function read() {
    return mergeEntries(readKey(storageKey), memory, readKey('rumor.discovered.v2'))
  }

  return {
    load(): Entries {
      // 다시 연 게임에서는 이전 실행의 AI 응답이 돌아오지 않는다.
      memory = fillPendingDescriptions(read(), [], true)
      return memory.map(entry => ({ ...entry }))
    },
    save(entries: readonly Entries[number][]): void {
      memory = mergeEntries(read(), entries)
      try {
        getStorage()?.setItem(storageKey, JSON.stringify(memory))
      } catch {
        // 저장소에 쓸 수 없는 세션에서는 메모리의 발견 기록을 유지한다.
      }
    },
  }
}

export function fillPendingDescriptions(entries: Entries, history: GameState['history'] = [], recoverLegacy = false): Entries {
  return entries.map(entry => {
    const { id, description, pendingDescription } = entry
    // v1 저장소만 빈 설명을 미완성으로 간주한다. v2에서 이월된 빈 문자열은 보존한다.
    if (!isSpecialId(id) || (!pendingDescription && !(recoverLegacy && !description))) return entry
    const firstTurn = history.find(turn => turn.recipeId === id)
    return { id, description: description || describeRecipe(id, firstTurn?.riskAfter) }
  })
}

export const { load: loadDiscoveredRecipes, save: saveDiscoveredRecipes } = createNotebookStorage()

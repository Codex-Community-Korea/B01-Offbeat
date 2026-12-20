import { highIncomeFeeMultiplier, isCardId } from '../shared/ai'
import type { RumorTextRequest, TodayResult } from '../shared/ai'
import type { GameState, TurnResult } from '../shared/types'

function getTodayResult({ totalIncome, fee, riskBefore, riskAfter }: TurnResult): TodayResult {
  const riskChange = riskAfter > riskBefore ? 'up' : riskAfter < riskBefore ? 'down' : 'same'
  if (totalIncome <= 0 || totalIncome < fee) return { income: 'low', riskChange }
  if (totalIncome >= fee * highIncomeFeeMultiplier) return { income: 'high', riskChange }
  return { income: 'normal', riskChange }
}

function getEffectSummary(turn: TurnResult): string {
  const effects: string[] = []
  if (turn.producedGems) effects.push('괴물이 황금을 먹고 만든 보석을 팔았다.')
  if (turn.producedGoldResource > turn.consumedGoldResource) effects.push('나무에서 거둔 황금을 팔았다.')
  if (turn.instantIncome) effects.push('오늘 퍼뜨린 소문에서 바로 수익이 생겼다.')
  if (turn.residentBonus) effects.push('주민의 도움으로 수익이 늘었다.')
  return effects.join(' ')
}

export function buildRumorTextRequest(
  runId: GameState['runId'], turn: TurnResult, activeRumors: GameState['activeRumors'],
): RumorTextRequest | null {
  const { cards: { place, entity, property }, day, recipeId, residentId, riskAfter } = turn
  if (!isCardId('place', place) || !isCardId('entity', entity) || !isCardId('property', property)) return null

  return {
    runId,
    day,
    requestId: runId + '-d' + day,
    cards: { place, entity, property },
    recipeId,
    residentId,
    risk: riskAfter,
    todayResult: getTodayResult(turn),
    activeRecipeIds: [...new Set(activeRumors.map(rumor => rumor.recipeId))],
    effectSummary: getEffectSummary(turn),
  }
}

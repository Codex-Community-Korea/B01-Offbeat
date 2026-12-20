import { getRumorFallback } from '../ai/fallback'
import { buildRumorTextRequest } from './rumorTextContext'
import { isCardId } from '../shared/ai'
import { chronicleRequestId, isChronicleRequest, chronicleMaxBytes, type ChronicleRequest } from '../shared/chronicle'
import type { EndingSummary, GameState } from '../shared/types'
import { countRumors } from './rumors'

export function buildChronicleRequest(state: GameState, summary: EndingSummary): ChronicleRequest | null {
  if (state.phase !== 'ending' || summary.ending !== state.ending) return null

  const days: ChronicleRequest['facts']['days'] = []
  for (const turn of [...state.history].sort((left, right) => left.day - right.day)) {
    const { place, entity, property } = turn.cards
    if (!isCardId('place', place) || !isCardId('entity', entity) || !isCardId('property', property)) return null
    let text = state.turnTexts[turn.day]
    if (turn.day === summary.daysPlayed && !text?.residentDialogue.trim()) {
      const input = buildRumorTextRequest(state.runId, turn, state.activeRumors)
      if (input) text = getRumorFallback(input)
    }
    days.push({
      day: turn.day, recipeId: turn.recipeId, residentId: turn.residentId, residentOutcome: turn.residentOutcome,
      cards: { place, entity, property }, text: text ? {
        rumorTitle: text.rumorTitle, rumorText: text.rumorText, residentDialogue: text.residentDialogue,
        eventDescription: text.eventDescription, source: text.source,
      } : null,
      totalIncome: turn.totalIncome, productionIncome: turn.productionIncome,
      riskBefore: turn.riskBefore, riskAfter: turn.riskAfter,
      combos: turn.comboEvents,
      growthDays: turn.growthEvents.map(event => event.effectiveDay),
    })
  }

  const request = {
    runId: state.runId,
    requestId: chronicleRequestId(state.runId),
    facts: {
      ending: summary.ending, daysPlayed: summary.daysPlayed, finalGold: summary.finalGold, finalRisk: state.risk,
      totalIncome: summary.totalIncome, bestProduction: summary.bestChain?.amount ?? null, days,
      activeRumors: state.activeRumors.map(({ recipeId, quantity, createdDay }) => ({ recipeId, quantity, createdDay })),
      counts: countRumors(state.activeRumors),
      discovered: state.discoveredRecipes.map(entry => entry.id).filter(id => id !== 'generic'),
    },
  }
  return isChronicleRequest(request) && new TextEncoder().encode(JSON.stringify(request)).byteLength <= chronicleMaxBytes
    ? request : null
}

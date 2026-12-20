import { isValidAiText } from '../ai/textValidation';
import type { GameState, TurnResult, TurnText } from '../shared';
import { rumorTextLimits, type RumorCards } from '../shared/ai';
import { getRumorPreview } from '../ai/fallback';

export function discoveryFallback(recipeId: TurnResult['recipeId'], cards: TurnResult['cards'], risk: number) {
  return getRumorPreview({ recipeId, cards: cards as RumorCards, risk }).eventDescription;
}

function validAiText(text: TurnText) {
  return (Object.keys(rumorTextLimits) as (keyof typeof rumorTextLimits)[]).every(key => {
    return isValidAiText(text[key], rumorTextLimits[key]);
  });
}

export function attachTurnText(state: GameState, runId: string, day: number, text: TurnText): GameState {
  if (runId !== state.runId) return state;
  const turn = state.history.find(result => result.day === day);
  if (!turn || ('requestId' in text && text.requestId !== `${runId}-d${day}`)) return state;
  const { rumorTitle, rumorText, residentDialogue, eventDescription, source } = text;
  if (source === 'ai' && !validAiText(text)) return state;
  const stored: TurnText = { rumorTitle, rumorText, residentDialogue, eventDescription, source };
  const description = eventDescription;
  const activeRumors = state.activeRumors.map(r =>
    r.createdDay === day && !r.description ? { ...r, description } : r);
  const discoveredRecipes = turn.firstDiscovery === true && turn.genericReason === null
    && state.turnTexts[day]?.source !== 'ai'
    ? state.discoveredRecipes.map(entry => {
      if (entry.id !== turn.recipeId || entry.description !== discoveryFallback(turn.recipeId, turn.cards, turn.riskAfter)) return entry;
      return { id: entry.id, description: source === 'ai' ? description : entry.description };
    })
    : state.discoveredRecipes;
  return {
    ...state, activeRumors, discoveredRecipes,
    turnTexts: { ...state.turnTexts, [day]: stored },
  };
}

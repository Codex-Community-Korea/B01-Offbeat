import type { GameState, TurnText } from '../shared';

export function attachTurnText(state: GameState, runId: string, day: number, text: TurnText): GameState {
  if (runId !== state.runId) return state;
  const description = text.eventDescription;
  const activeRumors = state.activeRumors.map(r =>
    r.createdDay === day && !r.description ? { ...r, description } : r);
  const discoveredRecipes = state.discoveredRecipes.map(entry => {
    if (entry.id === 'generic' || (entry.description && !entry.pendingDescription)) return entry;
    const first = state.history.find(result => result.recipeId === entry.id && result.genericReason === null);
    return first?.day === day ? { id: entry.id, description } : entry;
  });
  return {
    ...state, activeRumors, discoveredRecipes,
    turnTexts: { ...state.turnTexts, [day]: { ...text } },
  };
}

import type { EndingSummary, GameState, RecipeId } from '../shared';
import { headlines, villageTexts } from '../shared/endingTexts';
import { noIncome, lastTurnIndex } from '../shared/recipes';
import { countRumors } from './rumors';

function describeVillage(state: GameState, ending: EndingSummary['ending']): string[] {
  if (!state.activeRumors.length) return [villageTexts.quiet];
  const counts = countRumors(state.activeRumors);
  const changes: string[] = [];
  if (counts.golden_tree) changes.push(villageTexts.trees(counts.golden_tree));
  if (counts.gold_eater) changes.push(villageTexts.monsters(counts.gold_eater));
  if (counts.infinite_crystal) changes.push(villageTexts.crystals(counts.infinite_crystal));
  changes.push(villageTexts.well(Boolean(counts.sacred_well)), villageTexts.risk(ending, state.risk));
  return changes;
}

export function buildEndingSummary(state: GameState, startDiscovered: RecipeId[]): EndingSummary | null {
  const { ending, history } = state;
  if (ending === null) return null;

  // 붕괴일은 소문 기록에는 남지만 실제 지급된 수익에는 포함되지 않는다.
  const unpaid = ending === 'collapse' ? history.at(lastTurnIndex) : undefined;
  let totalIncome = noIncome;
  let bestChain: EndingSummary['bestChain'] = null;
  for (const turn of history) {
    if (turn === unpaid) continue;
    totalIncome += turn.totalIncome;
    const { productionIncome: amount, day, recipeId } = turn;
    if (amount > (bestChain?.amount ?? noIncome)) bestChain = { day, recipeId, amount };
  }

  const known = new Set(startDiscovered);
  return {
    ending, headline: headlines[ending], daysPlayed: history.length, finalGold: state.gold,
    totalIncome, bestChain,
    rumors: history.map(({ day, recipeId, cards, residentId }) =>
      ({ day, recipeId, cards: { ...cards }, residentId })),
    villageChanges: describeVillage(state, ending),
    newlyDiscovered: state.discoveredRecipes.map(entry => entry.id).filter(id => !known.has(id)),
  };
}

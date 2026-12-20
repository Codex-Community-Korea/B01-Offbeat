import { discoveryFallback } from './turnText';
import { wrongPhase } from './devWarn';
import {
  cards, residents, type BalanceConfig, type EntityId, type GameState, type PersistentRecipeId,
  type PropertyId, type ResidentId, type TurnResult,
} from '../shared';
import { startDay } from '../shared/fees';
import { baseMultiplier, noIncome, noRiskChange } from '../shared/recipes';
import { countRumors, feedMonsters, placeRumor } from './rumors';
import { createRng } from './rng';

type ChildOutcome = 'gold' | 'risk' | null;
type TurnChanges = Pick<GameState, 'activeRumors' | 'gold' | 'risk' | 'discoveredRecipes'
  | 'echoPending' | 'bannedPlaceToday' | 'lastResidentId' | 'phase' | 'ending'>;
type ComputedTurn = { result: TurnResult; changes: TurnChanges };

export function getFee(state: GameState, config: BalanceConfig): number {
  return config.fees[state.day - startDay];
}

function validSelection(state: GameState) {
  const { place, entity, property } = state.selection;
  const { residentId } = state;
  if (state.phase !== 'select' || !place || !entity || !property || !residentId) return null;
  if (place === state.bannedPlaceToday || cards[place].category !== 'place'
    || cards[entity].category !== 'entity' || cards[property].category !== 'property') return null;
  if (residentId === 'priest' && (entity === 'gold' || state.lastResidentId === 'priest')) return null;
  return { selected: { place, entity, property }, residentId };
}

function residentEffect(
  id: ResidentId, base: number, upgraded: boolean, outcome: ChildOutcome, config: BalanceConfig,
): { residentOutcome: TurnResult['residentOutcome']; residentBonus: number; risk: number } {
  const { merchant, priest, child } = config.residents;
  switch (id) {
    case 'merchant': {
      const rate = upgraded ? merchant.upgradedRate : merchant.bonusRate;
      return { residentOutcome: id, residentBonus: Math.max(merchant.minBonus, Math.floor(base * rate)),
        risk: merchant.risk };
    }
    case 'priest':
      return { residentOutcome: id, residentBonus: noIncome, risk: priest.risk };
    case 'child':
      return outcome === 'gold'
        ? { residentOutcome: 'child_gold', residentBonus: Math.floor(base * child.bonusRate), risk: noRiskChange }
        : { residentOutcome: 'child_risk', residentBonus: noIncome, risk: child.risk };
  }
}

function production(
  counts: ReturnType<typeof countRumors>, timeTree: boolean, echo: boolean, config: BalanceConfig,
) {
  const { golden_tree: trees, gold_eater: monsters, infinite_crystal: crystals } = counts;
  const { golden_tree, gold_eater } = config.recipes;
  const producedGoldResource = trees * golden_tree.goldPerTree;
  const converted = Math.min(producedGoldResource, monsters * gold_eater.goldPerMonster);
  const producedGems = converted * gold_eater.gemsPerGold;
  const gemMultiplier = config.crystalMultiplierBase ** crystals;
  const productionMultiplier = Math.min(config.maxProductionMultiplier, Math.max(
    timeTree ? config.recipes.tree_of_time.multiplier : baseMultiplier,
    echo ? config.echoMultiplier : baseMultiplier,
  ));
  const gold = (producedGoldResource - converted) * config.goldSalePrice;
  const gems = producedGems * config.gemSalePrice * gemMultiplier;
  const productionIncome = Math.floor((gold + gems) * productionMultiplier);
  const goldIncome = Math.floor(gold * productionMultiplier);
  const gemIncome = productionIncome - goldIncome;
  const incomeBreakdown: TurnResult['incomeBreakdown'] = [];
  if (goldIncome) incomeBreakdown.push({ source: '황금 판매', amount: goldIncome });
  if (gemIncome) incomeBreakdown.push({ source: '보석 판매', amount: gemIncome });

  const comboEvents: TurnResult['comboEvents'] = [];
  if (converted) {
    comboEvents.push({ kind: 'convert', from: 'golden_tree', to: 'gold_eater', value: converted });
    if (producedGems && gemMultiplier > baseMultiplier) {
      comboEvents.push({ kind: 'amplify', from: 'infinite_crystal', to: 'gold_eater', value: gemMultiplier });
    }
  }
  if (productionIncome && productionMultiplier > baseMultiplier) {
    comboEvents.push({ kind: 'double', from: timeTree ? 'tree_of_time' : 'echo', value: productionMultiplier });
  }
  return {
    producedGoldResource, consumedGoldResource: converted, producedGems,
    gemMultiplier, productionMultiplier, productionIncome, incomeBreakdown, comboEvents,
  };
}

// 미리보기에서도 동일한 계산을 사용한다. 아이의 두 결과는 호출자가 각각 지정한다.
export function computeTurn(
  state: GameState, config: BalanceConfig, childOutcome: ChildOutcome,
): ComputedTurn | null {
  const input = validSelection(state);
  if (!input || (input.residentId === 'child' && childOutcome === null)) return null;
  const { selected, residentId } = input;
  const { activeRumors, ...placement } = placeRumor(state, selected, residentId, config);
  const { recipeId } = placement;
  const counts = countRumors(activeRumors);
  const sales = production(counts, recipeId === 'tree_of_time', state.echoPending, config);
  const { incomeBreakdown, productionIncome } = sales;

  const riskBreakdown: TurnResult['riskBreakdown'] = [];
  for (const id of Object.keys(counts) as PersistentRecipeId[]) {
    if (!counts[id]) continue;
    const recipe = config.recipes[id];
    riskBreakdown.push({ source: `${recipe.name} ×${counts[id]}`, delta: recipe.risk * counts[id] });
  }

  let instantIncome = noIncome;
  if (recipeId === 'generic') {
    const effect = config.propertyEffects[selected.property as PropertyId];
    instantIncome = Math.floor(config.entityBase[selected.entity as EntityId] * effect.multiplier);
    riskBreakdown.push({ source: '일반 소문', delta: effect.risk });
  } else if (recipeId === 'cursed_market' || recipeId === 'tree_of_time') {
    if (recipeId === 'cursed_market') instantIncome = config.recipes.cursed_market.instantIncome;
    const recipe = config.recipes[recipeId];
    riskBreakdown.push({ source: recipe.name, delta: recipe.risk });
  }
  if (instantIncome) incomeBreakdown.push({ source: '즉시 수익', amount: instantIncome });
  const base = productionIncome + instantIncome;
  const { residentOutcome, residentBonus, risk } = residentEffect(
    residentId, base, state.ownedGoldenTongue, childOutcome, config,
  );
  const source = residents[residentId].name;
  if (residentBonus) incomeBreakdown.push({ source: `${source} 보너스`, amount: residentBonus });
  if (risk) riskBreakdown.push({ source, delta: risk });
  const totalIncome = base + residentBonus;
  const riskDelta = riskBreakdown.reduce((sum, item) => sum + item.delta, noRiskChange);
  const riskAfter = Math.min(config.collapseRisk, Math.max(config.minRisk, state.risk + riskDelta));

  const collapsed = riskAfter >= config.collapseRisk;
  const goldAfterIncome = collapsed ? state.gold : state.gold + totalIncome;
  const growth = collapsed
    ? { activeRumors, growthEvents: [] }
    : feedMonsters(activeRumors, counts.golden_tree >= counts.gold_eater, state.day, config);
  const firstDiscovery = recipeId !== 'generic' && !state.discoveredRecipes.some(r => r.id === recipeId);
  const discoveredRecipes = firstDiscovery
    ? [...state.discoveredRecipes, { id: recipeId, description: discoveryFallback(recipeId, selected, riskAfter) }]
    : state.discoveredRecipes;
  return {
    result: {
      ...placement, ...sales, firstDiscovery, cards: selected, day: state.day, residentId, residentOutcome,
      instantIncome, residentBonus, totalIncome, riskBefore: state.risk, riskDelta, riskAfter, riskBreakdown,
      goldBefore: state.gold, goldAfterIncome, fee: getFee(state, config), growthEvents: growth.growthEvents,
    },
    changes: {
      activeRumors: growth.activeRumors, discoveredRecipes, gold: goldAfterIncome, risk: riskAfter,
      phase: 'resolving', ending: null,
      lastResidentId: residentId, echoPending: false,
      bannedPlaceToday: recipeId === 'cursed_market' ? 'market' : null,
    },
  };
}

export function confirmTurn(state: GameState, config: BalanceConfig): GameState {
  if (state.phase !== 'select') return wrongPhase(state, 'CONFIRM');
  if (!validSelection(state)) return state;
  const outcome = state.residentId === 'child'
    ? (createRng(state.seed, state.day, 'child')() < config.residents.child.chance ? 'gold' : 'risk')
    : null;
  const turn = computeTurn(state, config, outcome);
  if (!turn) return state;
  return {
    ...state, ...turn.changes,
    history: [...state.history, turn.result],
  };
}

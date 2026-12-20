import { canBuy, computeTurn, getFee, previewTurn, selectResident } from '../src/game';
import { cards, recipes, type ActiveRumor, type BalanceConfig, type CardId, type GameState,
  type RecipeId, type ResidentId, type UpgradeId } from '../src/shared';
import { lookupRecipeIn } from '../src/shared/recipes';
import { residentIds, type Purchase, type Selection, type SimulationPolicy, type SimulationTurn } from './simGame';

type Level = 'novice' | 'regular' | 'skilled';
const upgradeIds = ['golden_tongue', 'echo', 'oblivion'] as const;

function combinations(state: GameState): Selection[] {
  const places = state.hand.filter(id => cards[id].category === 'place');
  const entities = state.hand.filter(id => cards[id].category === 'entity');
  const properties = state.hand.filter(id => cards[id].category === 'property');
  return places.flatMap(place => entities.flatMap(entity => properties.map(property => ({place,entity,property}))));
}

function potential(id: RecipeId, state: GameState, config: BalanceConfig): number {
  const active = state.activeRumors;
  const trees = active.filter(r => r.recipeId === 'golden_tree').reduce((sum,r)=>sum+r.quantity,0);
  const monsters = active.filter(r => r.recipeId === 'gold_eater').reduce((sum,r)=>sum+r.quantity,0);
  const crystals = active.filter(r => r.recipeId === 'infinite_crystal').length;
  const saleDiff = config.gemSalePrice * (config.crystalMultiplierBase ** crystals) - config.goldSalePrice;
  switch (id) {
    case 'golden_tree': return monsters > trees ? config.goldSalePrice + saleDiff : config.goldSalePrice;
    case 'gold_eater': return trees > monsters ? saleDiff : 20;
    case 'infinite_crystal': return Math.min(trees,monsters) * config.gemSalePrice * config.crystalMultiplierBase ** crystals;
    case 'sacred_well': return state.risk >= 35 ? 165 : 30;
    default: return 0;
  }
}

function score(state: GameState, config: BalanceConfig, level: Level): number {
  const preview = previewTurn(state, config);
  if (!preview) return -Infinity;
  const { dayTotal, recipeId } = preview;
  const fee = getFee(state, config);
  const options = 'a' in dayTotal
    ? [[dayTotal.a, dayTotal.chance], [dayTotal.b, 1 - dayTotal.chance]] as const
    : [[dayTotal,1]] as const;
  const futureDays = config.totalDays - state.day;
  return options.reduce((sum, [outcome, chance]) => {
    const available = state.gold + outcome.income - fee;
    const failure = Number(outcome.riskAfter >= config.collapseRisk) * 16000 + Number(available < 0) * 11000;
    const risk = level === 'novice' ? 1 : level === 'regular' ? 4 : 7;
    const penalty = (outcome.riskAfter - state.risk) * risk + Math.max(0,outcome.riskAfter-55) ** 2 * risk / 40;
    const investment = level === 'novice' ? 0 : potential(recipeId,state,config) * Math.min(futureDays, level === 'skilled' ? 3 : 1.4);
    return sum + chance * (outcome.income - penalty - failure + investment);
  },0);
}

function removalCost(rumor: ActiveRumor, state: GameState, config: BalanceConfig) {
  if (rumor.recipeId === 'sacred_well') return Infinity;
  return (potential(rumor.recipeId,state,config) + 1) / (config.recipes[rumor.recipeId].risk * rumor.quantity);
}

function legalShop(state: GameState, config: BalanceConfig) {
  return upgradeIds.flatMap<Purchase>(id => {
    if (id !== 'oblivion') return canBuy(state,id,config) ? [{type:'BUY' as const,id}] : [];
    return state.activeRumors.filter(r => canBuy(state,id,config,r.id))
      .map(r => ({type:'BUY' as const,id,targetRumorId:r.id}));
  });
}

export function strategy(level: Level, excludedRecipes: readonly RecipeId[] = []): SimulationPolicy {
  const novice = level === 'novice';
  return {
    choose(state, config, random) {
      const choices = combinations(state);
      const available = excludedRecipes.length === 0 ? choices : choices.filter(({ place, entity, property }) =>
        !excludedRecipes.includes(lookupRecipeIn(config.recipes, place, entity, property)));
      const ranked = available.flatMap(selection =>
        residentIds.flatMap((resident: ResidentId) => {
          const candidate = {...state, selection, residentId:null};
          const picked = selectResident(candidate,resident).state;
          if (picked.residentId !== resident) return [];
          return [{selection,resident,score:score(picked,config,level)}];
        })).sort((a,b) => b.score-a.score);
      const top = novice ? ranked.slice(0,4) : ranked.slice(0,1);
      return top[random(top.map((_,index)=>index))];
    },
    shop(state, config, random) {
      const options = legalShop(state,config);
      if (novice && state.shopPurchases.length === 0) {
        const indices = options.filter(option => option.id !== 'oblivion' || state.risk >= 65)
          .map(option => options.indexOf(option));
        const selected = random([-1,-1,...indices]);
        return options[selected] ?? null;
      }
      if (novice) return null;

      const fee = getFee(state,config);
      const reserve = config.fees[state.day] ?? 0;
      const cash = state.gold - fee;
      const turns = config.totalDays - state.day;
      const result = state.history.at(-1)!;
      if (state.risk >= (level === 'skilled' ? 73 : 82) && !state.shopPurchases.includes('oblivion')
        && cash - config.upgrades.oblivion.price >= reserve / 2) {
        const targets = state.activeRumors.map(r=>({id:r.id,cost:removalCost(r,state,config)}))
          .filter(r=>Number.isFinite(r.cost)).sort((a,b)=>a.cost-b.cost);
        const target = options.find(item => item.id === 'oblivion' && item.targetRumorId === targets[0]?.id);
        if (target) return target;
      }
      const affordable = (id: UpgradeId) => cash >= config.upgrades[id].price + reserve * (level === 'skilled' ? 0.45 : 0.75);
      const echo = options.find(item=>item.id==='echo');
      if (echo && result.productionIncome > config.upgrades.echo.price * 1.2 && affordable('echo') && state.risk < 86) return echo;
      const tongue = options.find(item=>item.id==='golden_tongue');
      const merchantRateGain = config.residents.merchant.upgradedRate - config.residents.merchant.bonusRate;
      if (tongue && turns >= 2 && result.productionIncome * merchantRateGain * turns * 0.65 > config.upgrades.golden_tongue.price
        && affordable('golden_tongue')) return tongue;
      return null;
    },
    keep(state, config, options, random) {
      if (novice) return options[random([-1,...options.map((_,index)=>index)])] ?? null;
      const rank = (id: CardId) => Math.max(0,...Object.entries(recipes)
        .filter(([recipeId, recipe]) => !excludedRecipes.includes(recipeId as RecipeId)
          && recipe.cards.some(card => card === id) && recipe.cards[0] !== state.bannedPlaceToday)
        .map(([recipeId])=>potential(recipeId as RecipeId,state,config) + Number(recipeId==='golden_tree')*40));
      return [...options].sort((a,b)=>rank(b)-rank(a))[0] ?? null;
    },
  };
}

export const policies: Record<string,SimulationPolicy> = {
  random: {
    shop(state,config,random) {
      if (state.shopPurchases.length) return null;
      const options = legalShop(state,config);
      return options[random([-1,-1,-1,...options.map((_,index)=>index)])] ?? null;
    },
  },
  novice:strategy('novice'),
  regular:strategy('regular'),
  skilled:strategy('skilled'),
};

export function productUtility(turn: SimulationTurn, config: BalanceConfig) {
  const result = turn.settled.history.at(-1)!;
  const outcome = result.residentOutcome === 'child_gold' ? 'gold' : result.residentOutcome === 'child_risk' ? 'risk' : null;
  const base = turn.selected;
  const echo = base.echoPending ? computeTurn({...base,echoPending:false},config,outcome) : null;
  const tongue = base.ownedGoldenTongue && result.residentId === 'merchant'
    ? computeTurn({...base,ownedGoldenTongue:false},config,outcome) : null;
  return {
    echoIncome: echo ? result.productionIncome - echo.result.productionIncome : 0,
    tongueIncome: tongue ? result.residentBonus - tongue.result.residentBonus : 0,
    oblivionRisk: turn.settled.risk - turn.afterShop.risk,
  };
}

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeTurn } from '../src/game';
import { cards, v13, type BalanceConfig, type EndingId, type GameState, type TurnResult } from '../src/shared';
import { policies, strategy } from './balanceStrategies';
import { playSimulation, residentIds, simulationRuns, type SimulationPolicy } from './simGame';

const fee6and7 = { ...v13, fees: [...v13.fees.slice(0, 5), 950, 1400] };
const gentlerRisk = {
  ...v13,
  recipes: {
    ...v13.recipes,
    gold_eater: { ...v13.recipes.gold_eater, risk: 7 },
    infinite_crystal: { ...v13.recipes.infinite_crystal, risk: 5 },
  },
};
const lowerBurstRisk = {
  ...v13,
  propertyEffects: { ...v13.propertyEffects, curse: { ...v13.propertyEffects.curse, risk: 23 } },
  recipes: { ...v13.recipes, cursed_market: { ...v13.recipes.cursed_market, risk: 23 } },
};

const priestRelief = {
  ...v13,
  residents: { ...v13.residents, priest: { ...v13.residents.priest, risk: -7 } },
};

export const candidates = {
  priestRelief,
  priestAndFee: { ...priestRelief, fees: [...v13.fees.slice(0, 6), 1400] },
  priestAndFee75: { ...priestRelief, fees: [...v13.fees.slice(0, 6), 1425] },
  priestAndRisk: { ...gentlerRisk, residents: priestRelief.residents },
  baseline: v13,
  fee7: { ...v13, fees: [...v13.fees.slice(0, 6), 1400] },
  fee6and7,
  persistentRisk: gentlerRisk,
  burstRisk: lowerBurstRisk,
  burstAndFee: { ...lowerBurstRisk, fees: fee6and7.fees },
  burstFeeAndRisk: {
    ...lowerBurstRisk,
    fees: fee6and7.fees,
    recipes: { ...gentlerRisk.recipes, cursed_market: lowerBurstRisk.recipes.cursed_market },
  },
  chainReward: { ...v13, gemSalePrice: 335 },
  feeAndRisk: { ...gentlerRisk, fees: fee6and7.fees },
  riskAndChain: { ...gentlerRisk, gemSalePrice: 335 },
} satisfies Record<string, BalanceConfig>;

const noviceDiagnostics = {
  noviceNoBuy: {
    ...policies.novice,
    shop(state, config, random) {
      // Use the same first shop draw, so the no-buy treatment doesn't shift the keep draw.
      policies.novice.shop?.(state, config, random);
      return null;
    },
  },
  noviceManagedShopAndKeep: { ...policies.novice, shop: policies.regular.shop, keep: policies.regular.keep },
  noviceWithRegularChooser: { ...policies.novice, choose: policies.regular.choose },
} satisfies Record<string, SimulationPolicy>;

function hasSafeAlternative(state: GameState, config: BalanceConfig, requirePayment: boolean) {
  const places = state.hand.filter(id => cards[id].category === 'place');
  const entities = state.hand.filter(id => cards[id].category === 'entity');
  const properties = state.hand.filter(id => cards[id].category === 'property');
  const avoidsFailure = (result: TurnResult) => result.riskAfter < config.collapseRisk
    && (!requirePayment || result.goldAfterIncome >= result.fee);
  for (const place of places) {
    for (const entity of entities) {
      for (const property of properties) {
        for (const residentId of residentIds) {
          const choice = { ...state, selection: { place, entity, property }, residentId };
          const result = computeTurn(choice, config, residentId === 'child' ? 'gold' : null)?.result;
          if (!result || !avoidsFailure(result)) continue;
          if (residentId !== 'child' || avoidsFailure(computeTurn(choice, config, 'risk')!.result)) return true;
        }
      }
    }
  }
  return false;
}

function bump(table: Record<string, number>, key: string) {
  table[key] = (table[key] ?? 0) + 1;
}

function summarize(policy: SimulationPolicy, config: BalanceConfig, runs: number, diagnose: boolean, seedStart = 0) {
  const endings: Record<EndingId, number> = { success: 0, bankruptcy: 0, collapse: 0 };
  const bySeed: EndingId[] = [];
  const daily = Array.from({ length: config.totalDays }, () => ({ entered: 0, ...endings }));
  const collapse6 = { alreadyHigh: 0, safeAlternative: 0, feasibleAlternative: 0, coveredFee: 0,
    activeWell: 0, components: {} as Record<string, number>, strongestComponent: {} as Record<string, number>, examples: [] as object[] };
  const bankruptcy7 = { alternative: 0, shortfalls: [] as number[], noGems: 0, purchasesCoverGap: 0,
    opening: [] as number[], production: [] as number[], examples: [] as object[] };
  const winsByPath: Record<string, { runs: number; success: number }> = {};
  const winsByRecipe: typeof winsByPath = {};
  const selections: Record<string, number> = {};
  const openings: Record<string, number> = {};
  const winGold: number[] = [];
  const winPeakProduction: number[] = [];
  const firstWinByPath: Record<string, { seed: number; turns: { recipeId: string; residentId: string }[] }> = {};

  for (let seed = seedStart; seed < seedStart + runs; seed++) {
    let purchaseSpend = 0;
    let peakProduction = 0;
    let maxChain = 'no_conversion';
    const used = new Set<string>();
    const state = playSimulation(seed, config, policy, ({ selected, settled, afterPayment, purchases }) => {
      const result = settled.history.at(-1)!;
      const day = daily[result.day - 1];
      day.entered++;
      if (afterPayment.ending) day[afterPayment.ending]++;
      if (result.day === 1) bump(openings, result.recipeId);
      bump(selections, result.recipeId);
      used.add(result.recipeId);
      purchaseSpend += purchases.reduce((sum, purchase) => sum + config.upgrades[purchase.id].price, 0);
      peakProduction = Math.max(peakProduction, result.productionIncome);
      if (result.producedGems && maxChain === 'no_conversion') maxChain = 'conversion';
      if (result.producedGems && result.gemMultiplier > 1) maxChain = 'amplification';

      if (!diagnose) return;
      if (result.day === 6 && afterPayment.ending === 'collapse') {
        collapse6.alreadyHigh += Number(result.riskBefore >= 70);
        collapse6.coveredFee += Number(result.goldAfterIncome >= result.fee);
        collapse6.activeWell += Number(settled.activeRumors.some(rumor => rumor.recipeId === 'sacred_well'));
        collapse6.safeAlternative += Number(hasSafeAlternative(selected, config, false));
        collapse6.feasibleAlternative += Number(hasSafeAlternative(selected, config, true));
        const positive = result.riskBreakdown.filter(entry => entry.delta > 0);
        for (const { source } of positive) bump(collapse6.components, source.split(' ×')[0]);
        const largest = Math.max(...positive.map(entry => entry.delta));
        for (const { source, delta } of positive) {
          if (delta === largest) bump(collapse6.strongestComponent, source.split(' ×')[0]);
        }
        if (collapse6.examples.length < 3) collapse6.examples.push({ seed, result });
      }
      if (result.day === 7 && afterPayment.ending === 'bankruptcy') {
        const gap = result.fee - result.goldAfterIncome;
        bankruptcy7.shortfalls.push(gap);
        bankruptcy7.opening.push(result.goldBefore);
        bankruptcy7.production.push(result.productionIncome);
        bankruptcy7.noGems += Number(result.producedGems === 0);
        bankruptcy7.purchasesCoverGap += Number(purchaseSpend >= gap);
        bankruptcy7.alternative += Number(hasSafeAlternative(selected, config, true));
        if (bankruptcy7.examples.length < 3) bankruptcy7.examples.push({ seed, result, purchaseSpend });
      }
    });
    const ending = state.ending!;
    endings[ending]++;
    bySeed.push(ending);
    const path = winsByPath[maxChain] ??= { runs: 0, success: 0 };
    path.runs++;
    path.success += Number(ending === 'success');
    for (const recipe of used) {
      const row = winsByRecipe[recipe] ??= { runs: 0, success: 0 };
      row.runs++;
      row.success += Number(ending === 'success');
    }
    if (ending === 'success') {
      winGold.push(state.gold);
      winPeakProduction.push(peakProduction);
      firstWinByPath[maxChain] ??= {
        seed,
        turns: state.history.map(({ recipeId, residentId }) => ({ recipeId, residentId })),
      };
    }
  }

  return {
    endings, bySeed, daily, openings, selections, winsByPath, winsByRecipe, winGold, winPeakProduction, firstWinByPath,
    ...(diagnose ? { collapse6, bankruptcy7 } : {}),
  };
}

export function runCandidateAudit(name: string, runs = simulationRuns) {
  if (name === 'noviceDiagnostics') {
    return Object.fromEntries(Object.entries(noviceDiagnostics)
      .map(([level, policy]) => [level, summarize(policy, v13, runs, false)]));
  }
  if (!Object.hasOwn(candidates, name)) throw new Error('Unknown balance candidate: ' + name);
  const config = candidates[name as keyof typeof candidates];
  return Object.fromEntries(Object.entries(policies)
    .map(([level, policy]) => [level, summarize(policy, config, runs, name === 'baseline')]));
}

export const holdoutRuns = 6000;
export const holdoutSeedStart = 1_000_000;

export function runHoldoutAudit(name: string) {
  const noCrystal = {
    regular: strategy('regular', ['infinite_crystal']),
    skilled: strategy('skilled', ['infinite_crystal']),
  };
  const noConversion = {
    regular: strategy('regular', ['gold_eater', 'infinite_crystal']),
    skilled: strategy('skilled', ['gold_eater', 'infinite_crystal']),
  };
  const scenarios = { baseline: policies, candidate: policies, noCrystal, noConversion };
  if (!Object.hasOwn(scenarios, name)) throw new Error('Unknown holdout scenario: ' + name);
  const config = name === 'baseline' ? candidates.baseline : candidates.priestAndFee75;
  const selected = scenarios[name as keyof typeof scenarios];
  return {
    seedStart: holdoutSeedStart,
    seedCount: holdoutRuns,
    policies: Object.fromEntries(Object.entries(selected)
      .map(([level, policy]) => [level, summarize(policy, config, holdoutRuns, false, holdoutSeedStart)])),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [name, output, mode] = process.argv.slice(2);
  if (!name || !output || (mode !== undefined && mode !== '--holdout')) {
    throw new Error('Usage: scripts/balanceCandidateAudit.ts <candidate> <output.json> [--holdout]');
  }
  const result = mode === '--holdout' ? runHoldoutAudit(name) : runCandidateAudit(name);
  writeFileSync(output, JSON.stringify(result) + '\n');
}

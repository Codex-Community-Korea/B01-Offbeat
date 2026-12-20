import { expect, test } from 'vitest';
import { confirmTurn, createGame } from '../src/game';
import { v12 } from '../src/shared/presets/v12';
import { v13 } from '../src/shared/presets/v13';
import { makeSelectState, settleAndAdvance } from './helpers/baselineRunner';

const route = [
  // 소문, 주민, T, M, C, 지속 수익, 주민 보너스, 총수익, 위험 변화, 최종 위험
  ['golden_tree', 'merchant', 1, 0, 0, 150, 50, 200, 10, 10],
  ['gold_eater', 'priest', 1, 1, 0, 320, 0, 320, 8, 18],
  ['infinite_crystal', 'merchant', 1, 1, 1, 640, 64, 704, 24, 42],
  ['golden_tree', 'merchant', 2, 1, 1, 790, 79, 869, 29, 71],
  ['sacred_well', 'priest', 2, 2, 1, 1280, 0, 1280, -13, 58],
  ['tree_of_time', 'merchant', 2, 2, 1, 2560, 256, 2816, 5, 63],
  ['infinite_crystal', 'priest', 2, 2, 2, 2560, 0, 2560, -7, 56],
] as const;

test.each([
  { version: 'v12', config: v12, fees: [50, 100, 200, 400, 800, 1200, 2000],
    before: [300, 570, 1174, 1843, 2723, 4739, 6099], after: [250, 470, 974, 1443, 1923, 3539, 4099] },
  { version: 'v13', config: v13, fees: [50, 100, 200, 400, 700, 1000, 1500],
    before: [300, 570, 1174, 1843, 2723, 4839, 6399], after: [250, 470, 974, 1443, 2023, 3839, 4899] },
])('$version §6-5 기준 경로의 7일 정산과 납부 전후 잔액', ({ config, fees, before, after }) => {
  let state = createGame(42, config, 'baseline');
  for (const [i, row] of route.entries()) {
    const [recipeId, residentId, trees, monsters, crystals, productionIncome, residentBonus,
      totalIncome, riskDelta, riskAfter] = row;
    const [place, entity, property] = config.recipes[recipeId].cards;
    const selected = makeSelectState(state.day, state.gold, state.risk, state.activeRumors,
      state, { place, entity, property }, residentId);
    expect(new Set(selected.hand).size).toBe(6);
    const snapshot = structuredClone(selected);
    const settled = confirmTurn(selected, config);
    expect(selected).toEqual(snapshot);
    expect(settled.history).toHaveLength(i + 1);
    const result = settled.history[i];
    expect(result).toMatchObject({
      day: i + 1, recipeId, residentId, cards: selected.selection, genericReason: null,
      producedGoldResource: trees, consumedGoldResource: Math.min(trees, monsters),
      producedGems: Math.min(trees, monsters), gemMultiplier: 2 ** crystals,
      productionMultiplier: i === 5 ? 2 : 1, productionIncome, instantIncome: 0,
      residentBonus, totalIncome, riskBefore: state.risk, riskDelta, riskAfter,
      goldBefore: state.gold, goldAfterIncome: before[i], fee: fees[i],
    });
    expect(result.riskBreakdown.reduce((sum, item) => sum + item.delta, 0)).toBe(riskDelta);
    expect(result.incomeBreakdown.reduce((sum, item) => sum + item.amount, 0)).toBe(totalIncome);
    expect(settled).toMatchObject({ phase: 'resolving', ending: null, gold: before[i], risk: riskAfter,
      lastResidentId: residentId, hand: selected.hand, selection: selected.selection });
    const pack = settled.activeRumors.find(r => r.recipeId === 'gold_eater');
    if (result.day === 4) {
      expect(pack).toMatchObject({ quantity: 2, fedStreak: 0 });
      expect(result.growthEvents).toEqual([{ rumorId: pack?.id, kind: 'breed', effectiveDay: 5 }]);
    } else {
      expect(pack?.quantity ?? 0).toBe(monsters);
      expect(result.growthEvents).toEqual([]);
    }
    expect(settled.activeRumors.filter(r => r.recipeId === 'infinite_crystal')).toHaveLength(crystals);
    state = settleAndAdvance(settled);
    expect(state.gold).toBe(after[i]);
  }
});

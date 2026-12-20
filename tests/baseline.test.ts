import { expect, test } from 'vitest';
import { cards } from '../src/shared';
import { buildEndingSummary, createGame, previewTurn, reduce } from './helpers/runWithInvariants';
import { v12 } from '../src/shared/presets/v12';
import { v13 } from '../src/shared/presets/v13';
import { makeSelectState } from './helpers/baselineRunner';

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
    expect(selected.hand).toEqual(expect.arrayContaining([place, entity, property]));
    expect(selected.hand.map(id => cards[id].category)).toEqual([
      'place', 'place', 'entity', 'entity', 'property', 'property',
    ]);
    const snapshot = structuredClone(selected);
    const preview = previewTurn(selected, config);
    expect(selected).toEqual(snapshot);
    const settled = reduce(selected, { type: 'CONFIRM' }, config).state;
    expect(selected).toEqual(snapshot);
    expect(settled.history).toHaveLength(i + 1);
    const result = settled.history[i];
    expect(preview).toMatchObject({
      recipeId: result.recipeId, genericReason: result.genericReason,
      dayTotal: { income: result.totalIncome, riskAfter: result.riskAfter },
    });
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
    if (result.day === 2 || result.day === 3) expect(pack?.fedStreak).toBe(result.day - 1);
    if (result.day === 4) {
      expect(pack).toMatchObject({ quantity: 2, fedStreak: 0 });
      expect(result.growthEvents).toEqual([{ rumorId: pack?.id, kind: 'breed', effectiveDay: 5 }]);
    } else {
      expect(pack?.quantity ?? 0).toBe(monsters);
      expect(result.growthEvents).toEqual([]);
    }
    expect(settled.activeRumors.filter(r => r.recipeId === 'infinite_crystal')).toHaveLength(crystals);
    const sales = result.incomeBreakdown.filter(item => item.source.endsWith('판매'));
    if (result.day === 4) {
      expect(sales).toEqual([{ source: '황금 판매', amount: 150 }, { source: '보석 판매', amount: 640 }]);
    }
    if (result.day === 7) {
      expect(result.gemMultiplier).toBe(4);
      expect(sales).toEqual([{ source: '보석 판매', amount: 2560 }]);
    }
    const settlement = reduce(settled, { type: 'RESOLVE_DONE' }, config).state;
    expect(settlement.phase).toBe('settlement');
    const skipped = reduce(settlement, { type: 'SKIP_SHOP' }, config).state;
    const finalDay = settled.day === config.totalDays;
    expect(skipped.phase).toBe(finalDay ? 'payment' : 'keep');
    const payment = finalDay ? skipped : reduce(skipped, { type: 'GO_PAY' }, config).state;
    expect(payment.phase).toBe('payment');
    state = reduce(payment, { type: 'PAY' }, config).state;
    expect(state).toMatchObject({ gold: after[i], risk: riskAfter, lastResidentId: residentId });
    expect(state.discoveredRecipes).toEqual(settled.discoveredRecipes);
    expect(state.discoveredRecipes.map(entry => entry.id)).toEqual(
      [...new Set(route.slice(0, i + 1).map(([id]) => id))],
    );
    expect(reduce(state, { type: 'PAY' }, config).state).toBe(state);
    if (!finalDay) {
      expect(state).toMatchObject({
        day: settled.day + 1, phase: 'select', residentId: null, clueStatus: 'loading',
        selection: { place: null, entity: null, property: null },
      });
      expect(new Set(state.hand).size).toBe(6);
    }
  }
  expect(state).toMatchObject({ day: 7, phase: 'ending', ending: 'success', risk: 56, gold: after.at(-1) });
  expect(buildEndingSummary(state, [])).toMatchObject({
    ending: 'success', daysPlayed: 7, finalGold: after.at(-1), totalIncome: 8749,
    bestChain: { day: 6, recipeId: 'tree_of_time', amount: 2560 },
    villageChanges: [
      '숲에는 황금 나무 2그루가 자랐다.', '괴물 2마리가 숲을 어슬렁거렸다.',
      '광산에는 무한 수정 2개가 빛났다.', '신성한 우물에서 맑은 물이 솟았다.',
      '마을 사람들은 평온한 저녁을 맞았다.',
    ],
  });
});

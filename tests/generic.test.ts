import { expect, it } from 'vitest';
import { cardIds, v13 } from '../src/shared';
import { confirmTurn, createGame, previewTurn } from './helpers/runWithInvariants';
import { makeSelectState } from './helpers/baselineRunner';

// 명세서 §6-2의 기대값. 실제 계산에 쓰는 recipes와 lookupRecipe에 의존하지 않는다.
const base = { gold: 140, monster: 120, gem: 160, water: 80, ancient_tree: 100 };
const effects = {
  multiply: [1.5, 8], greed: [2, 15], duplicate: [1.5, 5], heal: [0.5, -15], curse: [3, 25],
} as const;
const special = new Set([
  'forest/gold/multiply', 'forest/monster/greed', 'mine/gem/duplicate',
  'well/water/heal', 'market/gold/curse', 'tower/ancient_tree/curse',
]);

const cases = cardIds.place.flatMap(place => cardIds.entity.flatMap(entity =>
  cardIds.property.flatMap(property => {
    if (special.has([place, entity, property].join('/'))) return [];
    const [multiplier, risk] = effects[property];
    return [{ place, entity, property, income: Math.floor(base[entity] * multiplier), risk }];
  })));

it('일반 조합 검증표는 서로 다른 119행이다', () => {
  expect(cases).toHaveLength(119);
  expect(new Set(cases.map(row => [row.place, row.entity, row.property].join('/'))).size).toBe(119);
});

it.each(cases)('일반 조합 $place/$entity/$property 수익과 위험', ({ income, risk, ...selection }) => {
  const initial = createGame(42, v13, 'generic');
  const state = makeSelectState(initial.day, initial.gold, initial.risk, [], initial, selection, 'merchant');
  const preview = previewTurn(state, v13);
  const settled = confirmTurn(state, v13);
  const [result] = settled.history;
  expect(result).toMatchObject({
    cards: selection, recipeId: 'generic', genericReason: 'not_recipe',
    instantIncome: income, productionIncome: 0, newRumorId: null,
    riskDelta: risk + 5, totalIncome: income + Math.max(50, Math.floor(income * 0.1)),
  });
  expect(result.riskBreakdown).toContainEqual({ source: '일반 소문', delta: risk });
  expect(preview?.newRumorEffect).toMatchObject({ duration: 'instant', riskDelta: risk });
  expect(settled.activeRumors).toEqual([]);
  expect(settled.discoveredRecipes).toEqual([]);
});

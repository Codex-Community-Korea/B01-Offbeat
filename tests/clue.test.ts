import { expect, it } from 'vitest';
import { v13, type GameState } from '../src/shared';
import { sampleState } from './fixtures/sampleState';
import { confirmTurn, getClue } from './helpers/runWithInvariants';

const hand: GameState['hand'] = ['forest', 'mine', 'gold', 'monster', 'multiply', 'greed'];
const state = { ...sampleState, hand };
const known = { id: 'golden_tree', description: '나무' } as const;

it('같은 우선순위는 §3 순서로 정하고 미발견 후보를 우선한다', () => {
  const first = getClue(state, v13);
  expect(first?.recipeId).toBe('golden_tree');
  expect(getClue(structuredClone(state))).toStrictEqual(first);
  expect(getClue({ ...state, discoveredRecipes: [known] })?.recipeId).toBe('gold_eater');
  expect(getClue(hand, [known, { id: 'gold_eater', description: '' }])).toEqual(first);
});

it('한도에 찬 무리는 미발견이어도 제외하고 기존 발견으로 돌아간다', () => {
  const pack = confirmTurn({ ...state, residentId: 'merchant',
    selection: { place: 'forest', entity: 'monster', property: 'greed' } }, v13).activeRumors[0];
  const one = { ...state, activeRumors: [pack], discoveredRecipes: [known] };
  const config = { ...v13, recipes: { ...v13.recipes, gold_eater: { ...v13.recipes.gold_eater, maxQuantity: 1 } } };
  expect(getClue(one, v13)?.recipeId).toBe('gold_eater');
  expect(getClue(one, config)?.recipeId).toBe('golden_tree');
  expect(getClue({ ...one, activeRumors: [{ ...pack, quantity: 2 }] })?.recipeId).toBe('golden_tree');
});

it('선택 단계 밖, 금지 장소 또는 후보가 없을 때는 null이다', () => {
  expect(getClue({ ...state, phase: 'resolving' })).toBeNull();
  const market: GameState = { ...state, hand: ['market', 'mine', 'gold', 'water', 'curse', 'heal'] };
  expect(getClue(market)?.recipeId).toBe('cursed_market');
  expect(getClue({ ...market, bannedPlaceToday: 'market' })).toBeNull();
  expect(getClue({ ...state, hand: ['well', 'mine', 'gold', 'monster', 'multiply', 'curse'] })).toBeNull();
});

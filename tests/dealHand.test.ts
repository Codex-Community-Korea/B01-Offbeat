import { expect, it } from 'vitest';
import { createGame, createRng, dealHand, startGame } from '../src/game';
import { enumerateHands, filterHands } from '../src/game/dealHand';
import {
  cardIds, cards, slotsByPlace, specialRecipeIds, v13,
  type ActiveRumor, type CardId, type GameState, type PersistentRecipeId,
} from '../src/shared';

const title = createGame(42, v13, 'deal-test');
const later: GameState = { ...title, day: 2, phase: 'select' };

function rumor(recipeId: PersistentRecipeId, quantity = 1): ActiveRumor {
  const { name, cards: [location] } = v13.recipes[recipeId];
  return {
    id: recipeId, recipeId, quantity, title: name, location,
    slotId: recipeId === 'gold_eater' ? 'forest_3' : slotsByPlace[location][0],
    createdDay: 1, assetKey: 'obj-' + recipeId, residentId: 'merchant', fedStreak: 0, description: '',
  };
}

const generic: CardId[] = ['mine', 'tower', 'gold', 'water', 'greed', 'duplicate'];
const tree: CardId[] = ['forest', 'mine', 'gold', 'water', 'multiply', 'heal'];
const eater: CardId[] = ['forest', 'tower', 'monster', 'water', 'greed', 'heal'];
const crystal: CardId[] = ['mine', 'tower', 'gem', 'water', 'duplicate', 'heal'];
const well: CardId[] = ['mine', 'well', 'water', 'monster', 'heal', 'curse'];
const market: CardId[] = ['market', 'tower', 'gold', 'water', 'curse', 'duplicate'];
const time: CardId[] = ['mine', 'tower', 'ancient_tree', 'water', 'curse', 'duplicate'];

it('전체 1,000개와 모든 보관 카드별 400개를 중복 없이 나열한다', () => {
  const hands = enumerateHands(later, v13);
  expect(hands).toHaveLength(1000);
  expect(new Set(hands.map(hand => hand.join('/'))).size).toBe(1000);
  for (const hand of hands) {
    expect(new Set(hand).size).toBe(6);
    expect(hand.map(id => cards[id].category)).toEqual([
      'place', 'place', 'entity', 'entity', 'property', 'property',
    ]);
  }
  for (const storedCard of Object.values(cardIds).flat()) {
    const state = { ...later, storedCard };
    const pool = enumerateHands(state, v13);
    expect(pool).toHaveLength(400);
    expect(pool).toEqual(hands.filter(hand => hand.includes(storedCard)));
    const drawn = dealHand(state, v13);
    expect(drawn).toContain(storedCard);
    expect(drawn.filter(id => cards[id].category === cards[storedCard].category && id !== storedCard)).toHaveLength(1);
  }
});

it('START는 황금 나무를 만들 수 있는 첫날 손패 64개 중에서 추첨한다', () => {
  const pool = filterHands(enumerateHands(title, v13), title, v13);
  expect(pool).toHaveLength(64);
  expect(pool.every(hand => v13.recipes.golden_tree.cards.every(id => hand.includes(id)))).toBe(true);
  const state = startGame(title, v13);
  expect(state.hand).toHaveLength(6);
  expect(state.hand).toEqual(dealHand(title, v13));
  expect(state.hand).toEqual(expect.arrayContaining(['forest', 'gold', 'multiply']));
  expect(title.hand).toEqual([]);
});

it('금지된 시장을 제외하고 보관 카드는 유지한다', () => {
  const state: GameState = { ...later, bannedPlaceToday: 'market', storedCard: 'tower' };
  const pool = enumerateHands(state, v13);
  expect(pool).toHaveLength(300);
  expect(pool.every(hand => !hand.includes('market') && hand.includes('tower'))).toBe(true);
  expect(dealHand(state, v13)).not.toContain('market');
});

it('유용 후보 → 가능한 특수 → 전체 순으로 손패를 고른다', () => {
  expect(filterHands([generic, eater, crystal, well, time, tree, market], later, v13)).toEqual([tree, market]);
  expect(filterHands([generic, eater, well, time], later, v13)).toEqual([eater, well, time]);
  expect(filterHands([generic], later, v13)).toEqual([generic]);
});

it('유용한 조합이 여러 개인 손패도 추첨 풀에 한 번만 포함한다', () => {
  const both: CardId[] = ['forest', 'market', 'gold', 'water', 'multiply', 'curse'];
  expect(filterHands([both, tree, market], later, v13)).toEqual([both, tree, market]);
});

it('수정과 시간의 나무, 우물의 조건과 설정 임계값을 반영한다', () => {
  const activeRumors = [rumor('golden_tree'), rumor('gold_eater')];
  const state = { ...later, activeRumors, risk: 30 };
  const pool = [tree, eater, crystal, well, time];
  expect(filterHands(pool, state, v13)).toEqual([tree, crystal, well, time]);
  expect(filterHands(pool, state, { ...v13, wellRiskThreshold: 31 })).toEqual([tree, crystal, time]);
  expect(filterHands(pool, { ...state, activeRumors: [rumor('golden_tree')] }, v13))
    .toEqual([tree, eater, well, time]);
});

it('수량 한도에 도달한 조합은 특수 후보에서도 제외하고 괴물은 quantity로 센다', () => {
  const state = { ...later, activeRumors: [
    rumor('golden_tree'), rumor('golden_tree'), rumor('gold_eater', 2),
    rumor('infinite_crystal'), rumor('infinite_crystal'), rumor('sacred_well'),
  ] };
  const capped = [generic, tree, eater, crystal, well];
  expect(filterHands(capped, state, v13)).toEqual(capped);
  expect(filterHands([...capped, time], state, v13)).toEqual([time]);
  const config = { ...v13, recipes: {
    ...v13.recipes, golden_tree: { ...v13.recipes.golden_tree, maxQuantity: 3 },
  } };
  expect(filterHands(capped, state, config)).toEqual([tree]);
});

it('괴물 무리의 quantity 합이 나무 수와 같으면 포식자는 유용 후보에서 빠진다', () => {
  const trees = [rumor('golden_tree'), rumor('golden_tree')];
  const pool = [eater, time];
  const config = { ...v13, recipes: {
    ...v13.recipes, gold_eater: { ...v13.recipes.gold_eater, maxQuantity: 3 },
  } };
  const state = { ...later, activeRumors: [...trees, rumor('gold_eater')] };
  expect(filterHands(pool, state, config)).toEqual(pool);
  expect(filterHands(pool, { ...later, activeRumors: [...trees, rumor('gold_eater', 2)] }, config))
    .toEqual([time]);
});

it('동일한 seed·day로 추첨을 재현하고 입력 상태를 보존한다', () => {
  const before = structuredClone(later);
  const pool = filterHands(enumerateHands(later, v13), later, v13);
  const drawn = dealHand(later, v13);
  expect(drawn).toEqual(pool[Math.floor(createRng(later.seed, later.day, 'hand')() * pool.length)]);
  expect(dealHand(structuredClone(later), v13)).toEqual(drawn);
  expect(later).toEqual(before);
});

it('서로 다른 시드로 1,000회 추첨해 매번 한도 내 특수가 하나 이상 가능하다', () => {
  const activeRumors = [rumor('golden_tree'), rumor('golden_tree'), rumor('gold_eater', 2)];
  const eligible = specialRecipeIds.filter(id => id !== 'golden_tree' && id !== 'gold_eater');
  for (let seed = 0; seed < 1000; seed++) {
    const hand = dealHand({ ...later, seed, activeRumors, bannedPlaceToday: 'market' }, v13);
    expect(hand).not.toContain('market');
    expect(eligible.some(id => v13.recipes[id].cards.every(card => hand.includes(card)))).toBe(true);
  }
});

import { expect, it } from 'vitest';
import { createGame, createRng } from './helpers/runWithInvariants';
import { makeRunId } from '../src/game/runId';
import { v13, type GameState } from '../src/shared';

it('createGame은 전달받은 설정과 발견 기록으로 §4 필드 전체를 초기화한다', () => {
  const discovered: GameState['discoveredRecipes'] = [{ id: 'golden_tree', description: '황금 열매' }];
  const config = { ...v13, startGold: 234, startRisk: 12 };
  const state = createGame(42, config, 'run-test', discovered);
  expect(state).toStrictEqual({
    runId: 'run-test', seed: 42, day: 1, phase: 'title', clueStatus: 'loading',
    gold: 234, risk: 12, hand: [], selection: { place: null, entity: null, property: null },
    residentId: null, lastResidentId: null, activeRumors: [], ownedGoldenTongue: false,
    storedCard: null, discoveredRecipes: discovered, echoPending: false, echoBought: 0,
    bannedPlaceToday: null, shopPurchases: [], history: [], turnTexts: {}, ending: null,
  } satisfies GameState);
  expect(state.discoveredRecipes).not.toBe(discovered);
  expect(state.discoveredRecipes[0]).not.toBe(discovered[0]);
});

it('같은 초기 입력은 서로 독립된 동일 상태를 생성한다', () => {
  const first = createGame(42, v13, 'run-test');
  const second = createGame(42, v13, 'run-test');
  expect(first).toEqual(second);
  expect(first.discoveredRecipes).toEqual([]);
  expect(first.hand).not.toBe(second.hand);
  expect(first.discoveredRecipes).not.toBe(second.discoveredRecipes);
  expect(first.gold).toBe(100);
  expect(first.risk).toBe(0);
});

it('앱이 실행마다 새 runId를 만들 수 있다', () => {
  const id = makeRunId();
  expect(id).toBeTruthy();
  expect(id).not.toBe(makeRunId());
});

it('seed·day·용도별 값은 다른 추첨 횟수와 호출 순서에 독립적이다', () => {
  const hand = createRng(42, 1, 'hand');
  const child = createRng(42, 1, 'child');
  const expected = child();
  const draws = Array.from({ length: 100 }, (_, i) => hand(i));
  expect(draws.every(value => value >= 0 && value < 1)).toBe(true);
  expect(new Set(draws).size).toBeGreaterThan(1);
  expect(child()).toBe(expected);
  expect(child()).toBe(createRng(42, 1, 'child')());
  expect(hand()).toBe(draws[0]);
  expect(hand()).not.toBe(expected);
  expect(hand()).not.toBe(createRng(42, 2, 'hand')());
  expect(hand()).not.toBe(createRng(43, 1, 'hand')());
  const replay = createRng(42, 1, 'hand');
  expect(draws).toEqual(draws.map((_, i) => replay(i)));
});

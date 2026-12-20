import { assertInvariants } from '../../src/game/invariants';
import { beforeEach, expect } from 'vitest';
import * as game from '../../src/game';
import * as hands from '../../src/game/dealHand';
import {
  cardIds, cards, defaultConfig, specialRecipeIds, type BalanceConfig, type CardId,
  type GameEvent, type GameState, type TurnResult,
} from '../../src/shared';

function checkHand(hand: CardId[], state: GameState, config: BalanceConfig) {
  expect(hand).toHaveLength(config.handSize);
  expect(new Set(hand).size).toBe(config.handSize);
  if (state.storedCard) expect(hand).toContain(state.storedCard);
  if (state.bannedPlaceToday) expect(hand).not.toContain(state.bannedPlaceToday);
  const playable = specialRecipeIds.filter(id => {
    const { cards: required, maxQuantity } = config.recipes[id];
    const count = state.activeRumors.filter(r => r.recipeId === id).reduce((n, r) => n + r.quantity, 0);
    return (maxQuantity === null || count < maxQuantity) && required.every(card => hand.includes(card));
  });
  expect(playable.length).toBeGreaterThan(0);
  if (state.day === 1) expect(playable).toContain('golden_tree');
  for (const category of Object.keys(cardIds)) {
    expect(hand.filter(id => cards[id].category === category)).toHaveLength(config.cardsPerCategory);
  }
}

function checkResult(result: TurnResult, config: BalanceConfig) {
  expect(result.riskBreakdown.reduce((sum, item) => sum + item.delta, 0)).toBe(result.riskDelta);
  expect(result.riskAfter).toBe(Math.min(config.collapseRisk,
    Math.max(config.minRisk, result.riskBefore + result.riskDelta)));
  expect(result.totalIncome).toBe(result.productionIncome + result.instantIncome + result.residentBonus);
  expect(result.incomeBreakdown.reduce((sum, item) => sum + item.amount, 0)).toBe(result.totalIncome);
  expect(result.goldAfterIncome).toBe(result.goldBefore +
    (result.riskAfter >= config.collapseRisk ? 0 : result.totalIncome));
  expect(result.producedGems).toBe(result.consumedGoldResource * config.recipes.gold_eater.gemsPerGold);
  expect(result.consumedGoldResource).toBeLessThanOrEqual(result.producedGoldResource);
  expect(result.productionMultiplier).toBeLessThanOrEqual(config.maxProductionMultiplier);
}

function checkState(state: GameState, config: BalanceConfig, before?: GameState) {
  expect(Number.isInteger(state.gold) && state.gold >= 0).toBe(true);
  expect(state.risk).toBeGreaterThanOrEqual(config.minRisk);
  expect(state.risk).toBeLessThanOrEqual(config.collapseRisk);
  expect(state.day).toBeGreaterThanOrEqual(1);
  expect(state.day).toBeLessThanOrEqual(config.totalDays);
  const discovered = state.discoveredRecipes.map(r => r.id);
  expect(new Set(discovered).size).toBe(discovered.length);
  expect(discovered).not.toContain('generic');
  expect(discovered.length).toBeLessThanOrEqual(specialRecipeIds.length);
  const active = state.activeRumors;
  expect(new Set(active.map(r => r.slotId)).size).toBe(active.length);
  expect(new Set(active.map(r => r.id)).size).toBe(active.length);
  for (const id of new Set(active.map(r => r.recipeId))) {
    const count = active.filter(r => r.recipeId === id).reduce((n, r) => n + r.quantity, 0);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(config.recipes[id].maxQuantity);
  }
  // 직접 주입한 선택은 손패와 다를 수 있어 새로 지급된 손패만 검사한다.
  if (state.phase === 'select' && state.hand !== before?.hand) {
    checkHand(state.hand, state, config);
    if (before?.bannedPlaceToday) expect(state.hand).not.toContain(before.bannedPlaceToday);
  }
  if (before && state.history.length > before.history.length) {
    expect(state.history).toHaveLength(before.history.length + 1);
    const result = state.history.at(-1)!;
    checkResult(result, config);
    expect(state.gold).toBe(result.goldAfterIncome);
    expect(state.risk).toBe(result.riskAfter);
    expect(state.lastResidentId).toBe(result.residentId);
  }
}

function isState(value: unknown): value is GameState {
  return !!value && typeof value === 'object' && 'phase' in value && 'history' in value;
}

function isConfig(value: unknown): value is BalanceConfig {
  return !!value && typeof value === 'object' && 'fees' in value && 'recipes' in value;
}

// S12: 실제 함수의 인자·반환 타입과 객체 동일성을 유지하고 호출 전후를 검사한다.
export function runWithInvariants<A extends unknown[], R>(fn: (...args: A) => R) {
  return (...args: A): R => {
    const before = args.find(isState);
    const config = args.find(isConfig) ?? defaultConfig;
    const snapshot = structuredClone(args);
    const output = fn(...args);
    expect(args).toStrictEqual(snapshot);
    if (isState(output)) checkState(output, config, before);
    else if (output && typeof output === 'object' && 'state' in output && isState(output.state)) {
      checkState(output.state, config, before);
    }
    return output;
  };
}

export type { Clue, HandCardView, KeepView, ReduceResult, ResidentView, ShopItemView } from '../../src/game';
export const createGame = runWithInvariants(game.createGame);
export const startGame = runWithInvariants(game.startGame);
export const createRng = runWithInvariants(game.createRng);
export const selectCard = runWithInvariants(game.selectCard);
export const selectResident = runWithInvariants(game.selectResident);
export const confirmTurn = runWithInvariants(game.confirmTurn);
export const previewTurn = runWithInvariants(game.previewTurn);
export const computeTurn = runWithInvariants(game.computeTurn);
export const resolveDone = runWithInvariants(game.resolveDone);
// 같은 상태에서 분기한 경우에는 해당 시점의 로그를, 복사한 상태는 같은 runId의 최신 로그를 사용한다.
type Purchase = Extract<GameEvent, { type: 'BUY' }>;
const runLogs = new Map<string, readonly Purchase[]>();
let snapshots = new WeakMap<GameState, readonly Purchase[]>();
beforeEach(() => {
  runLogs.clear();
  snapshots = new WeakMap();
});

export const reduce = runWithInvariants((state: GameState, event: GameEvent, config: BalanceConfig) => {
  const result = game.reduce(state, event, config);
  const next = result.state;
  assertInvariants(next, config);
  const prior = snapshots.get(state) ?? runLogs.get(state.runId) ?? [];
  let log = event.type === 'RESTART' ? [] : prior;
  if (event.type === 'BUY' && next !== state) log = [...log, { ...event }];
  for (const id of ['golden_tongue', 'echo'] as const) {
    const limit = config.upgrades[id].maxPerRun;
    if (limit !== undefined && log.filter(entry => entry.id === id).length > limit) {
      throw new Error(`BUY: ${id} 게임당 구매 한도 초과`);
    }
  }
  snapshots.set(state, prior);
  snapshots.set(next, log);
  runLogs.set(next.runId, log);
  return result;
});
export const openShop = runWithInvariants(game.openShop);
export const skipShop = runWithInvariants(game.skipShop);
export const buy = runWithInvariants(game.buy);
export const canBuy = runWithInvariants(game.canBuy);
export const goKeep = runWithInvariants(game.goKeep);
export const keepCard = runWithInvariants(game.keepCard);
export const goPay = runWithInvariants(game.goPay);
export const pay = runWithInvariants(game.pay);
export const restart = runWithInvariants(game.restart);
export const attachTurnText = runWithInvariants(game.attachTurnText);
export const getFee = runWithInvariants(game.getFee);
export const getHandView = runWithInvariants(game.getHandView);
export const getResidentViews = runWithInvariants(game.getResidentViews);
export const getShopView = runWithInvariants(game.getShopView);
export const getKeepView = runWithInvariants(game.getKeepView);
export const getClue = runWithInvariants(game.getClue);
export const enumerateHands = runWithInvariants(hands.enumerateHands);
export const filterHands = runWithInvariants(hands.filterHands);
export const dealHand = runWithInvariants((state: GameState, config: BalanceConfig) => {
  const hand = game.dealHand(state, config);
  checkHand(hand, state, config);
  return hand;
});
export const buildEndingSummary = runWithInvariants(game.buildEndingSummary);

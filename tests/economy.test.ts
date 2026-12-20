import { expect, it } from 'vitest';
import {
  buy, canBuy, getKeepView, getShopView, confirmTurn, createGame, dealHand, goKeep, goPay, keepCard, openShop,
  pay, reduce, resolveDone, restart, skipShop,
} from './helpers/runWithInvariants';
import { cards, v12, v13, type GameEvent, type GameState } from '../src/shared';
import { sampleState } from './fixtures/sampleState';

const selected: GameState = {
  ...sampleState, selection: { place: 'forest', entity: 'gold', property: 'multiply' },
  residentId: 'merchant',
};
const resolving = confirmTurn(selected, v13);
const settlement = resolveDone(resolving, v13);
const shop = openShop(settlement, v13);

it('상점 진입과 구매는 납부액을 남기고 중복 구매를 막는다', () => {
  expect(shop.phase).toBe('shop');
  const exact = { ...shop, gold: 170 };
  const bought = buy(exact, 'golden_tongue', v13);
  expect(bought).toMatchObject({ gold: 50, ownedGoldenTongue: true, shopPurchases: ['golden_tongue'] });
  const rich = { ...bought, gold: 5000 };
  expect(buy(rich, 'golden_tongue', v13)).toBe(rich);
  const short = { ...exact, gold: 169 };
  expect(buy(short, 'golden_tongue', v13)).toBe(short);
  expect(buy(shop, 'golden_tongue', { ...v13, fees: [181] })).toBe(shop);
  expect(buy(shop, 'golden_tongue', {
    ...v13, upgrades: { ...v13.upgrades, golden_tongue: { price: 251, maxPerRun: 1 } },
  })).toBe(shop);
});

it('메아리는 두 프리셋 모두 하루 한 번이며 v12에서만 게임당 세 번째 구매가 가능하다', () => {
  function nextShop(state: GameState) {
    for (const type of ['GO_KEEP', 'GO_PAY', 'PAY'] as const) state = reduce(state, { type }, v13).state;
    for (const category of ['place', 'entity', 'property']) {
      const id = state.hand.find(card => cards[card].category === category)!;
      state = reduce(state, { type: 'SELECT_CARD', id }, v13).state;
    }
    state = reduce(state, { type: 'SELECT_RESIDENT', id: 'merchant' }, v13).state;
    for (const type of ['CONFIRM', 'RESOLVE_DONE', 'OPEN_SHOP'] as const) state = reduce(state, { type }, v13).state;
    expect(state.phase).toBe('shop');
    return state;
  }
  const event = { type: 'BUY', id: 'echo' } as const;
  const first = reduce({ ...shop, gold: 5200 }, event, v13).state;
  expect(first.echoBought).toBe(1);
  const rich = nextShop(first);
  const second = reduce(rich, event, v13).state;
  expect(second).toMatchObject({ echoBought: 2, echoPending: true, gold: rich.gold - v13.upgrades.echo.price });
  expect(reduce(second, event, v12).state).toBe(second);
  const next = nextShop(second);
  expect(reduce(next, event, v13).state).toBe(next);
  const reset = restart(next, 'fresh', 11);
  expect(reset.echoBought).toBe(0);
  expect(reset.echoPending).toBe(false);
  expect(reduce(next, event, v12).state.echoBought).toBe(3);
});

it('망각은 지정한 무리 전체를 제거하며 위험 하한과 하루 구매 제한을 지킨다', () => {
  const pack = { ...shop.activeRumors[0], id: 'pack', recipeId: 'gold_eater' as const,
    quantity: 2, fedStreak: 2, slotId: 'forest_3' as const };
  const state = { ...shop, activeRumors: [...shop.activeRumors, pack], gold: 600, risk: 8 };
  expect(buy(state, 'oblivion', v13)).toBe(state);
  expect(buy(state, 'oblivion', v13, 'missing')).toBe(state);
  const next = reduce(state, { type: 'BUY', id: 'oblivion', targetRumorId: 'pack' }, v13).state;
  expect(next).toMatchObject({ risk: 0, gold: 450, activeRumors: shop.activeRumors });
  expect(next.activeRumors).toHaveLength(1);
  expect(state.activeRumors).toHaveLength(2);
  expect(buy(next, 'oblivion', v13, shop.activeRumors[0].id)).toBe(next);
});

it('납부 부족 시 차감 없이 파산하며 마지막 날에도 납부한 뒤 성공한다', () => {
  const payment: GameState = { ...selected, phase: 'payment', day: 7, gold: 1499 };
  const failed = pay(payment, v13);
  expect(failed).toMatchObject({ phase: 'ending', ending: 'bankruptcy', day: 7, gold: 1499 });
  expect(pay(failed, v13)).toBe(failed);
  expect(pay({ ...payment, gold: 1500 }, v13)).toMatchObject({
    phase: 'ending', ending: 'success', day: 7, gold: 0,
  });
});

it('사용 카드와 손패 밖 카드를 거부하고 보관을 교체하거나 취소한다', () => {
  const keep = goKeep(shop, v13);
  expect(keep.phase).toBe('keep');
  for (const id of ['forest', 'gold', 'multiply', 'tower'] as const) {
    expect(keepCard(keep, id, v13)).toBe(keep);
  }
  const first = keepCard(keep, 'mine', v13);
  expect(first.storedCard).toBe('mine');
  const second = reduce(first, { type: 'KEEP_CARD', id: 'gem' }, v13).state;
  expect(second.storedCard).toBe('gem');
  expect(keepCard(second, null, v13).storedCard).toBeNull();
});

it('시장 제한은 정산 이력으로 보관을 막고 다음 날 추첨에만 적용한다', () => {
  const market = confirmTurn({ ...selected, hand: ['market', 'mine', 'gold', 'water', 'curse', 'heal'],
    selection: { place: 'market', entity: 'gold', property: 'curse' } }, v13);
  const keep = skipShop(resolveDone(market, v13), v13);
  const injected: GameState = { ...keep, bannedPlaceToday: null, selection: { ...keep.selection, place: 'forest' } };
  expect(keepCard(injected, 'market', v13)).toBe(injected);
  const payment = goPay(keepCard(keep, 'water', v13), v13);
  expect(payment.bannedPlaceToday).toBe('market');
  const next = pay(payment, v13);
  expect(next.hand).toEqual(dealHand({ ...payment, day: 2 }, v13));
  expect(next.hand).not.toContain('market');
  expect(next.hand).toContain('water');
  expect(next.bannedPlaceToday).toBeNull();
});

it('한도 초과로 일반 처리된 소문은 발견 기록에 추가하지 않는다', () => {
  const well: GameState = { ...selected, selection: { place: 'well', entity: 'water', property: 'heal' } };
  const first = confirmTurn(well, v13);
  expect(first.discoveredRecipes).toEqual([{ id: 'sacred_well', description: expect.stringMatching(/\S/), pendingDescription: true }]);
  const over = confirmTurn({ ...well, activeRumors: first.activeRumors }, v13);
  expect(over.history.at(-1)?.genericReason).toBe('limit');
  expect(over.discoveredRecipes).toEqual([]);
});

it.each(['GO_KEEP', 'SKIP_SHOP'] as const)('%s에서 이전 보관을 지우고 재보관 또는 미보관을 허용한다', type => {
  const carried: GameState = { ...selected, storedCard: 'mine' };
  const settled = resolveDone(confirmTurn(carried, v13), v13);
  const source = type === 'GO_KEEP' ? openShop(settled, v13) : settled;
  expect(source.storedCard).toBe('mine');
  const keep = reduce(source, { type }, v13).state;
  expect(keep).toMatchObject({ phase: 'keep', storedCard: null });
  expect(pay(goPay(keep, v13), v13).storedCard).toBeNull();
  const kept = keepCard(keep, 'mine', v13);
  const next = pay(goPay(kept, v13), v13);
  expect(next.storedCard).toBe('mine');
  expect(next.hand).toContain('mine');
});

it('7일차에는 망각을 포함한 구매와 보관이 모두 불가하다', () => {
  const final = { ...settlement, day: 7, gold: 5000 };
  expect(openShop(final, v13)).toBe(final);
  expect(skipShop(final, v13).phase).toBe('payment');
  const experiment = { ...v13, skipDay7Shop: false };
  const lastShop = openShop(final, experiment);
  expect(lastShop.phase).toBe('shop');
  for (const config of [v13, experiment]) {
    for (const id of ['echo', 'golden_tongue', 'oblivion'] as const) {
      expect(buy(lastShop, id, config, lastShop.activeRumors[0].id)).toBe(lastShop);
    }
    const forcedKeep = { ...final, phase: 'keep' as const };
    expect(keepCard(forcedKeep, 'mine', config)).toBe(forcedKeep);
    expect(skipShop(final, config).phase).toBe('payment');
  }
  expect(goKeep(lastShop, experiment).phase).toBe('payment');
});

it.each(['OPEN_SHOP', 'SKIP_SHOP', 'GO_KEEP', 'GO_PAY'] as const)('붕괴 정산 뒤 %s는 엔딩만 처리한다', type => {
  const hit = confirmTurn({ ...selected, risk: 90, gold: 5000 }, v13);
  expect(hit).toMatchObject({ phase: 'resolving', ending: null, gold: 5200 });
  const settled = resolveDone(hit, v13);
  expect(settled.phase).toBe('settlement');
  const end = reduce(settled, { type }, v13).state;
  expect(end).toEqual({ ...settled, phase: 'ending', ending: 'collapse' });
  expect(buy(end, 'echo', v13)).toBe(end);
  expect(keepCard(end, 'mine', v13)).toBe(end);
  expect(pay(end, v13)).toBe(end);
  const stale = { ...settled, risk: 0 };
  expect(reduce(stale, { type }, v13).state.ending).toBe('collapse');
});

it('RESTART는 설명까지 포함한 발견 기록과 새 실행 인자만 유지한다', () => {
  const discoveredRecipes = [{ id: 'golden_tree' as const, description: '설명' }];
  const prior: GameState = { ...shop, discoveredRecipes, ownedGoldenTongue: true,
    echoBought: 2, echoPending: true, phase: 'ending', ending: 'success', storedCard: 'gold' };
  const expected = createGame(77, v13, 'next', discoveredRecipes);
  expect(restart(prior, 'next', 77)).toEqual(expected);
  expect(reduce(prior, { type: 'RESTART', runId: 'next', seed: 77 }, v13).state).toEqual(expected);
});

it('canBuy는 boolean, 상점에는 메아리 게임당 한도 사유를 표시한다', () => {
  const limit = { ...shop, gold: 5000, echoBought: 2, shopPurchases: ['echo' as const] };
  expect(canBuy(limit, 'echo', v13)).toBe(false);
  expect(getShopView(limit, v13)).toContainEqual({ id: 'echo', state: 'sold', reason: '메아리는 게임당 2회' });
  expect(canBuy({ ...limit, shopPurchases: [] }, 'echo', v12)).toBe(true);
});

it('상점 구매부터 다음 날까지 모든 이벤트를 연결하고 일일 상태만 초기화한다', () => {
  const before = { ...resolving, clueStatus: 'ai' as const };
  const snapshot = structuredClone(before);
  const settled = reduce(before, { type: 'RESOLVE_DONE' }, v13).state;
  const entered = reduce(settled, { type: 'OPEN_SHOP' }, v13).state;
  const bought = reduce(entered, { type: 'BUY', id: 'echo' }, v13).state;
  const keep = reduce(bought, { type: 'GO_KEEP' }, v13).state;
  expect(getKeepView(keep, v13)).toEqual({ cards: ['mine', 'gem', 'duplicate'], keptId: null });
  const stored = reduce(keep, { type: 'KEEP_CARD', id: 'mine' }, v13).state;
  const payment = reduce(stored, { type: 'GO_PAY' }, v13).state;
  expect(payment.hand).toEqual(selected.hand);
  expect(payment.selection).toEqual(selected.selection);
  const next = reduce(payment, { type: 'PAY' }, v13).state;
  expect(next).toMatchObject({
    gold: 50, day: 2, storedCard: 'mine', phase: 'select', echoPending: true, echoBought: 1,
    shopPurchases: [], clueStatus: 'loading', lastResidentId: 'merchant', residentId: null,
    selection: { place: null, entity: null, property: null },
  });
  expect(next.hand).toContain('mine');
  expect(before).toEqual(snapshot);
});

it('설정의 상한에 도달한 정산은 phase를 강제로 바꿔도 실제 효과가 발생하지 않는다', () => {
  const config = { ...v13, collapseRisk: 10 };
  expect(openShop(settlement, config).ending).toBe('collapse');
  const blockedKeep: GameState = { ...settlement, phase: 'keep' };
  const blockedPayment: GameState = { ...settlement, phase: 'payment' };
  expect(buy(shop, 'echo', config)).toBe(shop);
  expect(keepCard(blockedKeep, 'mine', config)).toBe(blockedKeep);
  expect(pay(blockedPayment, config)).toBe(blockedPayment);
});

it('납부는 현재 주민을 초기화하더라도 이미 확정한 lastResidentId를 재계산하지 않는다', () => {
  const payment: GameState = { ...settlement, phase: 'payment', residentId: null, lastResidentId: 'merchant' };
  expect(pay(payment, v13).lastResidentId).toBe('merchant');
});

it('망각 후 다시 생성한 무리는 이전 fedStreak를 이어받지 않는다', () => {
  const previous = { ...shop.activeRumors[0], id: 'previous', recipeId: 'gold_eater' as const,
    quantity: 1, fedStreak: 2, slotId: 'forest_3' as const };
  const removed = buy({ ...shop, activeRumors: [...shop.activeRumors, previous] }, 'oblivion', v13, previous.id);
  const tomorrow = pay(goPay(goKeep(removed, v13), v13), v13);
  const recreated = confirmTurn({ ...tomorrow, residentId: 'merchant',
    selection: { place: 'forest', entity: 'monster', property: 'greed' } }, v13);
  const pack = recreated.activeRumors.find(r => r.recipeId === 'gold_eater');
  expect(pack).toMatchObject({ quantity: 1, fedStreak: 1, createdDay: 2 });
  expect(pack?.id).not.toBe(previous.id);
  expect(recreated.history.at(-1)?.growthEvents).toEqual([]);
});

it('납부액이 부족해도 위험 100이면 정산을 표시한 뒤 파산보다 붕괴가 우선한다', () => {
  const input = { ...selected, gold: 0, risk: 90 };
  const config = { ...v13, fees: [201, ...v13.fees.slice(1)] };
  const hit = reduce(input, { type: 'CONFIRM' }, config).state;
  expect(hit).toMatchObject({ phase: 'resolving', gold: 200, risk: 100, ending: null });
  expect(hit.gold).toBeLessThan(hit.history.at(-1)!.fee);
  const settled = reduce(hit, { type: 'RESOLVE_DONE' }, config).state;
  expect(settled).toMatchObject({ phase: 'settlement', ending: null, gold: 200 });
  expect(pay(settled, config)).toBe(settled);
  expect(openShop(settled, config)).toEqual({ ...settled, phase: 'ending', ending: 'collapse' });
});

it('확정·구매·납부를 연타해도 한 번만 반영하고 메아리는 다음 날 한 턴만 적용한다', () => {
  function twice(state: GameState, event: GameEvent) {
    const first = reduce(state, event, v13).state;
    expect(reduce(first, event, v13).state).toBe(first);
    return first;
  }
  const hit = twice(selected, { type: 'CONFIRM' });
  expect(hit.gold).toBe(300);
  expect(hit.history).toHaveLength(1);
  const entered = openShop(resolveDone(hit), v13);
  const purchased = twice(entered, { type: 'BUY', id: 'echo' });
  expect(purchased.gold).toBe(100);
  const dayTwo = twice(goPay(goKeep(purchased, v13), v13), { type: 'PAY' });
  expect(dayTwo).toMatchObject({ day: 2, gold: 50, echoPending: true });
  const generic = { place: 'mine', entity: 'water', property: 'heal' } as const;
  const boosted = confirmTurn({ ...dayTwo, selection: generic, residentId: 'merchant' }, v13);
  expect(boosted.history.at(-1)).toMatchObject({ productionMultiplier: 2, productionIncome: 300 });
  expect(boosted.echoPending).toBe(false);
  const dayThree = pay(goPay(skipShop(resolveDone(boosted), v13), v13), v13);
  const ordinary = confirmTurn({ ...dayThree, selection: generic, residentId: 'merchant' }, v13);
  expect(ordinary.history.at(-1)).toMatchObject({ day: 3, productionMultiplier: 1, productionIncome: 150 });
});

it('황금 혀 구매 후에도 상인 보너스 최솟값은 50G이다', () => {
  const upgraded = buy(shop, 'golden_tongue', v13);
  const next = pay(goPay(goKeep(upgraded, v13), v13), v13);
  const settled = confirmTurn({ ...next, residentId: 'merchant',
    selection: { place: 'mine', entity: 'water', property: 'heal' } }, v13);
  expect(settled.history.at(-1)).toMatchObject({ productionIncome: 150, instantIncome: 40, residentBonus: 50 });
});

it('망각은 기존 발견 기록을 유지하고 위험을 정확히 10만큼 낮춘다', () => {
  const state = { ...shop, risk: 31 };
  const next = buy(state, 'oblivion', v13, state.activeRumors[0].id);
  expect(next.risk).toBe(21);
  expect(next.discoveredRecipes).toEqual(state.discoveredRecipes);
  expect(next.activeRumors).toEqual([]);
});

it('상품 상태와 사유, 대상이 지정된 canBuy와 실제 구매 결과가 일치한다', () => {
  for (const state of [shop, settlement, { ...shop, gold: 50 }, { ...shop, activeRumors: [] },
    { ...shop, ownedGoldenTongue: true, echoBought: 2 }]) {
    for (const item of getShopView(state, v13)) {
      const target = item.id === 'oblivion' ? state.activeRumors.at(0)?.id : undefined;
      const available = item.state === 'available';
      expect(Boolean(item.reason)).toBe(!available);
      expect(canBuy(state, item.id, v13, target)).toBe(available);
      expect(buy(state, item.id, v13, target) !== state).toBe(available);
    }
  }
  expect(getShopView({ ...shop, activeRumors: [] }, v13)).toContainEqual({
    id: 'oblivion', state: 'sold', reason: '제거할 활성 소문이 없습니다',
  });
  for (const target of [undefined, 'missing']) {
    expect(canBuy(shop, 'oblivion', v13, target)).toBe(false);
    expect(buy(shop, 'oblivion', v13, target)).toBe(shop);
  }
});

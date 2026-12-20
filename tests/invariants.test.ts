import { expect, it, vi } from 'vitest';
import { checkInvariants, assertInvariants } from '../src/game/invariants';
import { v12, v13, type ActiveRumor, type GameState } from '../src/shared';
import { sampleState } from './fixtures/sampleState';
import { attachTurnText, createGame, reduce, runWithInvariants } from './helpers/runWithInvariants';

const check = runWithInvariants(checkInvariants);
const selected: GameState = {
  ...sampleState, selection: { place: 'forest', entity: 'gold', property: 'multiply' }, residentId: 'merchant',
};
const hit = reduce(selected, { type: 'CONFIRM' }, v13).state;
const tree = hit.activeRumors[0];
const pack: ActiveRumor = { ...tree, recipeId: 'gold_eater', slotId: 'forest_3', quantity: 2, fedStreak: 2 };

it('여러 위반을 모아 반환하고 assert는 같은 내용을 던진다', () => {
  const bad = { ...sampleState, gold: -1, risk: 1.5, day: 0 };
  const messages = check(bad, v13);
  for (const key of ['gold', 'risk', 'day']) expect(messages.join('\n')).toContain(key);
  expect(() => assertInvariants(bad, v13)).toThrow(messages.join('\n'));
  expect(check(createGame(42, v13, 'start'), v13)).toEqual([]);
  expect(check(hit, v13)).toEqual([]);
});

const invalid: [string, Partial<GameState>][] = [
  ['gold', { gold: 1.2 }], ['risk', { risk: 101 }], ['risk', { risk: -1 }],
  ['day', { day: 8 }], ['day', { day: 1.5 }],
  ['hand', { phase: 'title' }], ['hand', { hand: [] }],
  ['중복', { hand: ['forest', 'forest', 'gold', 'gem', 'multiply', 'duplicate'] }],
  ['place', { hand: ['forest', 'water', 'gold', 'gem', 'multiply', 'duplicate'] }],
  ['selection', { selection: { ...selected.selection, place: 'market' } }],
  ['storedCard', { storedCard: 'water' }],
  ['discoveredRecipes', { discoveredRecipes: [{ id: 'generic', description: '' }] }],
  ['discoveredRecipes', { discoveredRecipes: [...hit.discoveredRecipes, ...hit.discoveredRecipes] }],
  ['ending', { ending: 'success' }], ['ending', { phase: 'ending' }],
  ['shopPurchases', { shopPurchases: ['golden_tongue', 'golden_tongue'] }],
  ['echoBought', { echoBought: -1 }], ['echoBought', { echoBought: 0.5 }],
  ['echoBought', { echoBought: 3 }], ['lastResidentId', { lastResidentId: 'child' }],
  ['bannedPlaceToday', { bannedPlaceToday: 'tower' }],
  ['history', { day: 2 }], ['history', { phase: 'resolving' }],
  ['recipeId', { activeRumors: [{ ...tree, recipeId: 'generic' } as unknown as ActiveRumor] }],
  ['slotId', { activeRumors: [{ ...tree, slotId: 'forest_3' }] }],
  ['중복 슬롯', { activeRumors: [tree, { ...tree, id: 'second' }] }],
  ['fedStreak', { activeRumors: [{ ...pack, fedStreak: 3 }] }],
  ['quantity', { activeRumors: [{ ...pack, quantity: 0 }] }],
  ['quantity', { activeRumors: [{ ...pack, quantity: 3 }] }],
  ['무리가 여러', { activeRumors: [pack, { ...pack, id: 'other' }] }],
  ['수량 합계', { activeRumors: [pack, { ...pack, id: 'other' }] }],
];
it.each(invalid)('%s 위반을 검출한다', (field, patch) => {
  expect(check({ ...sampleState, ...patch }, v13).join('\n')).toContain(field);
});

it('손패 이월과 재보관을 구분하고 종료 시 장수는 검사하지 않는다', () => {
  expect(check({ ...hit, phase: 'shop', storedCard: 'gold' }, v13)).toEqual([]);
  for (const phase of ['keep', 'payment'] as const) {
    expect(check({ ...hit, phase, storedCard: 'gold' }, v13).join()).toContain('storedCard');
  }
  for (const ending of ['bankruptcy', 'collapse', 'success'] as const) {
    const end = { ...hit, phase: 'ending' as const, ending, hand: [], selection: sampleState.selection };
    expect(check(end, v13)).toEqual([]);
    expect(check({ ...end, day: 2 }, v13).join()).toContain('history');
  }
});

it('설정에 따라 메아리·소문 수량·먹이 연속 일수 한도를 적용한다', () => {
  expect(check({ ...hit, echoBought: 3 }, v12)).toEqual([]);
  const state = { ...hit, activeRumors: [pack] };
  expect(check(state, v13)).toEqual([]);
  const config = { ...v13, monsterGrowthDays: 2, recipes: { ...v13.recipes,
    gold_eater: { ...v13.recipes.gold_eater, maxQuantity: 1 } } };
  const messages = check(state, config).join();
  expect(messages).toContain('fedStreak');
  expect(messages).toContain('quantity');
});

it('개발 모드에서만 잘못된 phase를 경고하고 반환 참조와 사유를 유지한다', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    vi.stubEnv('DEV', true);
    expect(reduce(sampleState, { type: 'PAY' }, v13).state).toBe(sampleState);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('phase=select'));
    expect(reduce(sampleState, { type: 'SELECT_CARD', id: 'tower' }, v13).reason).toBeDefined();
    vi.stubEnv('DEV', false);
    expect(reduce(sampleState, { type: 'PAY' }, v13).state).toBe(sampleState);
    expect(warn).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllEnvs();
    warn.mockRestore();
  }
});

it.each(['golden_tongue', 'echo'] as const)('%s 구매 로그는 응답 부착과 상태 복사 뒤에도 유지된다', id => {
  const entered = reduce(reduce(hit, { type: 'RESOLVE_DONE' }, v13).state, { type: 'OPEN_SHOP' }, v13).state;
  const event = { type: 'BUY', id } as const;
  const bought = reduce({ ...entered, gold: 5000 }, event, v13).state;
  const updated = attachTurnText(bought, bought.runId, bought.day, {
    rumorTitle: '', rumorText: '', residentDialogue: '', eventDescription: '열매가 열렸다.', source: 'fallback',
  });
  const copy = structuredClone(updated);
  expect(reduce(copy, event, v13).state).toBe(copy);
  // 게임 코드에서 구매 기록이 유실되는 결함을 주입해 독립적인 이벤트 로그로 검출한다.
  const broken = { ...copy, ownedGoldenTongue: false, echoBought: 0, shopPurchases: [] };
  const config = { ...v13, upgrades: { ...v13.upgrades, echo: { ...v13.upgrades.echo, maxPerRun: 1 } } };
  expect(() => reduce(broken, event, config)).toThrow('게임당 구매 한도');
  const reset = reduce(copy, { type: 'RESTART', runId: 'new', seed: 17 }, config).state;
  expect(reduce({ ...broken, runId: reset.runId }, event, config).state.gold).toBeLessThan(broken.gold);
});

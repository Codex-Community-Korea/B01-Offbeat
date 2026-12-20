import { expect, it } from 'vitest';
import { previewTurn, startGame, computeTurn, confirmTurn, createGame, reduce, selectCard } from './helpers/runWithInvariants';
import { v13, type GameState, type ResidentId, type SpecialRecipeId } from '../src/shared';
import { makeSelectState, settleAndAdvance } from './helpers/baselineRunner';

const initial = createGame(42, v13, 'run');
function select(id: SpecialRecipeId, state = initial, resident: ResidentId = 'merchant') {
  const [place, entity, property] = v13.recipes[id].cards;
  return makeSelectState(state.day, state.gold, state.risk, state.activeRumors, state,
    { place, entity, property }, resident);
}
function advance(id: SpecialRecipeId, state = initial) {
  return settleAndAdvance(confirmTurn(select(id, state), v13));
}
function last(state: GameState) {
  const result = state.history.at(-1);
  if (!result) throw new Error('정산 기록 없음');
  return result;
}

it('불완전한 선택과 잘못된 phase는 무시하고 hand와 무관하게 한 번만 확정한다', () => {
  const s = { ...select('golden_tree'), hand: [] };
  for (const key of ['place', 'entity', 'property'] as const) {
    const missing = { ...s, selection: { ...s.selection, [key]: null } };
    expect(confirmTurn(missing, v13)).toBe(missing);
  }
  for (const invalid of [{ ...s, residentId: null }, select('golden_tree', initial, 'priest'),
    select('gold_eater', { ...initial, lastResidentId: 'priest' }, 'priest')]) {
    expect(confirmTurn(invalid, v13)).toBe(invalid);
  }
  expect(() => reduce(s, { type: 'CONFIRM' }, v13)).toThrow(/hand/);
  const next = confirmTurn(s, v13);
  expect(next.phase).toBe('resolving');
  expect(next.hand).toEqual([]);
  expect(confirmTurn(next, v13)).toBe(next);
  expect(next.history).toHaveLength(1);
  expect(next.activeRumors[0]).toMatchObject({ id: 'run:1:golden_tree', title: '황금 나무',
    slotId: 'forest_1', description: '', assetKey: 'obj-golden_tree' });
});

it('붕괴일에는 발견과 수익을 잔액에 반영하고 먹이·증식 없이 연출에 진입한다', () => {
  const fed = advance('infinite_crystal', advance('gold_eater', advance('golden_tree')));
  const s = select('tree_of_time', { ...fed, risk: 95 });
  expect(previewTurn(s, v13)?.dayTotal).toEqual({ income: 1408, riskAfter: 100 });
  const next = confirmTurn(s, v13);
  expect(next).toMatchObject({ risk: 100, gold: s.gold + 1408, phase: 'resolving', ending: null,
    lastResidentId: 'merchant' });
  expect(last(next)).toMatchObject({ totalIncome: 1408, goldBefore: s.gold, goldAfterIncome: s.gold + 1408,
    riskDelta: 32, riskAfter: 100, growthEvents: [] });
  expect(last(next).incomeBreakdown.reduce((a, item) => a + item.amount, 0)).toBe(1408);
  expect(next.activeRumors.find(r => r.recipeId === 'gold_eater')).toMatchObject({ quantity: 1, fedStreak: 2 });
  expect(next.discoveredRecipes).toContainEqual({ id: 'tree_of_time', description: expect.stringMatching(/\S/), pendingDescription: true });
  expect(next.history).toHaveLength(s.history.length + 1);
  expect(next.lastResidentId).toBe(last(next).residentId);
  for (const type of ['CONFIRM', 'OPEN_SHOP', 'GO_KEEP', 'PAY'] as const) {
    expect(reduce(next, { type }, v13).state).toBe(next);
  }
});

it('시장은 즉시 수익을 주며 금지된 날에는 선택과 직접 확정을 모두 거부한다', () => {
  const market = confirmTurn(select('cursed_market'), v13);
  expect(last(market)).toMatchObject({ instantIncome: 600, totalIncome: 660, effectSlotId: 'market_1',
    newRumorId: null, riskDelta: 30 });
  expect(market.activeRumors).toEqual([]);
  expect(market.bannedPlaceToday).toBe('market');
  const next = settleAndAdvance(market);
  expect(next.bannedPlaceToday).toBeNull();
  expect(next.hand).not.toContain('market');
  const invalid = select('cursed_market', { ...next, bannedPlaceToday: 'market' });
  const unselected = { ...invalid, selection: initial.selection };
  const rejected = selectCard(unselected, 'market');
  expect(rejected.state).toBe(unselected);
  expect(rejected.reason).toBeTruthy();
  expect(confirmTurn(invalid, v13)).toBe(invalid);
  expect(confirmTurn(select('golden_tree', next), v13).bannedPlaceToday).toBeNull();
});

it('포식자 재제작은 기존 무리와 발견 기록을 유지하고 최대 수량 초과 시 일반 정산한다', () => {
  const fed = advance('gold_eater', advance('golden_tree'));
  const pack = fed.activeRumors.find(r => r.recipeId === 'gold_eater')!;
  expect(pack).toMatchObject({ fedStreak: 1, slotId: 'forest_3' });
  const discoveredRecipes = [{ id: 'gold_eater' as const, description: '기존 설명' }];
  const added = confirmTurn(select('gold_eater', { ...fed, discoveredRecipes }, 'priest'), v13);
  expect(added.activeRumors).toContainEqual({ ...pack, quantity: 2 });
  expect(last(added).newRumorId).toBe(pack.id);
  expect(added.discoveredRecipes).toEqual(discoveredRecipes);
  const over = confirmTurn(select('gold_eater', settleAndAdvance(added)), v13);
  expect(last(over)).toMatchObject({ recipeId: 'generic', genericReason: 'limit', instantIncome: 240,
    effectSlotId: 'forest_1', newRumorId: null, riskDelta: 41 });
  expect(over.discoveredRecipes).toEqual(discoveredRecipes);
});

it('시간의 나무와 메아리가 겹쳐도 연쇄 종류별 한 번만 기록한다', () => {
  const fed = advance('infinite_crystal', advance('gold_eater', advance('golden_tree')));
  const next = confirmTurn(select('tree_of_time', { ...fed, echoPending: true }), v13);
  expect(next.echoPending).toBe(false);
  expect(next.activeRumors.map(r => r.id)).toEqual(fed.activeRumors.map(r => r.id));
  expect(last(next)).toMatchObject({ productionIncome: 1280, residentBonus: 128,
    productionMultiplier: 2, totalIncome: 1408, effectSlotId: 'tower_1',
    comboEvents: [
      { kind: 'convert', from: 'golden_tree', to: 'gold_eater', value: 1 },
      { kind: 'amplify', from: 'infinite_crystal', to: 'gold_eater', value: 2 },
      { kind: 'double', from: 'tree_of_time', value: 2 },
    ] });
  expect(last(next).incomeBreakdown.map(item => item.amount)).toEqual([1280, 128]);
});

it('지속 생산이 없어도 메아리는 소모되고 먹이 없는 포식자의 위험은 부과된다', () => {
  const next = confirmTurn(select('gold_eater', { ...initial, echoPending: true }), v13);
  expect(next.echoPending).toBe(false);
  expect(last(next)).toMatchObject({ productionIncome: 0, riskDelta: 13, comboEvents: [] });
  expect(last(next).incomeBreakdown.map(item => item.amount)).toEqual([50]);
});

it('메아리는 판매 수익만 두 배로 만들고 황금 혀는 전체 기본 수익에 적용한다', () => {
  const s = { ...advance('golden_tree'), echoPending: true, ownedGoldenTongue: true };
  const result = last(confirmTurn(select('cursed_market', s), v13));
  expect(result).toMatchObject({ productionIncome: 300, instantIncome: 600, residentBonus: 180,
    totalIncome: 1080, comboEvents: [{ kind: 'double', from: 'echo', value: 2 }] });
  expect(result.incomeBreakdown.map(item => item.amount)).toEqual([300, 600, 180]);
});

it('일반 조합은 장소의 대표 슬롯에 표시하며 위험 변화는 하한 적용 전 값이다', () => {
  const state = makeSelectState(1, 100, 0, [], initial,
    { place: 'mine', entity: 'water', property: 'heal' }, 'priest');
  const next = confirmTurn(state, v13);
  expect(last(next)).toMatchObject({ recipeId: 'generic', genericReason: 'not_recipe', effectSlotId: 'mine_1',
    riskAfter: 0, riskDelta: -20, instantIncome: 40, totalIncome: 40 });
  expect(next.discoveredRecipes).toEqual([]);
});

it('아이 결과는 결정적이고 실패 위험을 항목으로 남긴다', () => {
  const outcomes = new Set<string>();
  for (let seed = 0; seed < 32; seed++) {
    const s = select('golden_tree', { ...initial, seed }, 'child');
    const next = confirmTurn(s, v13);
    const result = last(next);
    expect(confirmTurn(s, v13)).toEqual(next);
    expect(confirmTurn(next, v13)).toBe(next);
    expect(settleAndAdvance(next).history.at(-1)).toEqual(result);
    outcomes.add(result.residentOutcome);
    if (result.residentOutcome === 'child_gold') {
      expect(result).toMatchObject({ residentBonus: 45, riskDelta: 5 });
    } else {
      expect(result).toMatchObject({ residentBonus: 0, riskDelta: 15 });
      expect(result.riskBreakdown).toContainEqual({ source: '아이', delta: 10 });
    }
  }
  expect(outcomes).toEqual(new Set(['child_gold', 'child_risk']));
});

it('미리보기용 계산은 아이의 두 결과를 추첨 없이 분리하고 상태를 바꾸지 않는다', () => {
  const state = select('golden_tree', initial, 'child');
  const before = structuredClone(state);
  const config = { ...v13, minRisk: 7 };
  const gold = computeTurn(state, config, 'gold');
  const risk = computeTurn(state, config, 'risk');
  expect(gold?.result).toMatchObject({ totalIncome: 195, riskDelta: 5, riskAfter: 7 });
  expect(risk?.result).toMatchObject({ totalIncome: 150, riskDelta: 15, riskAfter: 15 });
  expect(computeTurn(state, config, 'gold')).toEqual(gold);
  expect(state).toEqual(before);
});

it('먹이가 부족하면 기존 연속 공급 일수가 초기화된다', () => {
  const fed = advance('gold_eater', advance('golden_tree'));
  const activeRumors = fed.activeRumors.filter(r => r.recipeId === 'gold_eater');
  expect(activeRumors[0].fedStreak).toBe(1);
  const next = confirmTurn(select('infinite_crystal', { ...fed, activeRumors }), v13);
  expect(next.activeRumors[0].fedStreak).toBe(0);
  expect(last(next)).toMatchObject({ riskDelta: 19, comboEvents: [], growthEvents: [] });
});

it('기존 슬롯을 유지하고 가장 작은 빈 슬롯을 다시 사용한다', () => {
  const two = advance('golden_tree', advance('golden_tree'));
  expect(two.activeRumors.map(r => r.slotId)).toEqual(['forest_1', 'forest_2']);
  const activeRumors = two.activeRumors.filter(r => r.slotId === 'forest_2');
  const next = confirmTurn(select('golden_tree', { ...two, activeRumors }), v13);
  expect(next.activeRumors.map(r => r.slotId)).toEqual(['forest_2', 'forest_1']);
  expect(next.discoveredRecipes).toHaveLength(1);
});

it('위험이 정확히 상한에 도달하면 즉시 수익과 상인 보너스를 지급하고 연출에 진입한다', () => {
  const next = confirmTurn(select('cursed_market', { ...initial, risk: 70 }), v13);
  expect(next).toMatchObject({ gold: initial.gold + 660, risk: 100, phase: 'resolving', ending: null });
  expect(last(next)).toMatchObject({ goldAfterIncome: initial.gold + 660, totalIncome: 660, riskDelta: 30 });
});

it('수정은 광산의 최소 번호 빈 슬롯을 사용하고 우물은 well_1을 사용한다', () => {
  const both = advance('infinite_crystal', advance('infinite_crystal', { ...initial, gold: 1000 }));
  expect(both.activeRumors.map(r => r.slotId)).toEqual(['mine_1', 'mine_2']);
  const activeRumors = both.activeRumors.filter(r => r.slotId === 'mine_2');
  const restored = advance('infinite_crystal', { ...both, activeRumors });
  const next = confirmTurn(select('sacred_well', restored), v13);
  expect(next.activeRumors.map(r => r.slotId)).toEqual(['mine_2', 'mine_1', 'well_1']);
});

it('실험 설정의 생산량과 소비 한도, 변환율을 미리보기와 정산에 함께 적용한다', () => {
  const config = {
    ...v13, recipes: {
      ...v13.recipes,
      golden_tree: { ...v13.recipes.golden_tree, goldPerTree: 3 },
      gold_eater: { ...v13.recipes.gold_eater, goldPerMonster: 2, gemsPerGold: 3 },
    },
  };
  const s = select('gold_eater', advance('golden_tree'));
  const preview = previewTurn(s, config);
  const result = last(confirmTurn(s, config));
  expect(result).toMatchObject({
    producedGoldResource: 3, consumedGoldResource: 2, producedGems: 6, productionIncome: 2070,
  });
  expect(preview?.newRumorEffect.incomeText).toContain('보석 6개');
  expect(preview?.dayTotal).toEqual({ income: result.totalIncome, riskAfter: result.riskAfter });
  const limited = { ...config, recipes: { ...config.recipes, golden_tree: v13.recipes.golden_tree } };
  expect(last(confirmTurn(s, limited))).toMatchObject({
    producedGoldResource: 1, consumedGoldResource: 1, producedGems: 3, productionIncome: 960,
  });
});

it('설정에서 보장한 손패의 조합을 정산에도 적용한다', () => {
  const config = structuredClone(v13);
  // 기본 프리셋의 리터럴 타입은 유지하고 런타임 설정만 바꾼다.
  Object.assign(config.recipes.golden_tree, { cards: ['forest', 'water', 'multiply'] });
  const state = startGame(initial, config);
  expect(state.hand).toEqual(expect.arrayContaining(['forest', 'water', 'multiply']));
  const input = { ...state, residentId: 'merchant' as const,
    selection: { place: 'forest', entity: 'water', property: 'multiply' } as const };
  expect(previewTurn(input, config)?.recipeId).toBe('golden_tree');
  expect(last(confirmTurn(input, config)).recipeId).toBe('golden_tree');
  expect(last(confirmTurn(select('golden_tree'), config)).recipeId).toBe('generic');
});

it('지속 생산 수익이 0이면 황금 생산 여부와 관계없이 경고하고 확정을 허용한다', () => {
  const config = { ...v13, goldSalePrice: 0 };
  const state = select('tree_of_time', advance('golden_tree'));
  expect(previewTurn(state, config)?.warnings).toContainEqual(expect.stringContaining('위험만 +8'));
  expect(last(confirmTurn(state, config))).toMatchObject({
    recipeId: 'tree_of_time', producedGoldResource: 1, productionIncome: 0,
  });
});

it('실험 설정에서 황금을 생산하지 않아도 T=M이면 무리의 연속 공급일이 증가한다', () => {
  const config = { ...v13, recipes: { ...v13.recipes,
    golden_tree: { ...v13.recipes.golden_tree, goldPerTree: 0 } } };
  const next = confirmTurn(select('gold_eater', advance('golden_tree')), config);
  expect(last(next).producedGoldResource).toBe(0);
  expect(next.activeRumors.find(r => r.recipeId === 'gold_eater')?.fedStreak).toBe(1);
});

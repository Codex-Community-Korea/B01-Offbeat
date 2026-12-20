import { expect, it } from 'vitest';
import { confirmTurn, createGame, previewTurn } from './helpers/runWithInvariants';
import { v13, type GameState, type ResidentId, type SpecialRecipeId } from '../src/shared';
import { makeSelectState, settleAndAdvance } from './helpers/baselineRunner';

const initial = createGame(42, v13, 'preview');
function select(id: SpecialRecipeId, resident: ResidentId = 'merchant', state = initial) {
  const [place, entity, property] = v13.recipes[id].cards;
  return makeSelectState(state.day, state.gold, state.risk, state.activeRumors,
    state, { place, entity, property }, resident);
}

it('카드가 부족하거나 select가 아니면 미리보기가 없다', () => {
  const state = select('golden_tree');
  for (const field of ['place', 'entity', 'property']) {
    expect(previewTurn({ ...state, selection: { ...state.selection, [field]: null } }, v13)).toBeNull();
  }
  expect(previewTurn({ ...state, phase: 'resolving' }, v13)).toBeNull();
});

it.each([
  ['golden_tree', 'daily'], ['gold_eater', 'daily'], ['infinite_crystal', 'daily'],
  ['sacred_well', 'daily'], ['tree_of_time', 'today'], ['cursed_market', 'instant'],
] as const)('%s 미리보기는 입력을 바꾸지 않고 확정 결과와 일치한다', (id, duration) => {
  const state = select(id);
  const before = structuredClone(state);
  const preview = previewTurn(state, v13);
  expect(state).toStrictEqual(before);
  const result = confirmTurn(state, v13).history.at(-1)!;
  expect(preview).toMatchObject({
    recipeId: id, genericReason: null,
    newRumorEffect: { duration, incomeText: expect.stringMatching(/\S/) },
    dayTotal: { income: result.totalIncome, riskAfter: result.riskAfter },
  });
});

it('아이의 성공과 실패를 모두 보여 주며 실제 결과는 둘 중 하나다', () => {
  const state = select('golden_tree', 'child');
  const preview = previewTurn(state, v13);
  const a = { income: 195, riskAfter: 5 };
  const b = { income: 150, riskAfter: 15 };
  expect(preview?.dayTotal).toEqual({ a, b, chance: 0.5 });
  for (let seed = 0; seed < 16; seed++) {
    const input = { ...state, seed };
    expect(previewTurn(input, v13)).toEqual(preview);
    const result = confirmTurn(input, v13).history.at(-1)!;
    expect({ income: result.totalIncome, riskAfter: result.riskAfter })
      .toEqual(result.residentOutcome === 'child_gold' ? a : b);
  }
});

it('① 수량 한도 초과는 일반 소문으로 처리한다고 경고한다', () => {
  const first = settleAndAdvance(confirmTurn(select('sacred_well'), v13));
  const state = select('sacred_well', 'merchant', first);
  const preview = previewTurn(state, v13);
  expect(preview).toMatchObject({ recipeId: 'generic', genericReason: 'limit',
    newRumorEffect: { duration: 'instant' } });
  expect(preview?.warnings).toContain('최대 수량 초과: 일반 소문으로 처리됩니다');
});

it('② 시간의 나무는 생산이 없을 때만 위험 증가를 경고한다', () => {
  const empty = previewTurn(select('tree_of_time'), v13);
  expect(empty?.warnings).toContainEqual(expect.stringMatching(/지속 생산.*위험.*\+8/));
  const tree = settleAndAdvance(confirmTurn(select('golden_tree'), v13));
  expect(previewTurn(select('tree_of_time', 'merchant', tree), v13)?.warnings).toEqual([]);
});

it('③ 황금 없는 포식자와 보석 없는 수정에 각각 경고한다', () => {
  expect(previewTurn(select('gold_eater'), v13)?.warnings).toContainEqual(expect.stringMatching(/황금.*위험/));
  expect(previewTurn(select('infinite_crystal'), v13)?.warnings).toContainEqual(expect.stringMatching(/보석.*위험/));
});

it('④ 설정의 납부액보다 적으면 파산 경고, 같으면 경고 없음', () => {
  const state = select('golden_tree');
  expect(previewTurn(state, { ...v13, fees: [301] })?.warnings)
    .toEqual(['이대로 확정하면 납부액이 부족해 파산합니다']);
  expect(previewTurn(state, { ...v13, fees: [300] })?.warnings).toEqual([]);
  expect(previewTurn({ ...state, residentId: 'child' }, { ...v13, fees: [275] })?.warnings)
    .toEqual(['운이 나쁘면 파산합니다']);
});

it('⑤ 위험도 상한에 도달할 때만 붕괴를 경고한다', () => {
  const state = select('golden_tree');
  expect(previewTurn({ ...state, risk: 90 }, v13)?.warnings)
    .toEqual(['위험도 100%에 도달해 마을이 붕괴합니다']);
  expect(previewTurn({ ...state, risk: 89 }, v13)?.warnings).toEqual([]);
});

it('주민이 없거나 선택 자체가 금지되면 null을 반환한다', () => {
  const state = select('golden_tree');
  expect(previewTurn({ ...state, residentId: null }, v13)).toBeNull();
  expect(previewTurn({ ...state, residentId: 'priest' }, v13)).toBeNull();
  expect(previewTurn({ ...select('cursed_market'), bannedPlaceToday: 'market' }, v13)).toBeNull();
});

it('기존 소문의 위험과 새 소문의 위험을 구분하고 재료가 생기면 경고를 해제한다', () => {
  const pack = settleAndAdvance(confirmTurn(select('gold_eater'), v13));
  const crystal = select('infinite_crystal', 'merchant', pack);
  const preview = previewTurn(crystal, v13);
  expect(preview?.newRumorEffect.riskDelta).toBe(6);
  expect(preview?.warnings).toHaveLength(2);
  const both = settleAndAdvance(confirmTurn(crystal, v13));
  const state = select('golden_tree', 'merchant', both);
  const result = confirmTurn(state, v13).history.at(-1)!;
  expect(previewTurn(state, v13)).toMatchObject({
    newRumorEffect: { riskDelta: 5 }, warnings: [],
    dayTotal: { income: result.totalIncome, riskAfter: result.riskAfter },
  });
});

it('일반 전환 시 일반 속성의 위험과 즉시 수익을 표시한다', () => {
  const well = settleAndAdvance(confirmTurn(select('sacred_well'), v13));
  const preview = previewTurn(select('sacred_well', 'merchant', well), v13);
  expect(preview?.newRumorEffect).toEqual({ duration: 'instant', riskDelta: -15, incomeText: '즉시 40G' });
});

it('붕괴한 결과는 파산 경고에서 제외하되 아이의 다른 결과는 별도로 판정한다', () => {
  const state = { ...select('golden_tree', 'child'), risk: 85 };
  expect(previewTurn(state, { ...v13, fees: [275] })?.warnings)
    .toEqual(['운이 나쁘면 마을이 붕괴합니다']);
  expect(previewTurn(state, { ...v13, fees: [300] })?.warnings)
    .toEqual(['운이 나쁘면 파산합니다', '운이 나쁘면 마을이 붕괴합니다']);
  expect(previewTurn({ ...state, residentId: 'merchant', risk: 90 }, { ...v13, fees: [301] })?.warnings)
    .toEqual(['위험도 100%에 도달해 마을이 붕괴합니다']);
});

it('④ 일반 주민은 오늘 납부액으로 판정하고 기존 생산 경고도 유지한다', () => {
  const state = { ...select('gold_eater'), day: 2 };
  const config = { ...v13, fees: [50, 151] };
  expect(previewTurn(state, config)?.warnings).toEqual([
    expect.stringMatching(/황금.*위험/),
    '이대로 확정하면 납부액이 부족해 파산합니다',
  ]);
  expect(previewTurn({ ...state, gold: 101 }, config)?.warnings).toHaveLength(1);
});

it('④ 아이는 실패만 부족하거나 두 경우 모두 부족해도 파산 경고를 한 번만 표시한다', () => {
  const state = select('golden_tree', 'child');
  for (const fee of [251, 296]) {
    expect(previewTurn(state, { ...v13, fees: [fee] })?.warnings).toEqual(['운이 나쁘면 파산합니다']);
  }
  expect(previewTurn(state, { ...v13, fees: [250] })?.warnings).toEqual([]);
});

it('⑤ 일반 주민은 상한을 초과해도 붕괴 경고와 기존 시간의 나무 경고를 함께 표시한다', () => {
  const state = { ...select('tree_of_time'), risk: 99 };
  expect(previewTurn(state, v13)?.warnings).toEqual([
    expect.stringMatching(/지속 생산.*위험/),
    '위험도 100%에 도달해 마을이 붕괴합니다',
  ]);
});

it('⑤ 아이는 실패만 붕괴하거나 양쪽 모두 붕괴해도 전용 경고를 한 번만 표시한다', () => {
  const state = select('golden_tree', 'child');
  for (const risk of [85, 95]) {
    expect(previewTurn({ ...state, risk }, v13)?.warnings).toEqual(['운이 나쁘면 마을이 붕괴합니다']);
  }
  expect(previewTurn({ ...state, risk: 84 }, v13)?.warnings).toEqual([]);
});

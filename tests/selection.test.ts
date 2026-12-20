import { expect, it } from 'vitest';
import { createGame, reduce, selectCard, selectResident, startGame } from './helpers/runWithInvariants';
import { v13, type CardId, type GameState, type Phase } from '../src/shared';
import { sampleState as sample } from './fixtures/sampleState';

it('START는 title에서 select로 전환하고 단서 로딩을 시작한다', () => {
  const title: GameState = { ...createGame(42, v13, 'run'), clueStatus: 'fallback' };
  const before = structuredClone(title);
  const next = startGame(title, v13);
  expect(next).toMatchObject({ phase: 'select', clueStatus: 'loading' });
  expect(reduce(title, { type: 'START' }, v13)).toEqual({ state: next });
  expect(title).toEqual(before);
  expect(startGame(next, v13)).toBe(next);
});

const phases: Phase[] = ['title', 'tutorial', 'select', 'resolving', 'settlement', 'shop', 'keep', 'payment', 'ending'];
it.each(phases)('%s에서 유효하지 않은 호출은 같은 상태를 돌려준다', phase => {
  const s = { ...sample, phase };
  if (phase !== 'title') expect(startGame(s, v13)).toBe(s);
  if (phase !== 'select') {
    for (const result of [selectCard(s, 'tower'), selectCard(s, 'gold'), selectResident(s, 'priest')]) {
      expect(result.state).toBe(s);
      expect(result.reason).toBeUndefined();
    }
  }
});

it('카드 선택 순서에 무관하며 입력을 바꾸지 않는다', () => {
  const before = structuredClone(sample);
  const choose = (ids: CardId[]) => ids.reduce((s, id) => selectCard(s, id).state, sample);
  const a = choose(['multiply', 'forest', 'gold']);
  const b = choose(['gold', 'multiply', 'forest']);
  expect(a).toEqual(b);
  expect(a.selection).toEqual({ place: 'forest', entity: 'gold', property: 'multiply' });
  expect(sample).toEqual(before);
});

it.each([
  ['place', 'forest', 'mine'],
  ['entity', 'gold', 'gem'],
  ['property', 'multiply', 'duplicate'],
] as const)('%s 카드 교체와 재클릭 해제', (category, first, second) => {
  const selected = selectCard(sample, first).state;
  const replaced = selectCard(selected, second).state;
  expect(selected.selection[category]).toBe(first);
  expect(replaced.selection[category]).toBe(second);
  expect(selectCard(replaced, second).state.selection).toEqual(sample.selection);
});

it('손패 밖의 카드는 선택과 주민을 그대로 두고 사유를 반환한다', () => {
  const state = selectResident(selectCard(sample, 'mine').state, 'priest').state;
  const result = reduce(state, { type: 'SELECT_CARD', id: 'tower' }, v13);
  expect(result.state).toBe(state);
  expect(result.reason).toBeTruthy();
});

it('사제 선택 후 황금으로 교체하면 사제만 해제하고 이유를 전달한다', () => {
  const priest = selectResident(selectCard(sample, 'gem').state, 'priest').state;
  const result = reduce(priest, { type: 'SELECT_CARD', id: 'gold' }, v13);
  expect(result.state.selection.entity).toBe('gold');
  expect(result.state.residentId).toBeNull();
  expect(result.reason).toContain('황금');
  expect(priest.residentId).toBe('priest');
  expect(priest.selection.entity).toBe('gem');
});

it('황금 선택 후 사제를 거부하고 이전 주민을 유지한다', () => {
  const merchant = selectResident(sample, 'merchant').state;
  const gold = selectCard(merchant, 'gold').state;
  expect(gold.residentId).toBe('merchant');
  const result = reduce(gold, { type: 'SELECT_RESIDENT', id: 'priest' }, v13);
  expect(result.state).toBe(gold);
  expect(result.reason).toContain('황금');
  const cleared = selectCard(gold, 'gold').state;
  expect(selectResident(cleared, 'priest').state.residentId).toBe('priest');
});

it('전날 확정한 사제만 연속 선택할 수 없다', () => {
  const state: GameState = { ...sample, lastResidentId: 'priest' };
  const rejected = selectResident(state, 'priest');
  expect(rejected.state).toBe(state);
  expect(rejected.reason).toBe('사제는 어제 기도했습니다');
  const changed = selectResident(selectResident(state, 'merchant').state, 'child').state;
  expect(changed.residentId).toBe('child');
  expect(changed.lastResidentId).toBe('priest');
});

it.each(['merchant', 'priest', 'child'] as const)('%s 재클릭은 선택을 해제한다', id => {
  const selected = selectResident(sample, id).state;
  expect(selected.residentId).toBe(id);
  expect(selectResident(selected, id)).toEqual({ state: sample });
});

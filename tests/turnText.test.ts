import { expect, it, vi } from 'vitest';
import { attachTurnText, confirmTurn, restart } from './helpers/runWithInvariants';
import { v13, type GameState, type TurnText } from '../src/shared';
import { sampleState } from './fixtures/sampleState';
import { special } from '../src/ai/fallback';

const first = confirmTurn({ ...sampleState, residentId: 'merchant',
  selection: { place: 'forest', entity: 'gold', property: 'multiply' } }, v13);
const text: TurnText = { rumorTitle: '황금 나무', rumorText: '소문', residentDialogue: '대화',
  eventDescription: '첫 열매', source: 'ai' };
const later: TurnText = { ...text, eventDescription: '다른 열매', source: 'fallback' };

it('다른 실행의 문장은 무시하며 재시작 후에도 이전 응답을 거부한다', () => {
  const reset = restart(first, 'new', 21);
  expect(attachTurnText(reset, first.runId, first.day, text)).toBe(reset);
  expect(attachTurnText(first, reset.runId, first.day, text)).toBe(first);
});

it('도착 순서와 phase에 관계없이 첫 발견과 각 활성 소문의 생성일을 구분한다', () => {
  const second = confirmTurn({ ...first, day: 2, phase: 'select' }, v13);
  const ended: GameState = { ...second, phase: 'ending', ending: 'success' };
  const snapshot = structuredClone(ended);
  const dayTwo = attachTurnText(ended, ended.runId, 2, later);
  expect(dayTwo.discoveredRecipes[0]).toEqual({
    id: 'golden_tree', description: special.golden_tree.eventDescription, pendingDescription: true,
  });
  expect(dayTwo.activeRumors.map(r => r.description)).toEqual(['', '다른 열매']);
  const both = attachTurnText(dayTwo, ended.runId, 1, text);
  expect(both.discoveredRecipes).toEqual([{ id: 'golden_tree', description: '첫 열매' }]);
  expect(both.activeRumors.map(r => r.description)).toEqual(['첫 열매', '다른 열매']);
  expect(both.turnTexts).toEqual({ 1: text, 2: later });
  const repeated = attachTurnText(both, ended.runId, 1, later);
  expect(repeated.turnTexts[1]).toEqual(later);
  expect(repeated.activeRumors).toEqual(both.activeRumors);
  expect(repeated.discoveredRecipes).toEqual(both.discoveredRecipes);
  expect(ended).toEqual(snapshot);
});

it('일회성 소문도 설명을 기록하며 재도전 후 기존 설명은 보존한다', () => {
  const input: GameState = { ...sampleState, residentId: 'merchant',
    selection: { place: 'market', entity: 'gold', property: 'curse' } };
  const market = confirmTurn(input, v13);
  const saved = attachTurnText(market, market.runId, market.day, text);
  expect(saved.discoveredRecipes).toEqual([{ id: 'cursed_market', description: '첫 열매' }]);
  const next = restart(saved, 'new', 21);
  const repeated = confirmTurn({ ...next, phase: 'select', selection: input.selection, residentId: 'merchant' }, v13);
  expect(attachTurnText(repeated, next.runId, 1, later).discoveredRecipes).toEqual(saved.discoveredRecipes);
});

it('재도전 시 첫 발견의 기본 설명을 확정하고 이전 실행의 응답은 무시한다', () => {
  const reset = restart(first, 'new', 28);
  const current = confirmTurn({ ...reset, phase: 'select', residentId: 'merchant',
    selection: { place: 'well', entity: 'water', property: 'heal' } }, v13);
  expect(attachTurnText(current, first.runId, first.day, text)).toBe(current);
  const updated = attachTurnText(current, current.runId, current.day, later);
  expect(updated.discoveredRecipes).toEqual([
    { id: 'golden_tree', description: special.golden_tree.eventDescription },
    { id: 'sacred_well', description: later.eventDescription },
  ]);
});

it('특수 소문 여섯 종의 첫 발견 설명은 폴백과 재도전 이후에도 유지된다', ({ onTestFinished }) => {
  onTestFinished(() => { vi.unstubAllGlobals(); });
  const ids = ['golden_tree', 'gold_eater', 'infinite_crystal', 'sacred_well', 'cursed_market', 'tree_of_time'] as const;
  const fetchRequest = vi.fn(() => { throw new Error('수첩에서 별도 AI 요청 발생'); });
  vi.stubGlobal('fetch', fetchRequest);
  let state = sampleState;
  for (const id of ids) {
    const [place, entity, property] = v13.recipes[id].cards;
    const settled = confirmTurn({ ...state, residentId: 'merchant', selection: { place, entity, property } }, v13);
    const saved = attachTurnText(settled, settled.runId, settled.day, { ...later, eventDescription: id });
    const reset = restart(saved, 'retry-' + id, state.seed);
    state = { ...sampleState, runId: reset.runId, discoveredRecipes: reset.discoveredRecipes };
  }
  expect(state.discoveredRecipes).toEqual(ids.map(id => ({ id, description: id })));
  expect(fetchRequest).not.toHaveBeenCalled();
});

it('서버 응답을 그대로 전달해도 TurnText에는 §4 필드만 저장한다', () => {
  const response = { ...text, requestId: `${first.runId}-d${first.day}` };
  const next = attachTurnText(first, first.runId, first.day, response);
  expect(next.turnTexts[first.day]).toStrictEqual(text);
  expect(next.turnTexts[first.day]).not.toHaveProperty('requestId');
});

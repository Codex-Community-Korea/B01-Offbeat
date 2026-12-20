import { afterEach, expect, it, vi } from 'vitest';
import { loadDiscovered, saveDiscovered, type StorageLike } from '../src/game/persistence';
import { specialRecipeIds, v13, type GameState } from '../src/shared';
import { sampleState } from './fixtures/sampleState';
import { attachTurnText, createGame, reduce, restart } from './helpers/runWithInvariants';

const key = 'rumor.discovered.v2';
const entries = specialRecipeIds.map(id => ({ id, description: '발견한 소문' }));
function storage(raw: string | null = null) {
  const values = new Map<string, string>();
  if (raw !== null) values.set(key, raw);
  return {
    getItem: vi.fn((name: string) => values.get(name) ?? null),
    setItem: vi.fn((name: string, value: string) => { values.set(name, value); }),
  } satisfies StorageLike;
}
function denied(): never { throw new Error('저장소 접근 거부'); }

afterEach(() => { vi.unstubAllGlobals(); });

it('기본 저장소의 v2 키에 특수 소문과 설명을 저장하고 복원한다', () => {
  const store = storage();
  vi.stubGlobal('localStorage', store);
  expect(loadDiscovered()).toEqual([]);
  saveDiscovered(entries);
  expect(store.setItem).toHaveBeenCalledWith(key, JSON.stringify(entries));
  expect(loadDiscovered()).toEqual(entries);
  expect(store.getItem).toHaveBeenCalledWith(key);
});

it.each(['{', 'null', '{}', '"golden_tree"', '42'])('잘못된 JSON 또는 배열 외 값 %s을 버린다', raw => {
  expect(loadDiscovered(storage(raw))).toEqual([]);
});

it('허용된 ID만 최초 발견 순으로 남기고 유니코드 문자 기준으로 설명을 정규화한다', () => {
  const text = '🌳'.repeat(60);
  const store = storage(JSON.stringify([
    null, false, 'golden_tree', {}, { id: 'generic' }, { id: 'unknown' }, { id: ['gold_eater'] },
    { id: 'golden_tree', description: text, other: true }, { id: 'golden_tree', description: '다른 설명' },
    { id: 'gold_eater', description: text + '초' }, { id: 'sacred_well', description: 17 },
    { id: 'tree_of_time' },
  ]));
  expect(loadDiscovered(store)).toEqual([
    { id: 'golden_tree', description: text }, { id: 'gold_eater', description: '' },
    { id: 'sacred_well', description: '' }, { id: 'tree_of_time', description: '' },
  ]);
});

it('저장 시에도 일반 소문과 긴 설명을 걸러낸다', () => {
  const store = storage();
  saveDiscovered([{ id: 'generic', description: '' }, { id: 'gold_eater', description: '가'.repeat(61) }], store);
  expect(store.getItem(key)).toBe(JSON.stringify([{ id: 'gold_eater', description: '' }]));
});

it('읽기 실패 시 마지막으로 읽은 값을 복사해 복원한다', () => {
  const store = storage(JSON.stringify(entries));
  loadDiscovered(store)[0].description = '변경';
  store.getItem.mockImplementation(denied);
  expect(loadDiscovered(store)).toEqual(entries);
});

it('쓰기만 실패해도 이전 저장값보다 세션의 최신 설명이 우선하며 다음 저장에서 복구된다', () => {
  const store = storage('[]');
  store.setItem.mockImplementationOnce(denied);
  const input = structuredClone(entries);
  saveDiscovered(input, store);
  input.length = 0;
  expect(loadDiscovered(store)).toEqual(entries);
  expect(loadDiscovered(storage())).toEqual([]);
  saveDiscovered(entries, store);
  expect(store.getItem(key)).toBe(JSON.stringify(entries));
  store.setItem(key, '[]');
  expect(loadDiscovered(store)).toEqual([]);
});

it('읽기와 쓰기가 모두 거부돼도 빈 목록까지 세션에 저장한다', () => {
  const blocked = { getItem: denied, setItem: denied };
  saveDiscovered(entries, blocked);
  expect(loadDiscovered(blocked)).toEqual(entries);
  saveDiscovered([], blocked);
  expect(loadDiscovered(blocked)).toEqual([]);
});

it('localStorage가 없거나 속성 접근 자체가 거부돼도 동작한다', () => {
  vi.stubGlobal('localStorage', undefined);
  saveDiscovered(entries);
  expect(loadDiscovered()).toEqual(entries);
  vi.stubGlobal('localStorage', storage());
  saveDiscovered(entries);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: denied });
  expect(loadDiscovered()).toEqual(entries);
  saveDiscovered([]);
  expect(loadDiscovered()).toEqual([]);
});

it('CONFIRM 뒤 설명만 바뀌어도 저장하고 앱 재시작과 재도전에서 유지한다', () => {
  const store = storage();
  const state: GameState = { ...sampleState, residentId: 'merchant',
    selection: { place: 'forest', entity: 'gold', property: 'multiply' } };
  const confirmed = reduce(state, { type: 'CONFIRM' }, v13).state;
  expect(confirmed.discoveredRecipes[0].pendingDescription).toBe(true);
  saveDiscovered(confirmed.discoveredRecipes, store);
  expect(loadDiscovered(store)).toEqual([{ id: 'golden_tree', description: '숲길을 따라 황금빛 가지가 고개를 숙였다.' }]);
  const filled = attachTurnText(confirmed, state.runId, state.day, {
    rumorTitle: '나무', rumorText: '소문', residentDialogue: '대화', eventDescription: '숲에 황금 열매가 열렸다.', source: 'ai',
  });
  saveDiscovered(filled.discoveredRecipes, store);
  const restored = createGame(42, v13, 'restored', loadDiscovered(store));
  const retry = restart(restored, 'retry', 43);
  for (const current of [restored, retry]) {
    expect(current.discoveredRecipes).toEqual([{ id: 'golden_tree', description: '숲에 황금 열매가 열렸다.' }]);
  }
});

it('앱 초기화 직후 첫 자동 저장이 기존 발견 목록과 설명을 보존한다', async () => {
  // 페이지를 다시 열면 이전 세션의 미저장 캐시는 사라진다.
  vi.resetModules();
  const app = await import('../src/game/persistence');
  const store = storage(JSON.stringify(entries));
  vi.stubGlobal('localStorage', store);
  const state = createGame(42, v13, 'mounted', app.loadDiscovered());
  app.saveDiscovered(state.discoveredRecipes);
  expect(JSON.parse(store.getItem(key)!)).toStrictEqual(entries);
});

it('v2 빈 설명은 복원 후 같은 조합을 확정해도 새 발견이나 이번 판의 설명으로 바뀌지 않는다', () => {
  const prior = [{ id: 'golden_tree', description: '' }] as const;
  const store = storage(JSON.stringify(prior));
  const loaded = loadDiscovered(store);
  const state = createGame(42, v13, 'loaded', loaded);
  const confirmed = reduce({ ...state, phase: 'select', hand: sampleState.hand, residentId: 'merchant',
    selection: { place: 'forest', entity: 'gold', property: 'multiply' } }, { type: 'CONFIRM' }, v13).state;
  const updated = attachTurnText(confirmed, state.runId, state.day, {
    rumorTitle: '나무', rumorText: '소문', residentDialogue: '대화', eventDescription: '올해의 열매', source: 'ai',
  });
  expect(updated.history[0].firstDiscovery).toBe(false);
  expect(updated.activeRumors[0].description).toBe('올해의 열매');
  saveDiscovered(updated.discoveredRecipes, store);
  expect(loadDiscovered(store)).toStrictEqual(prior);
});

it('restores legacy notebook discoveries and prefers completed v2 descriptions', () => {
  const data = new Map([
    ['rumor.discovered.v2', JSON.stringify([{ id: 'golden_tree', description: '새 기록' }])],
    ['rumor:notebook:v1', JSON.stringify([
      { id: 'golden_tree', description: '이전 설명' },
      { id: 'gold_eater', description: '발자국', pendingDescription: true },
    ])],
  ]);
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
  expect(loadDiscovered(storage)).toEqual([
    { id: 'golden_tree', description: '새 기록' },
    { id: 'gold_eater', description: '발자국' },
  ]);
});

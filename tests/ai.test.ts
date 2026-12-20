import { buildRumorTextRequest as gameRequest } from '../src/game';
import { expect, it } from 'vitest';
import {
  buildClueTextRequest, buildEffectSummary, buildRumorTextRequest, cardIds, cards,
  clueTextLimit, lookupRecipe, rumorTextLimits, v13, validateRumorTextRequest,
} from '../src/shared';
import {
  confirmTurn, createGame, runWithInvariants, selectCard, selectResident, startGame,
} from './helpers/runWithInvariants';
import { settleAndAdvance } from './helpers/baselineRunner';

const summary = runWithInvariants(buildEffectSummary);
const rumorRequest = runWithInvariants(buildRumorTextRequest);
const clueRequest = runWithInvariants(buildClueTextRequest);
const validate = runWithInvariants(validateRumorTextRequest);
const forbidden = /\p{Nd}|[%％]|퍼센트|골드|\bG\b/iu;
const combinations = cardIds.place.flatMap(place => cardIds.entity.flatMap(entity =>
  cardIds.property.map(property => ({ place, entity, property }))));

it.each(combinations)('$place/$entity/$property 효과 문구에 금지 표현이 없다', chosen => {
  const { place, entity, property } = chosen;
  const recipeId = lookupRecipe(place, entity, property);
  const text = summary(recipeId, chosen);
  expect(text.trim()).not.toBe('');
  expect(text).not.toMatch(forbidden);
  const generic = summary('generic', chosen);
  expect(generic).toContain(cards[entity].name);
  expect(generic).not.toContain(cards[place].name);
  expect(generic).not.toMatch(forbidden);
  if (recipeId !== 'generic') expect(summary(recipeId)).toBe(text);
});

it('카드 없는 일반 효과와 응답 상한은 §8 계약을 따른다', () => {
  expect(combinations).toHaveLength(125);
  expect(summary('generic')).toBe('소문이 퍼지자 마을에 뜻밖의 변화가 일어난다');
  expect(rumorTextLimits).toEqual({ rumorTitle: 16, rumorText: 70, residentDialogue: 50, eventDescription: 60 });
  expect(clueTextLimit).toBe(50);
});

function firstTurn() {
  let state = startGame(createGame(44, v13, 'baseline'), v13);
  for (const id of v13.recipes.golden_tree.cards) state = selectCard(state, id).state;
  return confirmTurn(selectResident(state, 'merchant').state, v13);
}

function size(value: unknown) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

it('기준 경로 첫날의 정산 결과로 오늘 생성된 나무를 포함한 요청을 만든다', () => {
  const state = firstTurn();
  const request = rumorRequest(state, state.history[0]);
  expect(request).toMatchInlineSnapshot(`
    {
      "activeRecipeIds": [
        "golden_tree",
      ],
      "cards": {
        "entity": "gold",
        "place": "forest",
        "property": "multiply",
      },
      "day": 1,
      "effectSummary": "나무에서 거둔 황금을 팔았다. 주민의 도움으로 수익이 늘었다. 마을의 불안이 커졌다.",
      "recipeId": "golden_tree",
      "requestId": "baseline-d1",
      "residentId": "merchant",
      "risk": 10,
      "runId": "baseline",
      "todayResult": {
        "income": "high",
        "riskChange": "up",
      },
    }
  `);
  expect(request.effectSummary).not.toMatch(forbidden);
  expect(size(request)).toBeLessThanOrEqual(2048);
  expect(validate(request)).toEqual([]);
  const changed = { ...state, risk: 99, selection: { place: null, entity: null, property: null },
    activeRumors: [...state.activeRumors, { ...state.activeRumors[0], id: 'another' }] };
  expect(rumorRequest(changed, state.history[0])).toEqual(request);
});

it('기준 경로 둘째 날 포식자 단서는 장소와 대상만 전달한다', () => {
  const state = settleAndAdvance(firstTurn());
  const [place, entity, property] = v13.recipes.gold_eater.cards;
  expect(state.hand).toEqual(expect.arrayContaining([place, entity, property]));
  const request = clueRequest(state, { place, entity, property, recipeId: 'gold_eater' });
  expect(request).toMatchInlineSnapshot(`
    {
      "day": 2,
      "entity": "monster",
      "place": "forest",
      "requestId": "baseline-d2-clue",
      "runId": "baseline",
    }
  `);
  expect(request).not.toHaveProperty('property');
  expect(request).not.toHaveProperty('recipeId');
  expect(clueRequest(state, null)).toBeNull();
});

it('UTF-8로 직렬화했을 때 정확히 2KB는 허용하고 초과하면 거부한다', () => {
  const state = firstTurn();
  const req = rumorRequest(state, state.history[0]);
  const exact = { ...req, effectSummary: req.effectSummary + 'a'.repeat(2048 - size(req)) };
  expect(size(exact)).toBe(2048);
  expect(validate(exact)).toEqual([]);
  expect(validate({ ...exact, effectSummary: exact.effectSummary + 'a' })).toHaveLength(1);
});

it('외부 JSON의 ID와 범위를 검사하고 오류를 모아서 돌려준다', () => {
  const state = firstTurn();
  const req = rumorRequest(state, state.history[0]);
  expect(validate(null)).not.toEqual([]);
  expect(validate({})).not.toEqual([]);
  for (const patch of [
    { day: 0 }, { day: 8 }, { risk: -1 }, { risk: 101 }, { runId: '' }, { requestId: 'stale' },
    { recipeId: 'other' }, { residentId: 'toString' }, { activeRecipeIds: ['tree_of_time'] },
    { activeRecipeIds: ['generic'] }, { activeRecipeIds: ['__proto__'] }, { activeRecipeIds: null },
    { cards: null }, { effectSummary: ' ' },
  ]) expect(validate({ ...req, ...patch })).not.toEqual([]);
  expect(validate({ ...req, cards: { place: 'gem', entity: 'curse', property: 'forest' } })).toHaveLength(3);
  expect(validate({ ...req, day: 7, requestId: 'baseline-d7', risk: 100, recipeId: 'generic',
    activeRecipeIds: [] })).toEqual([]);
});

it('공통 검증은 수익 등급, 위험 변화, 정수 위험도와 서버 실행 ID 형식을 검사한다', () => {
  const state = firstTurn();
  const req = rumorRequest(state, state.history[0]);
  for (const patch of [
    { todayResult: undefined }, { todayResult: null }, { todayResult: {} },
    { todayResult: { income: 'bad', riskChange: 'up' } },
    { todayResult: { income: 'low', riskChange: 'bad' } },
    { risk: 0.5 }, { runId: 'bad id', requestId: 'bad id-d1' },
  ]) expect(validate({ ...req, ...patch })).not.toEqual([]);
});

it('판매가 없는 첫날 포식자는 실제 위험 변화만 서술한다', () => {
  const state = confirmTurn({ ...createGame(44, v13, 'no-sale'), phase: 'select', residentId: 'priest',
    selection: { place: 'forest', entity: 'monster', property: 'greed' } }, v13);
  const request = rumorRequest(state, state.history[0]);
  expect(request.effectSummary).toBe('마을의 불안이 커졌다.');
  expect(validate(request)).toEqual([]);
});

it('수익과 위험 변화가 없어도 두 요청 경로가 같은 비어 있지 않은 문장을 반환한다', () => {
  const state = confirmTurn({ ...createGame(44, v13, 'well'), phase: 'select', residentId: 'priest',
    selection: { place: 'well', entity: 'water', property: 'heal' } }, v13);
  const result = state.history[0];
  const request = rumorRequest(state, result);
  expect(request.effectSummary).toBe('소문이 퍼진 뒤 마을의 불안은 그대로였다.');
  expect(runWithInvariants(gameRequest)(state.runId, result, state.activeRumors)).toStrictEqual(request);
  expect(validate(request)).toEqual([]);
});

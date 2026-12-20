import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EndingReport } from '../src/app/EndingReport';
import { expect, it } from 'vitest';
import { v13, type GameState, type TurnResult } from '../src/shared';
import { sampleState } from './fixtures/sampleState';
import { settleAndAdvance } from './helpers/baselineRunner';
import { buildEndingSummary, confirmTurn } from './helpers/runWithInvariants';

function play(state: GameState, selection: TurnResult['cards']) {
  return settleAndAdvance(confirmTurn({ ...state, selection, residentId: 'merchant' }, v13));
}

const tree = { place: 'forest', entity: 'gold', property: 'multiply' } as const;
const generic = { place: 'forest', entity: 'water', property: 'heal' } as const;

it('종료 전에는 요약을 만들지 않는다', () => {
  expect(buildEndingSummary(sampleState, [])).toBeNull();
});

it('붕괴일 수익을 지급하고 최고 연쇄와 누적 수익에 포함한다', () => {
  const before = play({ ...sampleState, risk: 80 }, tree);
  const cards = { place: 'forest', entity: 'monster', property: 'greed' } as const;
  const end = play(before, cards);
  expect(end.history.at(-1)).toMatchObject({
    productionIncome: 320, goldBefore: before.gold, totalIncome: 370, goldAfterIncome: before.gold + 370,
  });
  const result = buildEndingSummary(end, ['golden_tree']);
  expect(result).toMatchObject({
    ending: 'collapse', daysPlayed: 2, finalGold: before.gold + 370, totalIncome: 570,
    bestChain: { day: 2, recipeId: 'gold_eater', amount: 320 },
    newlyDiscovered: ['gold_eater'],
  });
  expect(result?.rumors).toEqual([
    { day: 1, recipeId: 'golden_tree', cards: tree, residentId: 'merchant' },
    { day: 2, recipeId: 'gold_eater', cards, residentId: 'merchant' },
  ]);
  expect(result?.villageChanges.at(-1)).toContain('무너지고');
});

it('첫날 붕괴해도 수익을 지급하고 납부는 생략한다', () => {
  expect(buildEndingSummary(play({ ...sampleState, risk: 90 }, tree), [])).toMatchObject({
    ending: 'collapse', totalIncome: 200, finalGold: 300, bestChain: { day: 1, amount: 150 }, daysPlayed: 1,
  });
});

it('일반 소문만으로 파산하면 마지막 날 수익까지 포함하고 조용한 마을 한 문장만 남긴다', () => {
  let state = sampleState;
  for (let day = 0; day < v13.totalDays && !state.ending; day++) state = play(state, generic);
  const result = buildEndingSummary(state, []);
  expect(result).toMatchObject({
    ending: 'bankruptcy', daysPlayed: 4, finalGold: 110, totalIncome: 360,
    bestChain: null, newlyDiscovered: [], villageChanges: ['마을은 조용했다.'],
  });
  expect(result?.rumors.map(r => r.recipeId)).toEqual(Array(4).fill('generic'));
});

it('마지막 날 납부 성공 시 위험도 70% 경계에서 묘사만 달라진다', () => {
  const state = play({ ...sampleState, day: v13.totalDays, gold: 1500, risk: 60 }, tree);
  const result = buildEndingSummary(state, []);
  expect(result?.ending).toBe('success');
  expect(result?.villageChanges).toEqual([
    '숲에는 황금 나무 1그루가 자랐다.', '마을에는 신성한 우물이 없었다.', '마을 사람들은 불안에 떨었다.',
  ]);
  expect(buildEndingSummary({ ...state, risk: 69 }, [])?.villageChanges.at(-1)).toContain('평온');
});

it('7일차에 납부 여력이 있어도 붕괴가 탈출보다 우선한다', () => {
  let state = { ...sampleState, gold: 5000 };
  while (state.day < v13.totalDays && !state.ending) state = play(state, generic);
  expect(state.day).toBe(7);
  const end = play({ ...state, risk: 90 }, tree);
  expect(end).toMatchObject({ ending: 'collapse', day: 7, gold: state.gold + 200 });
  expect(buildEndingSummary(end, [])?.finalGold).toBe(end.history.at(-1)?.goldAfterIncome);
});

it('실제 엔딩 세 종류에서 장부와 편지가 게임 기록을 표시한다', () => {
  let unpaid = sampleState;
  for (let i = 0; i < v13.totalDays && !unpaid.ending; i++) unpaid = play(unpaid, generic);
  const escaped = play({ ...sampleState, day: v13.totalDays, gold: 1500 }, tree);
  const collapsed = play({ ...sampleState, risk: 90 }, tree);
  for (const state of [escaped, unpaid, collapsed]) {
    const summary = buildEndingSummary(state, [])!;
    const html = renderToStaticMarkup(createElement(EndingReport, { state, initial: [], onRestart: () => {} }));
    expect(html).toContain('data-ending="' + summary.ending + '"');
    expect(html).toContain(summary.headline);
    expect(html).toContain(summary.finalGold.toLocaleString('ko-KR') + ' G');
    expect(html).toContain(summary.villageChanges[0]);
    expect(html.match(/처음으로/g)).toHaveLength(1);
  }
});

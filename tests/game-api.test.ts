import { expect, expectTypeOf, it } from 'vitest';
import * as game from '../src/game';
import { cardIds, cards, v13 } from '../src/shared';
import type { GameEvent, GameState, TurnPreview } from '../src/shared';
import { sampleState } from './fixtures/sampleState';

const events = {
  START: { type: 'START' },
  SELECT_CARD: { type: 'SELECT_CARD', id: 'forest' },
  SELECT_RESIDENT: { type: 'SELECT_RESIDENT', id: 'merchant' },
  CONFIRM: { type: 'CONFIRM' },
  RESOLVE_DONE: { type: 'RESOLVE_DONE' },
  OPEN_SHOP: { type: 'OPEN_SHOP' },
  SKIP_SHOP: { type: 'SKIP_SHOP' },
  BUY: { type: 'BUY', id: 'oblivion', targetRumorId: 'sample-rumor' },
  GO_KEEP: { type: 'GO_KEEP' },
  KEEP_CARD: { type: 'KEEP_CARD', id: null },
  GO_PAY: { type: 'GO_PAY' },
  PAY: { type: 'PAY' },
  RESTART: { type: 'RESTART', runId: 'next-run', seed: v13.totalDays },
} satisfies { [E in GameEvent as E['type']]: E };

it.each(Object.values(events))('reduce가 $type 이벤트를 처리하고 입력을 보존한다', event => {
  const before = structuredClone(sampleState);
  const result = game.reduce(sampleState, event, v13);
  if (event.type === 'SELECT_CARD') expect(result.state.selection.place).toBe(event.id);
  else if (event.type === 'SELECT_RESIDENT') expect(result.state.residentId).toBe(event.id);
  else if (event.type === 'RESTART') expect(result.state).toEqual(game.createGame(event.seed, v13, event.runId));
  else expect(result.state).toBe(sampleState);
  expect(sampleState).toEqual(before);
});

it('첫날 샘플은 v13 초기 자원과 황금 나무가 가능한 손패를 갖는다', () => {
  expect(sampleState).toMatchObject({ phase: 'select', day: 1, gold: v13.startGold, risk: v13.startRisk });
  expect(new Set(sampleState.hand).size).toBe(v13.handSize);
  for (const category of Object.keys(cardIds)) {
    expect(sampleState.hand.filter(id => cards[id].category === category)).toHaveLength(v13.cardsPerCategory);
  }
  expect(sampleState.hand).toEqual(expect.arrayContaining([...v13.recipes.golden_tree.cards]));
});

it('공개 API를 앱에서 사용하는 인자와 반환 타입으로 호출할 수 있다', () => {
  const s = sampleState;
  const { seed, runId, hand, discoveredRecipes } = s;
  const initial = game.createGame(seed, v13, runId, discoveredRecipes);
  expect(initial.phase).toBe('title');
  expectTypeOf(game.selectCard(s, 'gold')).toEqualTypeOf<{ state: GameState; reason?: string }>();
  expectTypeOf(game.selectResident(s, 'merchant')).toEqualTypeOf<game.ReduceResult>();
  expectTypeOf(game.previewTurn(s, v13)).toEqualTypeOf<TurnPreview | null>();
  const unchanged: GameState[] = [
    game.startGame(s, v13), game.confirmTurn(s, v13), game.resolveDone(s, v13),
    game.openShop(s, v13), game.skipShop(s, v13), game.buy(s, 'echo', v13),
    game.buy(s, 'oblivion', v13, 'sample-rumor'), game.goKeep(s, v13),
    game.keepCard(s, null, v13), game.goPay(s, v13), game.pay(s, v13),
    game.attachTurnText(s, runId + '-stale', s.day, {
      rumorTitle: '', rumorText: '', residentDialogue: '', eventDescription: '', source: 'fallback',
    }),
  ];
  for (const state of unchanged) expect(state).toBe(s);
  expectTypeOf(game.getHandView(s)).toEqualTypeOf<game.HandCardView[]>();
  expectTypeOf(game.getResidentViews(s, v13)).toEqualTypeOf<game.ResidentView[]>();
  expectTypeOf(game.getShopView(s, v13)).toEqualTypeOf<game.ShopItemView[]>();
  expectTypeOf(game.getKeepView(s, v13)).toEqualTypeOf<game.KeepView>();
  expectTypeOf(game.getClue(hand, discoveredRecipes)).toEqualTypeOf<game.Clue | null>();
  expect(game.getClue(hand, discoveredRecipes)).toBeNull();
  expectTypeOf(game.canBuy(s, 'echo', v13)).toEqualTypeOf<boolean>();
  expectTypeOf(game.getFee(s, v13)).toEqualTypeOf<number>();
});

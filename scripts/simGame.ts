import { assertInvariants } from '../src/game/invariants';
import { createGame, createRng, getKeepView, reduce, selectResident } from '../src/game';
import { cardIds, cards, residents, type BalanceConfig, type CardId, type GameEvent, type GameState, type ResidentId } from '../src/shared';

export const simulationRuns = 2000;
export const residentIds = Object.keys(residents) as ResidentId[];
const categories = Object.keys(cardIds) as (keyof typeof cardIds)[];

export type Selection = NonNullable<GameState['history'][number]>['cards'];
type Choose = (options: readonly number[]) => number;
export type Purchase = Extract<GameEvent, { type: 'BUY' }>;
export type SimulationPolicy = {
  choose?: (state: GameState, config: BalanceConfig, random: Choose) => { selection: Selection; resident: ResidentId };
  shop?: (state: GameState, config: BalanceConfig, random: Choose) => Purchase | null;
  keep?: (state: GameState, config: BalanceConfig, options: readonly CardId[], random: Choose) => CardId | null;
};
export type SimulationTurn = {
  selected: GameState; settled: GameState; afterShop: GameState; afterPayment: GameState; purchases: Purchase[];
};

export function playSimulation(seed: number, config: BalanceConfig, policy: SimulationPolicy = {},
  onTurn?: (turn: SimulationTurn) => void): GameState {
  let state = createGame(seed, config, 'sim-' + seed);
  function dispatch(event: GameEvent): GameState {
    const next = reduce(state, event, config).state;
    assertInvariants(next, config);
    if (next === state) throw new Error('Invalid simulation transition: ' + [seed,state.day,state.phase,event.type].join(' '));
    state = next;
    return next;
  }

  dispatch({ type: 'START' });
  for (let turn = 0; turn < config.totalDays; turn++) {
    const draw = createRng(~seed, state.day, 'hand');
    let index = 0;
    function pick<T>(options: readonly T[]): T {
      if (!options.length) throw new Error('No legal simulation action for seed ' + seed);
      return options[Math.floor(draw(index++) * options.length)];
    }
    if (policy.choose) {
      const { selection, resident } = policy.choose(state, config, pick);
      for (const category of categories) dispatch({ type: 'SELECT_CARD', id: selection[category] });
      dispatch({ type: 'SELECT_RESIDENT', id: resident });
    } else {
      for (const category of categories) {
        const options = state.hand.filter(id => cards[id].category === category);
        dispatch({ type: 'SELECT_CARD', id: pick(options) });
      }
      const eligible = residentIds.filter(id => selectResident(state, id).state.residentId === id);
      dispatch({ type: 'SELECT_RESIDENT', id: pick(eligible) });
    }
    const selected = state;
    dispatch({ type: 'CONFIRM' });
    const settled = dispatch({ type: 'RESOLVE_DONE' });
    const purchases: Purchase[] = [];
    if (policy.shop && (state.day < config.totalDays || !config.skipDay7Shop)) {
      dispatch({ type: 'OPEN_SHOP' });
      if (state.phase === 'shop') {
        for (;;) {
          const purchase = policy.shop(state, config, pick);
          if (!purchase) break;
          dispatch(purchase);
          purchases.push(purchase);
        }
        dispatch({ type: 'GO_KEEP' });
      }
    } else {
      dispatch({ type: 'SKIP_SHOP' });
    }
    const afterShop = state;
    if (state.phase === 'keep') {
      const options = getKeepView(state, config).cards;
      const card = policy.keep ? policy.keep(state, config, options, pick) : options.length ? pick(options) : null;
      if (card) dispatch({ type: 'KEEP_CARD', id: card });
      dispatch({ type: 'GO_PAY' });
    }
    if (!state.ending) dispatch({ type: 'PAY' });
    onTurn?.({ selected, settled, afterShop, afterPayment: state, purchases });
    if (state.ending) return state;
  }
  throw new Error('Simulation did not end: ' + seed);
}

// npm run sim -- v13 [다른 프리셋 ...] 또는 npm run sim -- all
import { assertInvariants } from '../src/game/invariants';
import { argv } from 'node:process';
import { createGame, createRng, getKeepView, reduce, selectResident } from '../src/game';
import {
  cardIds, cards, residents, v12, v13, type BalanceConfig, type EndingId,
  type GameEvent, type GameState, type ResidentId,
} from '../src/shared';
import * as candidates from '../src/shared/presets/candidates';

const presets = { v13, v12, ...candidates } satisfies Record<string, BalanceConfig>;
const runs = 2000;
const residentIds = Object.keys(residents) as ResidentId[];
const categories = Object.keys(cardIds) as (keyof typeof cardIds)[];

function play(seed: number, config: BalanceConfig): EndingId {
  let state = createGame(seed, config, `sim-${seed}`);
  function dispatch(event: GameEvent): GameState {
    const next = reduce(state, event, config).state;
    assertInvariants(next, config);
    if (next === state) throw new Error(`진행 불가: seed=${seed} day=${state.day} ${state.phase} ${event.type}`);
    state = next;
    return next;
  }

  dispatch({ type: 'START' });
  for (let turn = 0; turn < config.totalDays; turn++) {
    // 실험 seed는 0 이상이다. 선택용 seed는 음수로 분리해 손패 추첨값을 재사용하지 않는다.
    const draw = createRng(~seed, state.day, 'hand');
    let index = 0;
    function pick<T>(options: readonly T[]): T {
      if (!options.length) throw new Error(`선택지 없음: seed=${seed} day=${state.day}`);
      return options[Math.floor(draw(index++) * options.length)];
    }
    for (const category of categories) {
      const options = state.hand.filter(id => cards[id].category === category);
      dispatch({ type: 'SELECT_CARD', id: pick(options) });
    }
    const eligible = residentIds.filter(id => selectResident(state, id).state.residentId === id);
    dispatch({ type: 'SELECT_RESIDENT', id: pick(eligible) });
    dispatch({ type: 'CONFIRM' });
    dispatch({ type: 'RESOLVE_DONE' });
    const skipped = dispatch({ type: 'SKIP_SHOP' });
    if (skipped.ending) return skipped.ending;
    if (skipped.phase === 'keep') {
      const options = getKeepView(skipped, config).cards;
      if (options.length) dispatch({ type: 'KEEP_CARD', id: pick(options) });
      dispatch({ type: 'GO_PAY' });
    }
    const paid = dispatch({ type: 'PAY' });
    if (paid.ending) return paid.ending;
  }
  throw new Error(`종료되지 않은 게임: seed=${seed}`);
}

function simulate(name: string, config: BalanceConfig) {
  const counts: Record<EndingId, number> = { success: 0, bankruptcy: 0, collapse: 0 };
  for (let seed = 0; seed < runs; seed++) counts[play(seed, config)]++;
  const summary = (count: number) => `${count}판 (${(count / runs * 100).toFixed(2)}%)`;
  console.log(`${name} | 클리어 ${summary(counts.success)} | 파산 ${summary(counts.bankruptcy)} | 붕괴 ${summary(counts.collapse)}`);
}

const requested = argv.slice(2);
const names = requested.includes('all') ? Object.keys(presets) : requested.length ? requested : ['v13'];
for (const name of names) {
  if (!Object.hasOwn(presets, name)) throw new Error(`알 수 없는 프리셋 ${name}. 선택: ${Object.keys(presets).join(', ')}`);
}
console.log(`무작위 플레이어 · 상점 미사용 · 각 ${runs}판 · seed 0~${runs - 1}`);
for (const name of names) simulate(name, presets[name as keyof typeof presets]);

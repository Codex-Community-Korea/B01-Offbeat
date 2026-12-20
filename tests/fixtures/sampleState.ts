import { createGame } from '../../src/game';
import { v13, type GameState } from '../../src/shared';
import { startDay } from '../../src/shared/fees';

// 손패는 추첨 결과에 의존하지 않는다. 샘플 seed는 첫날 번호로 고정한다.
export const sampleState: GameState = {
  ...createGame(startDay, v13, 'sample-day-one'),
  phase: 'select',
  hand: ['forest', 'mine', 'gold', 'gem', 'multiply', 'duplicate'],
};

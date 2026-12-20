// S4 전용 임시 진행 헬퍼. S6에서 settleAndAdvance를 실제 pay 경로로 교체한다.
import { cardIds, type GameState, type ResidentId, type TurnResult } from '../../src/shared';

export function makeSelectState(
  day: number, gold: number, risk: number, activeRumors: GameState['activeRumors'],
  other: GameState, selection: TurnResult['cards'], residentId: ResidentId,
): GameState {
  const hand = (['place', 'entity', 'property'] as const).flatMap(category => {
    const chosen = selection[category];
    const extra = cardIds[category].find(id => id !== chosen && id !== other.bannedPlaceToday);
    if (!extra) throw new Error('추가 카드가 없습니다.');
    return [chosen, extra];
  });
  return { ...other, day, gold, risk, activeRumors, hand, selection, residentId, phase: 'select' };
}

export function settleAndAdvance(state: GameState): GameState {
  const result = state.history.at(-1);
  if (!result) throw new Error('먼저 정산해야 합니다.');
  return {
    ...state, gold: state.gold - result.fee, day: state.day + 1,
    selection: { place: null, entity: null, property: null }, residentId: null, phase: 'select',
  };
}

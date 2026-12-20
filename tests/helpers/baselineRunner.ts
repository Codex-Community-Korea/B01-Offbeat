import { goPay, pay, resolveDone, skipShop } from './runWithInvariants';
import { v13 } from '../../src/shared/presets/v13';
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

// 단위 테스트에서도 임시 차감 대신 실제 게임의 상점 생략·납부 경로를 거친다.
export function settleAndAdvance(state: GameState): GameState {
  const skipped = skipShop(resolveDone(state), v13);
  const payment = skipped.phase === 'keep' ? goPay(skipped, v13) : skipped;
  return pay(payment, v13);
}

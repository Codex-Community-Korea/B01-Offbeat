import { wrongPhase } from './devWarn';
import { cards, type CardId, type GameState, type ResidentId } from '../shared';
import type { ReduceResult } from './reduce';

const priestGoldReason = '사제에게는 황금 소문을 전할 수 없습니다';

export function selectCard(state: GameState, id: CardId): ReduceResult {
  if (state.phase !== 'select') return { state: wrongPhase(state, 'SELECT_CARD') };
  if (id === state.bannedPlaceToday) return { state, reason: '오늘은 선택할 수 없는 장소입니다' };
  if (!state.hand.includes(id)) return { state, reason: '현재 손패에 없는 카드입니다' };

  const category = cards[id].category;
  const selection = {
    ...state.selection,
    [category]: state.selection[category] === id ? null : id,
  };
  if (selection.entity === 'gold' && state.residentId === 'priest') {
    return {
      state: { ...state, selection, residentId: null },
      reason: priestGoldReason,
    };
  }
  return { state: { ...state, selection } };
}

export function selectResident(state: GameState, id: ResidentId): ReduceResult {
  if (state.phase !== 'select') return { state: wrongPhase(state, 'SELECT_RESIDENT') };
  if (state.residentId === id) return { state: { ...state, residentId: null } };
  if (id === 'priest') {
    if (state.lastResidentId === 'priest') return { state, reason: '사제는 어제 기도했습니다' };
    if (state.selection.entity === 'gold') return { state, reason: priestGoldReason };
  }
  return { state: { ...state, residentId: id } };
}

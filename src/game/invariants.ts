import {
  cardIds, cards, specialRecipeIds, type BalanceConfig, type GameState,
} from '../shared';
import { initialEchoBought, minGold, startDay } from '../shared/fees';
import { dayStep, emptyRumorCounts, initialFedStreak, initialQuantity, lastTurnIndex } from '../shared/recipes';
import { slots } from './rumors';

const inRange = (value: number, min: number, max = Infinity) =>
  Number.isInteger(value) && value >= min && value <= max;

export function checkInvariants(state: GameState, config: BalanceConfig): string[] {
  const errors: string[] = [];
  const { phase, hand, history, storedCard, activeRumors } = state;
  if (!inRange(state.gold, minGold)) errors.push('gold: 음수가 아닌 정수여야 합니다');
  if (!inRange(state.risk, config.minRisk, config.collapseRisk)) errors.push('risk: 위험도 범위 또는 정수 조건 위반');
  if (!inRange(state.day, startDay, config.totalDays)) errors.push('day: 날짜 범위 또는 정수 조건 위반');

  if (phase === 'title' && hand.length) errors.push('hand: 시작 전에는 비어 있어야 합니다');
  if (phase !== 'title' && phase !== 'ending' && phase !== 'tutorial') {
    if (hand.length !== config.handSize) errors.push('hand: 손패 장수 불일치');
    if (new Set(hand).size !== hand.length) errors.push('hand: 중복 카드');
    for (const category of Object.keys(cardIds)) {
      if (hand.filter(id => cards[id]?.category === category).length !== config.cardsPerCategory) {
        errors.push(`hand: ${category} 장수 불일치`);
      }
    }
  }
  const selected = Object.values(state.selection);
  for (const id of selected) {
    if (id !== null && !hand.includes(id)) errors.push(`selection: 손패에 없는 카드 ${id}`);
  }
  if (storedCard !== null) {
    if (!hand.includes(storedCard)) errors.push('storedCard: 손패에 없는 카드');
    if ((phase === 'keep' || phase === 'payment') && selected.includes(storedCard)) {
      errors.push('storedCard: 사용한 카드는 보관할 수 없습니다');
    }
  }

  const counts = { ...emptyRumorCounts };
  const occupied = new Set<string>();
  const ids = new Set<string>();
  let packSeen = false;
  for (const { id, recipeId, slotId, quantity, fedStreak } of activeRumors) {
    if (ids.has(id)) errors.push(`activeRumors: 중복 id ${id}`);
    ids.add(id);
    if (occupied.has(slotId)) errors.push(`slotId: 중복 슬롯 ${slotId}`);
    occupied.add(slotId);
    if (!Object.hasOwn(slots, recipeId)) {
      errors.push(`recipeId: 지속 소문이 아닙니다 ${recipeId}`);
      continue;
    }
    if (!slots[recipeId].some(slot => slot === slotId)) errors.push(`slotId: ${recipeId}에 잘못된 슬롯 ${slotId}`);
    if (!inRange(fedStreak, initialFedStreak, config.monsterGrowthDays - dayStep)) errors.push(`fedStreak: 범위 위반 ${id}`);
    const limit = config.recipes[recipeId].maxQuantity;
    if (recipeId === 'gold_eater') {
      if (packSeen) errors.push('gold_eater: 포식자 무리가 여러 건입니다');
      packSeen = true;
    }
    if (!inRange(quantity, initialQuantity, recipeId === 'gold_eater' ? limit : initialQuantity)) {
      errors.push(`quantity: 수량 위반 ${id}`);
    }
    counts[recipeId] += quantity;
    if (counts[recipeId] > limit) errors.push(`activeRumors: ${recipeId} 수량 합계 초과`);
  }

  const discovered = state.discoveredRecipes.map(entry => entry.id);
  if (new Set(discovered).size !== discovered.length) errors.push('discoveredRecipes: 중복 발견');
  if (discovered.some(id => !specialRecipeIds.some(special => special === id))) {
    errors.push('discoveredRecipes: 특수 소문만 기록할 수 있습니다');
  }
  if ((phase === 'ending') !== (state.ending !== null)) errors.push('ending: 종료 단계와 결말 불일치');
  if (new Set(state.shopPurchases).size !== state.shopPurchases.length) errors.push('shopPurchases: 당일 중복 구매');
  if (!inRange(state.echoBought, initialEchoBought, config.upgrades.echo.maxPerRun)) errors.push('echoBought: 구매 횟수 위반');
  if (state.lastResidentId !== (history.at(lastTurnIndex)?.residentId ?? null)) errors.push('lastResidentId: 마지막 주민 불일치');
  if (state.bannedPlaceToday !== null && state.bannedPlaceToday !== 'market') errors.push('bannedPlaceToday: 시장만 금지 가능');
  if (phase !== 'title' && phase !== 'tutorial') {
    const expected = phase === 'select' ? state.day - dayStep : state.day;
    if (history.length !== expected) errors.push(`history: ${phase} 단계에서 ${expected}건이어야 합니다`);
  }
  return errors;
}

export function assertInvariants(state: GameState, config: BalanceConfig): void {
  const errors = checkInvariants(state, config);
  if (errors.length) throw new Error(`day=${state.day} phase=${state.phase}\n${errors.join('\n')}`);
}

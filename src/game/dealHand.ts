import {
  cardIds, cards, specialRecipeIds,
  type BalanceConfig, type CardId, type GameState, type SpecialRecipeId,
} from '../shared';
import { startDay } from '../shared/fees';
import { emptyRumorCounts } from '../shared/recipes';
import { countRumors } from './rumors';
import { createRng } from './rng';

// 카드 목록의 순서를 유지하므로 같은 조합의 순열은 생기지 않는다.
function combinations(ids: readonly CardId[], size: number, held: CardId | null): CardId[][] {
  let partial: CardId[][] = [[]];
  for (const id of ids) {
    const extended = partial.filter(group => group.length < size).map(group => [...group, id]);
    partial = held === id ? extended : partial.concat(extended);
  }
  return partial.filter(group => group.length === size);
}

export function enumerateHands(state: GameState, config: BalanceConfig): CardId[][] {
  const { storedCard, bannedPlaceToday } = state;
  function choices(category: keyof typeof cardIds) {
    const held = storedCard && cards[storedCard].category === category ? storedCard : null;
    return combinations(cardIds[category], config.cardsPerCategory, held);
  }
  const places = choices('place');
  const entities = choices('entity');
  const properties = choices('property');
  const hands: CardId[][] = [];
  for (const place of places) {
    if (bannedPlaceToday && place.includes(bannedPlaceToday)) continue;
    for (const entity of entities) {
      for (const property of properties) hands.push([...place, ...entity, ...property]);
    }
  }
  return hands;
}

function recipePriority(state: GameState, config: BalanceConfig) {
  const counts = countRumors(state.activeRumors);
  const { golden_tree: trees, gold_eater: monsters, sacred_well: wells } = counts;
  const useful: Record<SpecialRecipeId, boolean> = {
    golden_tree: true,
    gold_eater: monsters < trees,
    infinite_crystal: monsters > emptyRumorCounts.gold_eater,
    sacred_well: wells === emptyRumorCounts.sacred_well && state.risk >= config.wellRiskThreshold,
    cursed_market: state.bannedPlaceToday !== 'market',
    tree_of_time: trees > emptyRumorCounts.golden_tree,
  };
  // 모든 손패에 공통인 수량 한도와 장소 제한은 한 번만 판정한다.
  const possible = specialRecipeIds.filter(id => {
    const [place] = config.recipes[id].cards;
    if (place === state.bannedPlaceToday) return false;
    return id === 'cursed_market' || id === 'tree_of_time' || counts[id] < config.recipes[id].maxQuantity;
  });
  return { possible, useful };
}

export function filterHands(hands: CardId[][], state: GameState, config: BalanceConfig): CardId[][] {
  const { possible, useful } = recipePriority(state, config);
  const preferred: CardId[][] = [];
  const special: CardId[][] = [];
  for (const hand of hands) {
    let hasSpecial = false;
    for (const id of possible) {
      if (!config.recipes[id].cards.every(card => hand.includes(card))) continue;
      hasSpecial = true;
      if (state.day === startDay ? id === 'golden_tree' : useful[id]) {
        preferred.push(hand);
        break;
      }
    }
    if (hasSpecial) special.push(hand);
  }
  if (state.day === startDay || preferred.length) return preferred;
  return special.length ? special : hands;
}

export function dealHand(state: GameState, config: BalanceConfig): CardId[] {
  const pool = filterHands(enumerateHands(state, config), state, config);
  if (!pool.length) throw new RangeError('보관·금지 카드와 첫날 조건을 만족하는 손패가 없습니다.');
  const draw = createRng(state.seed, state.day, 'hand');
  return pool[Math.floor(draw() * pool.length)];
}

import type { EntityId, PropertyId, RecipeId, SpecialRecipeId } from './ids';
import type { TurnResult } from './types';
import { cards as catalog } from './cards.ts';

const special = {
  golden_tree: '나무에 황금이 매일 열리지만 마을의 불안도 자라난다',
  gold_eater: '괴물이 황금을 먹고 보석을 뱉지만 먹이가 없어도 매일 마을을 위협한다',
  infinite_crystal: '보석의 값이 크게 뛰지만 마을의 불안이 매일 커진다',
  sacred_well: '신성한 우물에서 솟는 물이 날마다 마을의 불안을 씻어 낸다',
  cursed_market: '저주받은 거래로 큰돈을 벌지만 불안이 퍼지고 이튿날 시장이 문을 닫는다',
  tree_of_time: '시간이 빨라져 오늘의 생산 수익이 늘지만 마을의 불안도 커진다',
} satisfies Record<SpecialRecipeId, string>;

const subjects = {
  gold: '황금이', monster: '괴물이', gem: '보석이', water: '물이', ancient_tree: '고목이',
} satisfies Record<EntityId, string>;

const effects = {
  multiply: '빠르게 늘어나 수익과 불안이 함께 커진다',
  greed: '사람들의 탐욕을 부추겨 큰 수익과 불안을 가져온다',
  duplicate: '그대로 복제되어 수익이 늘고 마을이 술렁인다',
  heal: '상처를 치유해 수익은 줄어도 마을의 불안이 가라앉는다',
  curse: '저주에 물들어 막대한 수익과 깊은 불안을 가져온다',
} satisfies Record<PropertyId, string>;

export function buildEffectSummary(recipeId: RecipeId, cards?: TurnResult['cards']): string {
  if (recipeId !== 'generic') return special[recipeId];
  if (!cards || catalog[cards.entity].category !== 'entity' || catalog[cards.property].category !== 'property') {
    return '소문이 퍼지자 마을에 뜻밖의 변화가 일어난다';
  }
  return `${subjects[cards.entity as EntityId]} ${effects[cards.property as PropertyId]}`;
}

// 요청에는 가능한 효과가 아니라 정산에서 확인된 결과만 전달한다.
export function describeTurnEffects(turn: TurnResult): string {
  const effects: string[] = [];
  if (turn.goldAfterIncome > turn.goldBefore) {
    if (turn.producedGems) effects.push('괴물이 황금을 먹고 만든 보석을 팔았다.');
    if (turn.producedGoldResource > turn.consumedGoldResource) effects.push('나무에서 거둔 황금을 팔았다.');
    if (turn.instantIncome) effects.push('오늘 퍼뜨린 소문에서 바로 수익이 생겼다.');
    if (turn.residentBonus) effects.push('주민의 도움으로 수익이 늘었다.');
  }
  if (turn.riskAfter > turn.riskBefore) effects.push('마을의 불안이 커졌다.');
  if (turn.riskAfter < turn.riskBefore) effects.push('마을의 불안이 가라앉았다.');
  return effects.join(' ') || '소문이 퍼진 뒤 마을의 불안은 그대로였다.';
}

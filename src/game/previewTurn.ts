import type { BalanceConfig, GameState, PropertyId, TurnPreview, TurnResult } from '../shared';
import { computeTurn } from './turn';

function newRumorEffect(result: TurnResult, config: BalanceConfig): TurnPreview['newRumorEffect'] {
  const { recipeId, instantIncome } = result;
  if (recipeId === 'generic') {
    return {
      duration: 'instant', incomeText: `즉시 ${instantIncome}G`,
      riskDelta: config.propertyEffects[result.cards.property as PropertyId].risk,
    };
  }
  const recipe = config.recipes[recipeId];
  const { golden_tree, gold_eater, tree_of_time } = config.recipes;
  const texts = {
    golden_tree: `매일 황금 ${golden_tree.goldPerTree}개 생산`,
    gold_eater: `황금 ${gold_eater.goldPerMonster}개를 보석 ${gold_eater.goldPerMonster * gold_eater.gemsPerGold}개로 변환`,
    infinite_crystal: `보석 판매가 ×${config.crystalMultiplierBase}`,
    sacred_well: '수익 없음',
    tree_of_time: `오늘 지속 생산 수익 ×${tree_of_time.multiplier}`,
    cursed_market: `즉시 ${instantIncome}G`,
  };
  return { duration: recipe.duration, incomeText: texts[recipeId], riskDelta: recipe.risk };
}

function warningsFor(
  activeRumors: GameState['activeRumors'], first: TurnResult, second: TurnResult | undefined,
  config: BalanceConfig,
): string[] {
  const warnings: string[] = [];
  if (first.genericReason === 'limit') warnings.push('최대 수량 초과: 일반 소문으로 처리됩니다');
  if (first.recipeId === 'tree_of_time' && !first.producedGoldResource) {
    warnings.push(`지속 생산이 없어 위험만 +${config.recipes.tree_of_time.risk} 됩니다(시간의 나무)`);
  }
  if (!first.producedGoldResource && activeRumors.some(r => r.recipeId === 'gold_eater')) {
    warnings.push('황금이 없어 포식자가 보석을 만들지 못하고 위험만 증가합니다');
  }
  if (!first.producedGems && activeRumors.some(r => r.recipeId === 'infinite_crystal')) {
    warnings.push('보석이 없어 무한 수정의 판매 효과 없이 위험만 증가합니다');
  }

  // 같은 결과에서는 붕괴가 납부보다 먼저다. 아이의 두 결과는 따로 판정한다.
  const outcomes = second ? [first, second] : [first];
  const collapses = (r: TurnResult) => r.riskAfter >= config.collapseRisk;
  if (outcomes.some(r => !collapses(r) && r.goldAfterIncome < r.fee)) {
    warnings.push(second ? '운이 나쁘면 파산합니다' : '이대로 확정하면 납부액이 부족해 파산합니다');
  }
  if (outcomes.some(collapses)) {
    warnings.push(second ? '운이 나쁘면 마을이 붕괴합니다'
      : `위험도 ${config.collapseRisk}%에 도달해 마을이 붕괴합니다`);
  }
  return warnings;
}

function dayTotal(result: TurnResult) {
  return { income: result.totalIncome, riskAfter: result.riskAfter };
}

export function previewTurn(state: GameState, config: BalanceConfig): TurnPreview | null {
  const child = state.residentId === 'child';
  const turn = computeTurn(state, config, child ? 'gold' : null);
  if (!turn) return null;

  const { result, changes } = turn;
  const failure = child ? computeTurn(state, config, 'risk')?.result : undefined;
  return {
    recipeId: result.recipeId,
    genericReason: result.genericReason,
    newRumorEffect: newRumorEffect(result, config),
    dayTotal: failure
      ? { a: dayTotal(result), b: dayTotal(failure), chance: config.residents.child.chance }
      : dayTotal(result),
    warnings: warningsFor(changes.activeRumors, result, failure, config),
  };
}

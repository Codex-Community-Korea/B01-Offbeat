import type { BalanceConfig } from '../types';
import { freezePreset, v13 } from './v13';

// 밸런스 검증 V1.2의 조정 실험을 v13 기준으로 다시 비교한다.
function derive(overrides: Partial<BalanceConfig>): BalanceConfig {
  return freezePreset({ ...v13, ...overrides });
}

const { sacred_well, gold_eater, infinite_crystal } = v13.recipes;
export const fees_1600 = derive({ fees: [50, 100, 200, 350, 600, 1000, 1600] });
export const fees_relaxed = derive({ fees: [50, 100, 150, 250, 450, 800, 1200] });
export const well_30 = derive({
  recipes: { ...v13.recipes, sacred_well: { ...sacred_well, risk: -30 } },
});
export const well_25 = derive({
  recipes: { ...v13.recipes, sacred_well: { ...sacred_well, risk: -25 } },
});
export const well_threshold_50 = derive({ wellRiskThreshold: 50 });
export const eater6_crystal4 = derive({
  recipes: {
    ...v13.recipes,
    gold_eater: { ...gold_eater, risk: 6 },
    infinite_crystal: { ...infinite_crystal, risk: 4 },
  },
});
export const eater10_crystal8 = derive({
  recipes: {
    ...v13.recipes,
    gold_eater: { ...gold_eater, risk: 10 },
    infinite_crystal: { ...infinite_crystal, risk: 8 },
  },
});
export const echo_300 = derive({
  upgrades: { ...v13.upgrades, echo: { ...v13.upgrades.echo, price: 300 } },
});
export const duplicate_8 = derive({
  propertyEffects: {
    ...v13.propertyEffects, duplicate: { ...v13.propertyEffects.duplicate, risk: 8 },
  },
});
export const fees_relaxed_well_30 = derive({ fees: fees_relaxed.fees, recipes: well_30.recipes });
export const fees_1400_well_30 = derive({
  fees: [50, 100, 150, 300, 500, 900, 1400], recipes: well_30.recipes,
});
export const fees_relaxed_well_30_eater10_crystal8 = derive({
  fees: fees_relaxed.fees,
  recipes: { ...eater10_crystal8.recipes, sacred_well: well_30.recipes.sacred_well },
});

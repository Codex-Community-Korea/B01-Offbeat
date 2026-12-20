import { fees, gemSalePrice, goldSalePrice, startGold, startRisk } from '../fees';
import { entityBase, propertyEffects, recipes } from '../recipes';
import { residentRules } from '../residents';
import type { BalanceConfig } from '../types';
import { upgradeRules } from '../upgrades';

// 프리셋은 중첩된 설정도 공유하므로 실행 중 변경을 막는다.
export function freezePreset(config: BalanceConfig): BalanceConfig {
  function freeze(value: object) {
    for (const child of Object.values(value)) {
      if (child && typeof child === 'object' && !Object.isFrozen(child)) freeze(child);
    }
    Object.freeze(value);
  }
  freeze(config);
  return config;
}

export const v13 = freezePreset({
  totalDays: 7,
  handSize: 6,
  cardsPerCategory: 2,
  maxStoredCards: 1,
  startGold,
  startRisk,
  fees,
  goldSalePrice,
  gemSalePrice,
  crystalMultiplierBase: 2,
  skipDay7Shop: true,
  wellRiskThreshold: 30,
  minRisk: 0,
  collapseRisk: 100,
  monsterGrowthDays: 3,
  oblivionRisk: -10,
  echoMultiplier: 2,
  maxProductionMultiplier: 2,
  recipes,
  entityBase,
  propertyEffects,
  residents: residentRules,
  upgrades: upgradeRules,
});

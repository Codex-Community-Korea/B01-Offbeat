import type { UpgradeId } from './ids';
import type { BalanceConfig } from './types';

export type UpgradeRules = {
  golden_tongue: { price: number; maxPerRun: number };
  echo: { price: number; maxPerDay: number; maxPerRun?: number };
  oblivion: { price: number; maxPerDay: number };
};

export const upgradeRules: UpgradeRules = {
  golden_tongue: { price: 120, maxPerRun: 1 },
  echo: { price: 200, maxPerRun: 2, maxPerDay: 1 },
  oblivion: { price: 150, maxPerDay: 1 },
};

export const upgrades = {
  golden_tongue: {
    name: '황금 혀',
    description({ residents: { merchant } }) {
      return `상인 보너스를 ${merchant.upgradedRate.toLocaleString('ko-KR', { style: 'percent' })}로 강화합니다. 최소 ${merchant.minBonus}G는 유지됩니다.`;
    },
  },
  echo: {
    name: '메아리',
    description({ upgrades: { echo }, echoMultiplier }) {
      const limit = echo.maxPerRun === undefined ? '' : `, 게임당 ${echo.maxPerRun}회`;
      return `다음 날 지속 생산 수익 ×${echoMultiplier}. 하루 ${echo.maxPerDay}회${limit}`;
    },
  },
  oblivion: {
    name: '망각',
    description({ oblivionRisk }) {
      return `선택한 지속 소문 전체를 제거합니다. 괴물은 무리와 증식 기록이 함께 사라집니다. 위험 ${oblivionRisk}%p`;
    },
  },
} satisfies Record<UpgradeId, { name: string; description: (config: BalanceConfig) => string }>;

export const purchaseStep = 1;

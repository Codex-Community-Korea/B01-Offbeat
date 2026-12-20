import type { ResidentId } from './ids';
import type { BalanceConfig } from './types';

export const residentRules = {
  merchant: { bonusRate: 0.1, upgradedRate: 0.2, minBonus: 50, risk: 5 },
  priest: { risk: -5 },
  child: { chance: 0.5 as const, bonusRate: 0.3, risk: 10 },
};

const percent = new Intl.NumberFormat('ko-KR', { style: 'percent', maximumFractionDigits: 4 });
const signed = new Intl.NumberFormat('ko-KR', { signDisplay: 'exceptZero' });

export const residents = {
  merchant: {
    name: '상인',
    effectText({ residents: { merchant } }) {
      return `기본 수익의 ${percent.format(merchant.bonusRate)} 추가(황금 혀 보유 시 ${percent.format(merchant.upgradedRate)}, 최소 ${merchant.minBonus}G), 위험 ${signed.format(merchant.risk)}%p`;
    },
  },
  priest: {
    name: '사제',
    effectText({ residents: { priest } }) {
      return `위험 ${signed.format(priest.risk)}%p. 황금 대상이나 이틀 연속 선택 불가`;
    },
  },
  child: {
    name: '아이',
    effectText({ residents: { child } }) {
      return `${percent.format(child.chance)} 확률로 기본 수익의 ${percent.format(child.bonusRate)} 추가, 실패 시 위험 ${signed.format(child.risk)}%p`;
    },
  },
} satisfies Record<ResidentId, { name: string; effectText: (config: BalanceConfig) => string }>;

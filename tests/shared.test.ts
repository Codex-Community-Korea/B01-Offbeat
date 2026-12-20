import { expect, it } from 'vitest';
import {
  cardIds, cards, defaultConfig, lookupRecipe as identify, residents, upgrades, v12, v13,
} from '../src/shared';
import type { BalanceConfig } from '../src/shared';
import { runWithInvariants } from './helpers/runWithInvariants';

const lookupRecipe = runWithInvariants(identify);

it('15장으로 가능한 125가지 조합에서 정확히 6가지만 특수 소문이다', () => {
  expect(Object.keys(cards)).toHaveLength(15);
  const special: Record<string, string> = {};
  let generic = 0;
  for (const place of cardIds.place) {
    for (const entity of cardIds.entity) {
      for (const property of cardIds.property) {
        const id = lookupRecipe(place, entity, property);
        if (id === 'generic') generic++;
        else special[[place, entity, property].join('/')] = id;
      }
    }
  }
  expect(special).toEqual({
    'forest/gold/multiply': 'golden_tree',
    'forest/monster/greed': 'gold_eater',
    'mine/gem/duplicate': 'infinite_crystal',
    'well/water/heal': 'sacred_well',
    'market/gold/curse': 'cursed_market',
    'tower/ancient_tree/curse': 'tree_of_time',
  });
  expect(generic).toBe(119);
});

it('기본 설정은 v13이며 두 프리셋 모두 중첩된 설정까지 고정된다', () => {
  expect(defaultConfig).toBe(v13);
  for (const config of [v12, v13]) {
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.fees)).toBe(true);
    expect(Object.isFrozen(config.upgrades.echo)).toBe(true);
    expect(Object.isFrozen(config.recipes.golden_tree.cards)).toBe(true);
  }
});

it.each([
  { version: 'v13', config: v13, total: 3950, balance: 4899 },
  { version: 'v12', config: v12, total: 4750, balance: 4099 },
])('$version 납부액 합계와 §6-5 수익표 기준 최종 잔액', ({ config, total, balance }) => {
  const fees = config.fees.reduce((sum, fee) => sum + fee);
  expect(config.fees).toHaveLength(config.totalDays);
  expect(fees).toBe(total);
  // §6-5의 주민 보너스 포함 일별 수익으로 납부만 검산한다.
  const income = [200, 320, 704, 869, 1280, 2816, 2560];
  expect(income.reduce((gold, amount) => gold + amount, config.startGold) - fees).toBe(balance);
});

it('메아리의 게임당 한도는 v13에만 적용하며 문구에도 반영한다', () => {
  expect(v13.upgrades.echo).toEqual({ price: 200, maxPerDay: 1, maxPerRun: 2 });
  expect(v12.upgrades.echo).toEqual({ price: 200, maxPerDay: 1 });
  expect(upgrades.echo.description(v13)).toContain('게임당 2회');
  expect(upgrades.echo.description(v12)).not.toContain('게임당');
});

it('주민과 상점의 설명은 전달받은 설정을 사용한다', () => {
  const config: BalanceConfig = {
    ...v13,
    residents: {
      ...v13.residents,
      merchant: { ...v13.residents.merchant, upgradedRate: v13.residents.child.bonusRate },
    },
  };
  expect(residents.merchant.effectText(config)).toContain('황금 혀 보유 시 30%');
  expect(upgrades.golden_tongue.description(config)).toContain('30%');
  expect(residents.merchant.effectText(v13)).toContain('황금 혀 보유 시 20%');
});

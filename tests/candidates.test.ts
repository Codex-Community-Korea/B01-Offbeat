import { expect, it } from 'vitest';
import { defaultConfig, v12, v13 } from '../src/shared';
import * as candidates from '../src/shared/presets/candidates';

it('조정 실험은 고정된 v13 파생 설정이며 기본값과 회귀 설정은 유지된다', () => {
  expect(defaultConfig).toBe(v13);
  expect(v12.fees).toEqual([50, 100, 200, 400, 800, 1200, 2000]);
  expect(v13.fees).toEqual([50, 100, 200, 400, 700, 1000, 1500]);
  for (const config of Object.values(candidates)) {
    expect(config).not.toBe(v13);
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.recipes.sacred_well)).toBe(true);
    expect(config.fees).toHaveLength(v13.totalDays);
    expect(config.upgrades.echo.maxPerRun).toBe(v13.upgrades.echo.maxPerRun);
    expect(config.residents).toEqual(v13.residents);
  }
});

it('납부액 및 위험 조정은 지정된 항목만 바꾼다', () => {
  expect(candidates.fees_relaxed).toEqual({ ...v13, fees: [50, 100, 150, 250, 450, 800, 1200] });
  expect(candidates.well_30).toEqual({
    ...v13, recipes: { ...v13.recipes, sacred_well: { ...v13.recipes.sacred_well, risk: -30 } },
  });
  expect(candidates.eater6_crystal4).toEqual({
    ...v13, recipes: {
      ...v13.recipes,
      gold_eater: { ...v13.recipes.gold_eater, risk: 6 },
      infinite_crystal: { ...v13.recipes.infinite_crystal, risk: 4 },
    },
  });
  const combined = candidates.fees_relaxed_well_30_eater10_crystal8;
  expect(combined.fees).toEqual(candidates.fees_relaxed.fees);
  expect(combined.recipes.sacred_well.risk).toBe(-30);
  expect(combined.recipes.gold_eater.risk).toBe(10);
  expect(combined.recipes.infinite_crystal.risk).toBe(8);
});

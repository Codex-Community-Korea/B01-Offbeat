// npm run sim -- v13 [다른 프리셋 ...] 또는 npm run sim -- all
import { argv } from 'node:process';
import { v12,v13,type BalanceConfig,type EndingId } from '../src/shared';
import * as candidates from '../src/shared/presets/candidates';
import { playSimulation, simulationRuns as runs } from './simGame';
const presets = { v13, v12, ...candidates } satisfies Record<string, BalanceConfig>;

function simulate(name: string, config: BalanceConfig) {
  const counts: Record<EndingId, number> = { success: 0, bankruptcy: 0, collapse: 0 };
  for (let seed = 0; seed < runs; seed++) counts[playSimulation(seed, config).ending!]++;
  const summary = (count: number) => `${count}판 (${(count / runs * 100).toFixed(2)}%)`;
  console.log(`${name} | 클리어 ${summary(counts.success)} | 파산 ${summary(counts.bankruptcy)} | 붕괴 ${summary(counts.collapse)}`);
}

const requested = argv.slice(2);
const names = requested.includes('all') ? Object.keys(presets) : requested.length ? requested : ['v13'];
for (const name of names) {
  if (!Object.hasOwn(presets, name)) throw new Error(`알 수 없는 프리셋 ${name}. 선택: ${Object.keys(presets).join(', ')}`);
}
console.log(`무작위 플레이어 · 상점 미사용 · 각 ${runs}판 · seed 0~${runs - 1}`);
for (const name of names) simulate(name, presets[name as keyof typeof presets]);

import { rngConstants as c } from '../shared/rng';

export type RngPurpose = 'hand' | 'child';

// 날짜와 용도별로 분리해 손패 추첨 횟수가 아이 결과나 다음 날 손패에 영향을 주지 않는다.
export function createRng(seed: number, day: number, purpose: RngPurpose): (index?: number) => number {
  let key: number = c.offset;
  for (const char of `${seed}:${day}:${purpose}`) {
    key = Math.imul(key ^ char.charCodeAt(c.zero), c.prime);
  }

  // 같은 인덱스는 호출 순서와 무관하게 같은 Mulberry32 값을 돌려준다.
  return (index: number = c.zero) => {
    let x = key + Math.imul(index + c.unit, c.step);
    x = Math.imul(x ^ (x >>> c.shifts.first), x | c.unit);
    x ^= x + Math.imul(x ^ (x >>> c.shifts.second), x | c.mask);
    return ((x ^ (x >>> c.shifts.last)) >>> c.zero) / c.range;
  };
}

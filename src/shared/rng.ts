// 32비트 스트림 키와 Mulberry32 계산에 쓰는 상수.
export const rngConstants = {
  offset: 0x811c9dc5,
  prime: 0x01000193,
  step: 0x6d2b79f5,
  shifts: { first: 15, second: 7, last: 14 },
  mask: 61,
  unit: 1,
  zero: 0,
  range: 0x100000000,
} as const;

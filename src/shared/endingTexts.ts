import type { EndingId } from './ids';

export const headlines = {
  success: '마지막 납부를 마치고 마을을 탈출했다.',
  bankruptcy: '납부할 골드가 부족해 파산했다.',
  collapse: '소문을 감당하지 못한 마을이 무너졌다.',
} satisfies Record<EndingId, string>;

// 엔딩 묘사에만 쓰는 경계값이다.
const uneasyRisk = 70;

export const villageTexts = {
  quiet: '마을은 조용했다.',
  trees: (count: number) => `숲에는 황금 나무 ${count}그루가 자랐다.`,
  monsters: (count: number) => `괴물 ${count}마리가 숲을 어슬렁거렸다.`,
  crystals: (count: number) => `광산에는 무한 수정 ${count}개가 빛났다.`,
  well: (present: boolean) => present ? '신성한 우물에서 맑은 물이 솟았다.' : '마을에는 신성한 우물이 없었다.',
  risk(ending: EndingId, risk: number) {
    if (ending === 'collapse') return '마을이 무너지고 거리에는 잔해만 남았다.';
    return risk >= uneasyRisk ? '마을 사람들은 불안에 떨었다.' : '마을 사람들은 평온한 저녁을 맞았다.';
  },
};

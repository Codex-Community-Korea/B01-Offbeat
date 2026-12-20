import type { CardCategory, cardIds } from './ids';

export const cards = {
  forest: { category: 'place', name: '숲' },
  mine: { category: 'place', name: '광산' },
  well: { category: 'place', name: '우물' },
  market: { category: 'place', name: '시장' },
  tower: { category: 'place', name: '탑' },
  gold: { category: 'entity', name: '황금' },
  monster: { category: 'entity', name: '괴물' },
  gem: { category: 'entity', name: '보석' },
  water: { category: 'entity', name: '물' },
  ancient_tree: { category: 'entity', name: '고목' },
  multiply: { category: 'property', name: '증식' },
  greed: { category: 'property', name: '탐욕' },
  duplicate: { category: 'property', name: '복제' },
  heal: { category: 'property', name: '치유' },
  curse: { category: 'property', name: '저주' },
} as const satisfies {
  [C in CardCategory as typeof cardIds[C][number]]: { category: C; name: string }
};

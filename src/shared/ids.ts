export const cardIds = {
  place: ['forest', 'mine', 'well', 'market', 'tower'],
  entity: ['gold', 'monster', 'gem', 'water', 'ancient_tree'],
  property: ['multiply', 'greed', 'duplicate', 'heal', 'curse'],
} as const;

export type CardCategory = keyof typeof cardIds;
export type PlaceId = typeof cardIds.place[number];
export type EntityId = typeof cardIds.entity[number];
export type PropertyId = typeof cardIds.property[number];
export type CardId = PlaceId | EntityId | PropertyId;

export const specialRecipeIds = [
  'golden_tree', 'gold_eater', 'infinite_crystal', 'sacred_well', 'cursed_market', 'tree_of_time',
] as const;
export type SpecialRecipeId = typeof specialRecipeIds[number];
export type RecipeId = SpecialRecipeId | 'generic';
export type ResidentId = 'merchant' | 'priest' | 'child';
export type UpgradeId = 'golden_tongue' | 'echo' | 'oblivion';
export type EndingId = 'success' | 'collapse' | 'bankruptcy';

// 첫 슬롯은 일반·일회성 소문의 연출 위치이기도 하다.
export const slotsByPlace = {
  forest: ['forest_1', 'forest_2', 'forest_3'],
  mine: ['mine_1', 'mine_2'],
  well: ['well_1'],
  market: ['market_1'],
  tower: ['tower_1'],
} as const satisfies Record<PlaceId, readonly string[]>;
export type SlotId = typeof slotsByPlace[PlaceId][number];

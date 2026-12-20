import type { SlotId } from '../ui/preview/types.tmp'
export type { SlotId }
export type SlotPositions = Record<SlotId,{x:number;y:number}>
// 지도 이미지의 왼쪽 위가 (0, 0). 단위는 %이며 테두리는 제외한다.
export const mapSlots: SlotPositions = {
  forest_1:{x:13,y:25}, forest_2:{x:12,y:52}, forest_3:{x:39,y:35},
  mine_1:{x:76,y:38}, mine_2:{x:84,y:46}, well_1:{x:49,y:53},
  market_1:{x:64,y:63}, tower_1:{x:89,y:27}
}
export const slotIds = Object.keys(mapSlots) as SlotId[]
export default mapSlots

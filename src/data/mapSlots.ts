import type { SlotId } from '../ui/preview/types.tmp'
export type { SlotId }
export type SlotPositions = Record<SlotId,{x:number;y:number}>
// 지도 이미지의 왼쪽 위가 (0, 0). 단위는 %이며 테두리는 제외한다.
export const mapSlots: SlotPositions = {
  forest_1:{x:9,y:22}, forest_2:{x:14,y:58}, forest_3:{x:41,y:24},
  mine_1:{x:70,y:24}, mine_2:{x:91,y:57}, well_1:{x:49,y:52},
  market_1:{x:64,y:63}, tower_1:{x:89,y:27}
}
export const slotIds = Object.keys(mapSlots) as SlotId[]
export default mapSlots

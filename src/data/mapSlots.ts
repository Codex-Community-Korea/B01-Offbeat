import type { SlotId } from '../ui/preview/types.tmp'
export type { SlotId }
export type SlotPositions = Record<SlotId,{x:number;y:number}>

// V9 원화 전체의 좌상단 기준 백분율. 각 위치는 오브젝트 밑면 중심이다.
export const mapSlots: SlotPositions = {
  forest_1:{x:13.5,y:37}, forest_2:{x:7.5,y:63}, forest_3:{x:26,y:54},
  mine_1:{x:77,y:54}, mine_2:{x:87.5,y:53}, well_1:{x:49.5,y:61},
  market_1:{x:59,y:70}, tower_1:{x:95,y:56}
}

export const placeLabels = {
  forest:{x:20,y:33}, mine:{x:82,y:47},
  well:{x:53,y:58}, market:{x:66,y:68}, tower:{x:96,y:44}
} as const

// 당일 소문이 지속 소문과 동시에 표시될 경우 별도의 빈 공간에 둔다.
export const sharedEffectSlots: Partial<SlotPositions> = {
  forest_1:{x:19,y:48}, mine_1:{x:83,y:57}, well_1:{x:56,y:61}
}
export const slotIds = Object.keys(mapSlots) as SlotId[]
export default mapSlots

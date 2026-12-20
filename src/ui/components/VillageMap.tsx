import type {MouseEvent, ReactNode} from 'react'
import AssetImage from './AssetImage'
import MapObject, {type MapObjectProps} from './MapObject'
import {Paper} from './Ornament'
import {cards} from './labels'
import {mapSlots,type SlotId,type SlotPositions} from '../../data/mapSlots'
import '../../styles/village.css'

const labels={forest:[110,350],mine:[780,201],well:[495,316],market:[642,360],tower:[908,65]}
export type PlaceId=keyof typeof labels
export type VillageObject=Omit<MapObjectProps,'x'|'y'> & {slotId:SlotId}
export interface VillageMapProps {
  availablePlaces?:PlaceId[]
  slots?:SlotPositions
  objects?:VillageObject[]
  selectedPlace?:PlaceId|null
  onSelectPlace?:(id:PlaceId)=>void
  chains?:[SlotId,SlotId][]
  onPosition?:(x:number,y:number)=>void
  children?:ReactNode
}
export function VillageMap({availablePlaces,slots=mapSlots,objects=[],selectedPlace,onSelectPlace,chains=[],onPosition,children}:VillageMapProps){
  function position(e:MouseEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    onPosition?.((e.clientX-rect.left)/rect.width*100,(e.clientY-rect.top)/rect.height*100)
  }
  return <div className="village">
    <Paper/>
    <div className="village-image" onClick={position}>
      <AssetImage asset="map-base"/>
      <svg className="village-links" viewBox="0 0 1000 452" aria-hidden>
        {chains.map(([a,b],i)=><line key={i} x1={slots[a].x+'%'} y1={slots[a].y+'%'} x2={slots[b].x+'%'} y2={slots[b].y+'%'}/>)}
      </svg>
      {(Object.keys(labels) as PlaceId[]).map(id=>
        <button type="button" className="village-name" key={id} style={{left:labels[id][0],top:labels[id][1]}}
          disabled={availablePlaces && !availablePlaces.includes(id)} aria-pressed={selectedPlace===id} onClick={e=>{e.stopPropagation();onSelectPlace?.(id)}}>{cards[id]}</button>)}
      <div className="village-objects">
        {objects.map(({slotId,...props})=><MapObject key={slotId + props.state} {...props} x={slots[slotId].x*10 + (props.state==='effect' && objects.some(o => o.slotId===slotId && o.state!=='effect') ? (slotId==="well_1" ? -160 : 160) : 0)} y={slots[slotId].y*4.52}/>)}
      </div>
      {children}
    </div>
    <i/><i/>
  </div>
}
export default VillageMap

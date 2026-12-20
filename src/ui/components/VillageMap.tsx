import type {MouseEvent, ReactNode} from 'react'
import AssetImage from './AssetImage'
import MapObject, {type MapObjectProps} from './MapObject'
import {Paper} from './Ornament'
import {cards} from './labels'
import {mapSlots,placeLabels,sharedEffectSlots,type SlotId,type SlotPositions} from '../../data/mapSlots'
import '../../styles/village.css'

export type PlaceId=keyof typeof placeLabels
export type VillageObject=Omit<MapObjectProps,'x'|'y'> & {slotId:SlotId}
export interface VillageMapProps {
  showIncome?:boolean
  income?:{slotId:SlotId;state:MapObjectProps["state"];label:string;amount:number}[]
  risk?:number
  revealPlace?:PlaceId|null
  availablePlaces?:PlaceId[]
  slots?:SlotPositions
  objects?:VillageObject[]
  selectedPlace?:PlaceId|null
  onSelectPlace?:(id:PlaceId)=>void
  chains?:[SlotId,SlotId][]
  onPosition?:(x:number,y:number)=>void
  children?:ReactNode
}
export function VillageMap({risk=0,revealPlace,showIncome=false,income=[],availablePlaces,slots=mapSlots,objects=[],selectedPlace,onSelectPlace,chains=[],onPosition,children}:VillageMapProps){
  function position(e:MouseEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    onPosition?.((e.clientX-rect.left)/rect.width*100,(e.clientY-rect.top)/rect.height*100)
  }
  function objectPoint(object: VillageObject) {
    const shared=object.state==='effect' && objects.some(other=>other.slotId===object.slotId&&other.state!=='effect')
    return shared ? sharedEffectSlots[object.slotId] ?? slots[object.slotId] : slots[object.slotId]
  }
  const revealedObject = objects.find(object=>object.state==='new'||object.state==='effect')
  const revealPoint = revealPlace ? (revealedObject ? objectPoint(revealedObject) : placeLabels[revealPlace]) : null
  const tone=risk>=85?"critical":risk>=60?"high":risk>=30?"uneasy":"calm"
  return <div className="village" data-risk-tone={tone} data-realizing={Boolean(revealPlace)}>
    <Paper/>
    <div className="village-image" onClick={position}>
      <AssetImage asset="map-base-v9"/>
      <div className="village-weather" aria-hidden="true"/>
      {selectedPlace&&!revealPlace&&<div key={selectedPlace} className="village-selection" aria-hidden="true" style={{left:placeLabels[selectedPlace].x+"%",top:placeLabels[selectedPlace].y+"%"}}/>}
      {revealPoint&&<div className="village-reveal" aria-hidden="true" style={{left:revealPoint.x+"%",top:revealPoint.y+"%"}}/>}
      <svg className="village-links" viewBox="0 0 1000 452" aria-hidden>
        {chains.map(([a,b],i)=><line key={i} style={{animationDelay:(i*80)+"ms"}} x1={slots[a].x+'%'} y1={slots[a].y+'%'} x2={slots[b].x+'%'} y2={slots[b].y+'%'}/>)}
      </svg>
      {(Object.keys(placeLabels) as PlaceId[]).map(id=>
        <button type="button" className="village-name" key={id} style={{left:placeLabels[id].x+'%',top:placeLabels[id].y+'%'}}
          disabled={availablePlaces && !availablePlaces.includes(id)} aria-pressed={selectedPlace===id} onClick={e=>{e.stopPropagation();onSelectPlace?.(id)}}>{cards[id]}</button>)}
      <div className="village-objects">
        {objects.map(object=>{
          const {slotId,...props}=object
          const point=objectPoint(object)
          const from=chains.findIndex(([source])=>source===slotId)
          const to=chains.findIndex(([,target])=>target===slotId)
          const reactionDelay=from>=0?from*75:to>=0?160+to*75:0
          return <MapObject key={slotId+props.state} {...props} reactionDelay={reactionDelay} x={point.x*10} y={point.y*4.52}/>
        })}
      </div>
      {showIncome&&<div className="village-income" aria-label="실제 생산 수익">
        {income.map((line,index)=>{
          const object=objects.find(o=>o.slotId===line.slotId&&o.state===line.state)
          const point=object?objectPoint(object):slots[line.slotId]
          return <span key={line.label} style={{left:point.x+"%",top:point.y+"%",animationDelay:(320+index*100)+"ms"}}>{line.label}<b>+{line.amount.toLocaleString("ko-KR")} G</b></span>
        })}
      </div>}
      {children}
    </div>

  </div>
}
export default VillageMap

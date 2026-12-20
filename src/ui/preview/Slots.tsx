import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import VillageMap,{type PlaceId,type VillageObject} from '../components/VillageMap'
import Stage from '../components/Stage'
import {mapSlots,slotIds,type SlotPositions,type SlotId} from '../../data/mapSlots'
import {cards} from '../components/labels'
import './slots.css'

const storageKey='rumor.v6.preview.slots'
function restore():SlotPositions{
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey)??'null')
    if(slotIds.every(id=>['x','y'].every(k=>Number.isFinite(saved?.[id]?.[k])&&saved[id][k]>=0&&saved[id][k]<=100)))return saved
  }catch{/* 저장소 사용 불가 시 기본 좌표 */}
  return mapSlots
}
const examples:VillageObject[]=[
  {slotId:'forest_1',recipeId:'golden_tree',state:'active',quantity:1},
  {slotId:'forest_2',recipeId:'golden_tree',state:'new',quantity:1},
  {slotId:'forest_3',recipeId:'gold_eater',state:'chain',quantity:2},
  {slotId:'mine_1',recipeId:'infinite_crystal',state:'active',quantity:1},
  {slotId:'mine_2',recipeId:'infinite_crystal',state:'new',quantity:1},
  {slotId:'well_1',recipeId:'sacred_well',state:'active',quantity:1},
  {slotId:'market_1',recipeId:'cursed_market',state:'effect',quantity:1},
  {slotId:'tower_1',recipeId:'tree_of_time',state:'effect',quantity:1}
]
function Slots(){
  const [slots,setSlots]=useState(restore)
  const [active,select]=useState<SlotId>('forest_1')
  const [place,highlight]=useState<PlaceId>('forest')
  const [show,toggle]=useState(new URLSearchParams(location.search).has('objects'))
  const [links,link]=useState(true)
  const [notice,say]=useState('좌표는 지도 너비와 높이에 대한 백분율입니다.')
  const [manual,setManual]=useState(false)
  const json=JSON.stringify(slots,null,2)
  function pick(id:SlotId){select(id);highlight(id.split('_')[0] as PlaceId)}
  function move(x:number,y:number){
    setSlots({...slots,[active]:{x:+x.toFixed(2),y:+y.toFixed(2)}})
    say(active+' 위치 변경 · 저장 전')
  }
  function save(){
    try{localStorage.setItem(storageKey,json);say('이 브라우저에 저장했습니다. 게임 기본 좌표는 유지됩니다.')}
    catch{setManual(true);say('저장할 수 없어 좌표를 열었어요. 직접 복사해 주세요.')}
  }
  async function copy(){
    try{await navigator.clipboard.writeText(json);say('슬롯 8개의 JSON 좌표를 복사했습니다.')}
    catch{setManual(true);say('아래 좌표를 선택해 복사해 주세요.')}
  }
  return <Stage><main className="slots">
    <header><h1>마을 지도 <small>슬롯 편집</small></h1><a href="?parts">부품 미리보기</a></header>
    <div><p>오른쪽에서 슬롯을 고른 뒤 지도에서 원하는 위치를 클릭하세요. 장소 이름을 누르면 해당 장소가 강조됩니다.</p>
      <VillageMap slots={slots} selectedPlace={place} onSelectPlace={id=>pick((id+'_1') as SlotId)}
        onPosition={move} objects={show?examples:[]} chains={links?[['forest_1','forest_3'],['forest_3','mine_1']]:[]}>
        {!show&&slotIds.map((id,i)=><button key={id} className="slot-pin" aria-pressed={id===active} title={id}
          style={{left:slots[id].x+'%',top:slots[id].y+'%'}} onClick={e=>{e.stopPropagation();pick(id)}}>{i+1}</button>)}
      </VillageMap>
      <footer><button aria-pressed={show} onClick={()=>toggle(!show)}>{show?'번호로 보기':'오브젝트 보기'}</button>
      <button aria-pressed={links} onClick={()=>link(!links)}>연쇄선 {links?'켜짐':'꺼짐'}</button>
      <span>{cards[place]} · {active}　{slots[active].x}% / {slots[active].y}%</span></footer>
      <output aria-live="polite">{notice}</output>
    </div>
    <aside><h2>배치 좌표</h2>{slotIds.map((id,i)=><button key={id} aria-pressed={active===id} onClick={()=>pick(id)}>
      <span>{i+1}　{id}</span><span>{slots[id].x}%　{slots[id].y}%</span></button>)}
      <footer><button onClick={save}>저장</button><button onClick={copy}>전체 복사</button>
      <button onClick={()=>{setSlots(mapSlots);say('기본값으로 되돌렸어요. 저장하면 반영됩니다.')}}>초기화</button></footer>
      {manual?<textarea readOnly onFocus={e=>e.target.select()} value={json}/>:<p>저장은 이 브라우저에만 적용됩니다. 게임에 반영할 때는 전체 좌표를 복사해 주세요.</p>}
    </aside>
  </main></Stage>
}
createRoot(document.getElementById('root')!).render(<Slots/>)

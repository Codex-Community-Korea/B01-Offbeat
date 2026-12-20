import AssetImage from '../components/AssetImage'
import {assetList,groups} from '../../assets/manifest'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import Stage from '../components/Stage'
import Card from '../components/Card'
import ResidentCard from '../components/ResidentCard'
import MapObject from '../components/MapObject'
import ShopItem from '../components/ShopItem'
import SettlementSheet,{DiscoveryContext} from '../components/SettlementSheet'
import KeepPanel from '../components/KeepPanel'
import RumorNotebook from '../components/RumorNotebook'
import type { CardId } from './types.tmp'
import { clue,discovered,preview,result,text,unused } from './mock'
import './preview.css'

function KeepExample({initial,report}:{initial:CardId|null;report:(message:string)=>void}){
  const [kept,setKept]=useState(initial)
  return <KeepPanel cards={unused} keptId={kept} onKeep={id=>{
    setKept(id)
    report(id?'내일 손패에 보관':'보관 해제')
  }}/>
}
const Focus=createContext(0)
function Row({name,children,report}:{name:string;children:ReactNode;report?:(value:string)=>void}) {
  const focus=useContext(Focus)
  const n=Number(name.slice(0,2))
  const [sale,setSale]=useState(true)
  const [sample,setSample]=useState(n===7?2:n===6||n===5?1:0)
  if(focus && focus!==n)return null
  const list=Array.isArray(children)?children:[children]
  return <section data-row={n}><div className="row-label">{focus===4&&<button onClick={()=>setSale(!sale)}>{sale?'상태별 보기':'상품 3종'}</button>}{focus>0&&n>=5&&list.map((_,i)=><button key={i} onClick={()=>setSample(i)} aria-pressed={sample===i}>{[['문장 없음','AI 예시','최대 길이'],['미보관','고목 보관'],['미발견','정산 전','정산 후','최대 길이']][n-5][i]}</button>)}</div><h2>{name}</h2><div className="samples">{focus===4&&sale?<><ShopItem id="golden_tongue" state="available" onSelect={()=>report?.('황금 혀 선택')}/>{list[0]}<ShopItem id="oblivion" state="available" onSelect={()=>report?.('망각 선택')}/></>:focus&&n>=5?list[sample]:n===5?list.slice(0,2):n===7?list.slice(0,3):children}</div></section>
}
export function Parts() {
  const [message,report] = useState('부품을 누르거나 지도 소문에 마우스를 올려 보세요.')
  const [focus,setFocus]=useState(0)
  return <Stage><Focus.Provider value={focus}><main className={focus?'parts focus':'parts overview'}>
    <nav>{['전체','손패','주민','지도','상점','정산','보관','수첩','그림 25','카드 15'].map((name,i)=><button key={i} aria-pressed={focus===i} onClick={()=>setFocus(i)}>{name}</button>)}</nav>
    {focus===9&&<div className="cards-all">{groups.cards.ids.map(id=>
      <Card key={id} id={id} state="default" onSelect={()=>report('카드 선택 · '+id)}/>
    )}</div>}
    {focus===8&&<div className="asset-grid">{assetList.map(a=><figure key={a.key}>
      <div><AssetImage asset={a.key}/></div><figcaption>{a.key} · {a.width}×{a.height}</figcaption>
    </figure>)}</div>}
    <header><h1>RUMOR <i>III</i> 부품 미리보기</h1><output aria-live="polite">{message}</output></header>
    <div>
      <Row name="01  손패 · Card">
        <Card id="tower" state="default" onSelect={()=>report('탑 선택')}/>
        <Card id="mine" state="selected" onSelect={()=>report('광산 선택')}/>
        <Card id="gem" state="locked"/>
        <Card id="ancient_tree" state="kept" onSelect={()=>report('고목 선택')}/>
        <Card id="duplicate" state="selected" onSelect={()=>report('복제 선택')}/>
        <Card id="curse" state="default" onSelect={()=>report('저주 선택')}/>
      </Row>
      <Row name="02  주민 · ResidentCard">
        <ResidentCard id="merchant" state="selected" effectText="오늘 수익의 10% · 위험 +5%p" onSelect={()=>report('상인 선택')}/>
        <ResidentCard id="priest" state="disabled" effectText="기도 불가" reason="사제는 어제 기도했습니다."/>
        <ResidentCard id="child" state="default" effectText="예상 +832 G / +640 G" onSelect={()=>report('아이 선택')}/>
      </Row>
      <Row name="03  지도 · MapObject">
        <div className="map-test">{(['new','active','chain','removing','effect'] as const).map((state,i)=>
          <MapObject key={state} state={state} recipeId={(['infinite_crystal','golden_tree','gold_eater','golden_tree','generic'] as const)[i]} quantity={1} x={77+i*154} y={60} onHover={()=>report('지도 상태 · '+state)}/>)}</div>
      </Row>
      <Row report={report} name="04  상점 · ShopItem">
        <ShopItem id="echo" state="available" onSelect={()=>report('메아리 선택')}/>
        <ShopItem id="golden_tongue" state="owned"/>
        <ShopItem id="echo" state="sold" reason="메아리는 게임당 2회"/>
        <ShopItem id="oblivion" state="insufficient"/>
      </Row>
    </div>
    <div>
      <Row name="05  정산 · SettlementSheet　기본 문장 / AI 문장 예시">
        <SettlementSheet result={result}/>
        <DiscoveryContext.Provider value={{id:result.recipeId,number:discovered.length}}><SettlementSheet result={result} preview={preview} text={text}/></DiscoveryContext.Provider>
        <DiscoveryContext.Provider value={{id:result.recipeId,number:discovered.length}}><SettlementSheet result={result} preview={preview} text={{...text,rumorText:'광산의보석이'.repeat(14),residentDialogue:'반짝이네요'.repeat(10),eventDescription:'수정이빛난다'.repeat(10)}}/></DiscoveryContext.Provider>
      </Row>
      <Row name="06  보관 · KeepPanel　미보관 / 고목 보관">
        {([null,'ancient_tree'] as const).map(id=><KeepExample key={String(id)} initial={id} report={report}/>)}
      </Row>
      <Row name="07  소문 수첩 · RumorNotebook　미발견 / 정산 전 / 정산 후">
        <RumorNotebook discovered={[]} clue=""/>
        <RumorNotebook discovered={discovered.slice(0,2)} clue={clue}/>
        <RumorNotebook discovered={discovered} clue="땅속에서 반짝이는 빛이 여러 갈래로 갈라집니다."/>
        <RumorNotebook discovered={groups.objects.ids.map(id=>({id,description:'마을에퍼진다'.repeat(10)}))} clue={'오늘의소문'.repeat(10)}/>
      </Row>
    </div>
  </main></Focus.Provider></Stage>
}
createRoot(document.getElementById('root')!).render(<Parts/>)

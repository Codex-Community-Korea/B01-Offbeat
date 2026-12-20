import {useState,useRef,useEffect,type ReactNode,type CSSProperties} from 'react'
import AssetImage from './AssetImage'
import {Paper} from './Ornament'
import { AnimatedNumber, useReducedMotion, usePresentation } from './Presentation'
import '../../styles/parts.css'
import '../../styles/screens.css'

function MapBackdrop(){
  return <div className="lv-back" aria-hidden><AssetImage asset="map-base"/></div>
}

function SealLabel({label}:{label:string}){
  return <><Paper/><span aria-hidden className="lv-wax">R</span>{label}</>
}

export function TitleView({onStart,onTutorial}:{onStart:()=>void;onTutorial?:()=>void}){
  return <main className="lv screen-title">
    <MapBackdrop/>
    <h1>RUMOR</h1>
    <div className="lv-flourish" aria-hidden>◆</div>
    <p>거짓말이 자라는 마을</p>
    <button type="button" className="lv-seal" onClick={onStart}><SealLabel label="게임 시작"/></button>
    {onTutorial&&<button className="lv-link" type="button" onClick={onTutorial}>게임 방법</button>}
  </main>
}

const roman=['I','II','III','IV','V','VI','VII']
const number=(value:number)=>value.toLocaleString('ko-KR')
type PaymentProps={
  day:number; fees:readonly number[]; gold:number; fee:number; remaining?:number
  shortage?:number; onPay:()=>void; backLabel?:string; onBack?:()=>void
}
export function PaymentView({day,fees,gold,fee,remaining,shortage,onPay,backLabel,onBack}:PaymentProps){
  const last=day===fees.length
  const insufficient=gold<fee
  const amount=insufficient?shortage:remaining
  const reduced=useReducedMotion()
  const [paying,setPaying]=useState(false)
  const submitted=useRef(false)
  const timer=useRef<number|undefined>(undefined)
  useEffect(()=>()=>window.clearTimeout(timer.current),[])
  function pay(){
    if(submitted.current)return
    submitted.current=true
    if(insufficient||reduced){onPay();return}
    setPaying(true)
    timer.current=window.setTimeout(onPay,520)
  }
  return <main className="lv screen-payment" data-paying={paying} data-short={insufficient}>
    <div className="lv-day"><b>{roman[day-1]}</b> 일째의 밤</div>
    <h1>저주의 몫을 바칠 시간</h1>
    <p>{insufficient?'납부액이 부족합니다.':last?'마지막 몫을 바치면 마을을 떠납니다.':'납부하면 다음 날로 넘어갑니다.'}</p>
    <section className="lv-balance before"><h2>보유 골드</h2>
      <strong><AnimatedNumber value={paying?remaining??gold:gold} format={number} duration={450}/> <em>G</em></strong><b>− {number(fee)} G</b>
    </section>
    <section className="lv-dues">
      <Paper shape="page"/><h2>저주의 몫</h2><p>일곱 밤 동안 바칠 것</p>
      <ol>{fees.map((amount,i)=><li key={i} aria-current={i+1===day?'step':undefined}>
        <span>{roman[i]}</span><b>{number(i+1===day?fee:amount)} <em>G</em></b>
        {(i+1<day||(paying&&i+1===day))?<span className="lv-wax" aria-label="납부 완료">R</span>:i+1===day?<small>오늘</small>:null}
      </li>)}</ol>
    </section>
    <section className="lv-balance after">
      <h2>{insufficient?'부족한 금액':'납부 후 남는 돈'}</h2>
      <strong>{amount==null?(insufficient?'납부 불가':'—'):<>{number(amount)} <em>G</em></>}</strong>
      {insufficient?<p>납부액이 부족해 여기서 게임이 끝납니다.</p>:!last&&<>
        <p>내일 납부액 {number(fees[day])} G</p>
      </>}
    </section>
    {onBack&&<button className="screen-secondary" type="button" disabled={paying} onClick={onBack}>{backLabel}</button>}
    <button className="lv-seal" type="button" disabled={paying} onClick={pay}><SealLabel label={insufficient?'결과 보기':last?'납부하고 탈출하기':'납부하기'}/></button>
  </main>
}

type EndingProps={
  ending:'success'|'bankruptcy'|'collapse'
  headline?:string; daysPlayed:number; finalGold:number; risk?:number; fees:readonly number[]
  records?:ReactNode; letter:ReactNode; onRestart:()=>void; onReview?:()=>void
}
const verdict={
  success:['완납','저주를 갚고 마을을 떠났다'],
  bankruptcy:['파산','저주를 갚지 못했다'],
  collapse:['붕괴','거짓말이 현실이 되었다']
}
const tornAsset = (name:string) => '/assets/ending/'+name+'.svg'

function TornLedgerHalf({side,children}:{side:'upper'|'lower';children:ReactNode}){
  return <div className={'lv-torn-half lv-torn-'+side}>
    {['leather','paper','fiber'].map(layer=><img key={layer} className="lv-torn-layer" src={tornAsset(side+'-'+layer)} width={500} height={600} alt="" draggable={false}/>)}
    <div className="lv-torn-mask" style={{maskImage:'url("'+tornAsset(side+'-mask')+'")'}}>
      <img className="lv-torn-cover-art" src={tornAsset('cover')} width={571} height={671} alt="" draggable={false}/>
      {children}
    </div>
  </div>
}

function TornLedger({headline,daysPlayed,finalGold,risk,fees,records}:Pick<EndingProps,'headline'|'daysPlayed'|'finalGold'|'risk'|'fees'|'records'>){
  const paid=daysPlayed-1
  const fee=fees[daysPlayed-1]
  return <section className="lv-torn-book" aria-label="찢어진 장부">
    <img className="lv-intact-cover" src={tornAsset('cover')} width={571} height={671} alt="" aria-hidden="true"/>
    <div className="lv-tear-fragments" aria-hidden="true">{Array.from({length:6},(_,i)=><i key={i} style={{"--fragment-index":i} as CSSProperties}/>)}</div>
    <TornLedgerHalf side="upper">
      <small className="lv-torn-date">제 {roman[daysPlayed-1]} 일 · 납부 실패</small>
      <h1>{headline??verdict.bankruptcy[1]}</h1>
      <div className="lv-torn-seals" aria-hidden="true">
        {fees.map((_,i)=><img key={i} src={tornAsset(i<paid?'paid':'unpaid')} width={34} height={34} alt=""/>)}
      </div>
      <small className="lv-torn-paid">바친 몫 {paid} / {fees.length}</small>
    </TornLedgerHalf>
    <TornLedgerHalf side="lower">
      <div className="lv-torn-report" tabIndex={0}>
        <p><span>실패 이유</span><b>{fee===undefined?'납부액 부족':`납부액 ${number(fee)} G 중 ${number(Math.max(0,fee-finalGold))} G 부족`}</b></p>
        <p><span>도달</span><b>{daysPlayed}일차</b></p>
        <p><span>최종 골드</span><b className="lv-torn-number">{number(finalGold)} G</b></p>
        {risk!=null&&<p><span>최종 위험</span><b className="lv-torn-number">{risk}%</b></p>}
        {records}
      </div>
      <small className="lv-torn-epilogue">{daysPlayed}일째, 장부의 기록이 끊겼다.</small>
    </TornLedgerHalf>
  </section>
}

export function EndingView({ending,headline,daysPlayed,finalGold,risk,fees,records,letter,onRestart,onReview}:EndingProps){
  const [stamp,title]=verdict[ending]
  const {running,skip}=usePresentation(2400)
  const paid=ending==='success'?daysPlayed:daysPlayed-1
  return <main className="lv screen-ending" data-ending={ending} data-presenting={running} onClick={running?skip:undefined}>
    {running&&<button type="button" className="motion-skip ending-skip" onClick={skip}>연출 건너뛰기</button>}
    <MapBackdrop/>
    {ending==='bankruptcy'?<TornLedger headline={headline} daysPlayed={daysPlayed} finalGold={finalGold} risk={risk} fees={fees} records={records}/>:<section className="lv-cover">
      <small>제 {roman[daysPlayed-1]} 일 · 소문 장부</small>
      <h1>{headline??title}</h1>
      <div aria-hidden>{fees.slice(0,paid).map((_,i)=><span className="lv-wax" key={i}>R</span>)}</div>
      <small>납부 {paid} / {fees.length}</small>
      <div className="lv-records" tabIndex={0}>
        <p>최종 금고 <b>{number(finalGold)} G</b></p>
        {risk!=null&&<p>마을의 의심 <b>{risk}%</b></p>}
        {records}
      </div>
    </section>}
    <strong className="lv-stamp">{stamp}</strong>
    <aside className="lv-letter"><Paper shape="page"/><small id="village-letter-title">마을에서 온 편지</small><div role="region" aria-labelledby="village-letter-title" tabIndex={0}>{letter}</div></aside>
    {onReview&&<button className="screen-secondary" type="button" onClick={onReview}>마지막 정산 보기</button>}
    <button type="button" className="lv-seal" onClick={onRestart}><SealLabel label="처음으로"/></button>
  </main>
}

type TutorialProps={
  fees:readonly number[]; collapseRisk:number
  onDone:()=>void; label?:string; onBack?:()=>void
}
export function TutorialView({fees,collapseRisk,onDone,label='시작하기',onBack}:TutorialProps){
  const steps=[
    ['조합','장소 · 대상 · 속성 카드를 한 장씩 골라 소문을 만듭니다.'],
    ['주민','누구에게 퍼뜨릴지 고릅니다. 주민마다 효과가 다릅니다.'],
    ['현실화 · 연쇄','소문이 지도에 나타나고, 이전 소문과 이어지면 수익이 커집니다.'],
    ['상점 · 납부',`정산 후 상점을 이용할 수 있습니다. 매일 저주 납부액을 내야 하고, 납부액은 점점 커집니다(${fees[0]} → ${number(fees[fees.length-1])} G).`]
  ]
  return <main className="lv screen-tutorial">
    <article className="lv-spread">
      <Paper shape="spread"/>
      <section>게임 방법
        <h1>{fees.length}일 동안 살아남아<br/>저주를 갚으세요.</h1>
        <strong>실패 조건</strong>
        <p>골드가 납부액보다 적으면 파산<br/>위험도 {collapseRisk}%가 되면 마을 붕괴</p>
        <blockquote>황금 나무는 숲 · 황금 · 증식 카드로<br/>만들 수 있습니다.</blockquote>
        <b>납부액은 점점 커집니다</b>
        <div className="lv-scale">{fees.map((fee,i)=><span key={i}>
          <span className="lv-wax" style={{width:26+i*3,height:26+i*3}}>{roman[i]}</span>{number(fee)}
        </span>)}</div>
      </section>
      <ol>{steps.map(([name,text],i)=><li key={name}>
        <span className="lv-wax">{i+1}</span><div><h2>{name}</h2>{text}</div>
      </li>)}</ol>
    </article>
    {onBack&&<button className="screen-secondary" type="button" onClick={onBack}>← 타이틀로</button>}
    <button type="button" className="lv-seal" onClick={onDone}><SealLabel label={label}/></button>
  </main>
}

type PauseProps={
  musicVolume?: number; onMusicVolume?: (value: number) => void
  volume?: number; onVolume?: (volume: number) => void
  day:number; onResume:()=>void; onTutorial:()=>void; onNotebook:()=>void
  onRestart:()=>void; reducedMotion:boolean; fullscreen:boolean
  onMotion:(value:boolean)=>void; onFullscreen:(value:boolean)=>void
}
export function PauseView(props:PauseProps){
  const [confirm,setConfirm]=useState(false)
  const restart=useRef<HTMLButtonElement>(null)
  useEffect(()=>{if(!confirm&&restart.current?.parentElement?.contains(document.activeElement)===false)restart.current?.focus()},[confirm])
  const close=()=>confirm?setConfirm(false):props.onResume()
  return <div className="lv screen-pause" role="dialog" aria-label="게임 메뉴"
    onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <section inert={confirm}>
      <Paper shape="page"/>
      <h1>게임 메뉴</h1>
      <p>현재 {props.day}일차</p>
      <button type="button" autoFocus onClick={props.onResume}>게임으로 돌아가기 <small>Esc</small></button>
      <button type="button" onClick={props.onTutorial}>게임 방법</button>
      <button type="button" onClick={props.onNotebook}>소문 수첩</button>
      <button type="button" ref={restart} onClick={()=>setConfirm(true)}>처음부터 다시 시작</button>
      <h2>설정</h2>
      <label>연출 줄이기<input type="checkbox" checked={props.reducedMotion} onChange={e=>props.onMotion(e.target.checked)}/></label>
      {props.onMusicVolume && <label className="sfx-volume">배경음악 {props.musicVolume === 0 ? '꺼짐' : props.musicVolume + '%'}
        <input type="range" min="0" max="100" step="5" value={props.musicVolume}
          aria-label="배경음악 크기" onChange={e => props.onMusicVolume?.(e.target.valueAsNumber)}/>
      </label>}
      {props.onVolume && <label className="sfx-volume">효과음 {props.volume === 0 ? '꺼짐' : props.volume + '%'}
        <input type="range" min="0" max="100" step="5" value={props.volume}
          aria-label="효과음 크기" onChange={e => props.onVolume?.(e.target.valueAsNumber)}/>
      </label>}
      <label>전체 화면<input type="checkbox" checked={props.fullscreen} onChange={e=>props.onFullscreen(e.target.checked)}/></label>
    </section>
    {confirm&&<aside>
      <Paper/><h2>처음부터 다시 할까요?</h2>
      <p>이번 판의 진행 기록이 사라집니다.</p>
      <button type="button" autoFocus onClick={close}>취소</button>
      <button type="button" onClick={props.onRestart}>처음부터 다시 시작</button>
    </aside>}
  </div>
}

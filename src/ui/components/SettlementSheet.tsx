import {createContext,useContext,type CSSProperties} from 'react'
import { AnimatedNumber, usePresentation } from './Presentation'
import {LedgerText} from './LedgerText'
import { SpeakingPortrait } from './ResidentPortrait'
import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { TurnResult, TurnPreview, TurnText, CardId } from '../preview/types.tmp'
import { recipes } from './labels'
export type SettlementSheetProps = { result:TurnResult & { cards?: { place: CardId; entity: CardId; property: CardId } }; collapsed?: boolean; preview?:TurnPreview; text?:TurnText }
// 첫 발견은 부모가 확인한 경우에만 노출한다.
export const DiscoveryContext=createContext<{id:TurnResult['recipeId'];number:number}|null>(null)
const gold = (n:number) => n.toLocaleString('en-US') + ' G'
export function SettlementSheet({result:r,preview,text,collapsed=false}: SettlementSheetProps) {
  const {running,skip}=usePresentation(1450)
  const discovery=useContext(DiscoveryContext)
  const resident={merchant:'상인',child:'아이',priest:'사제'}[r.residentId]
  const total = preview?.dayTotal
  const rumorAsset = r.recipeId !== 'generic'
    ? `obj-${r.recipeId}` as const
    : r.cards?.entity ? `card-${r.cards.entity}` as const : 'obj-generic'
  const firstDiscovery = discovery?.id===r.recipeId && r.recipeId!=='generic'
  const sign=(n:number)=>(n>0?'+':'')+n.toLocaleString('en-US')
  return <article className="rum-sheet" data-presenting={running} onClick={running?skip:undefined}>
    {running&&<button type="button" className="motion-skip settlement-skip" onClick={skip}>연출 건너뛰기</button>}
    <Paper shape="spread"/>
    <section className="ru-income">
      <small>제 {['','I','II','III','IV','V','VI','VII'][r.day]} 일 · 결산</small>
      <h2>오늘의 장부</h2>
      <div className="ru-speech"><div data-art={'resident-'+r.residentId}><SpeakingPortrait key={r.day} result={r} dialogue={text?.residentDialogue}/>{({merchant:'상인',child:'아이',priest:'사제'})[r.residentId]}</div>
      <q><Paper/><LedgerText value={text?.residentDialogue||''} limit={50}/></q></div>
      <h3>수익</h3>
      <div className="ru-lines">
        <div>지도 생산<hr/><b><AnimatedNumber value={r.productionIncome} from={0} format={sign} skip={!running}/></b></div>
        {r.instantIncome!==0&&<div>즉시 수익<hr/><b><AnimatedNumber value={r.instantIncome} from={0} format={sign} skip={!running}/></b></div>}
        <div>{resident} 보너스<hr/><b><AnimatedNumber value={r.residentBonus} from={0} format={sign} skip={!running}/></b></div>
      </div>
      <footer>오늘 수익 <b><AnimatedNumber value={r.totalIncome} from={0} format={sign} skip={!running}/> <em>G</em></b></footer>
    </section>
    <section className="ru-account">
      <div className="ru-risk" data-direction={r.riskDelta<0?"down":r.riskDelta>0?"up":"same"}><div><h3>마을의 의심</h3>{r.riskBefore} → <b><AnimatedNumber value={r.riskAfter} from={r.riskBefore} skip={!running}/></b> %</div>
      <div>{r.riskBreakdown.map((line,i)=><div key={i}>{line.source}<b>{sign(line.delta)}</b></div>)}</div></div>
      <div className="ru-scale"><span style={{width:"100%",transformOrigin:"left",transform:`scaleX(${r.riskAfter/100})`, "--risk-start":r.riskBefore/100,"--risk-end":r.riskAfter/100} as CSSProperties}/><small>85 — 붕괴 직전</small></div>
      <h3>금고</h3>
      <div className="ru-total">{r.goldBefore.toLocaleString('en-US')} <span>{sign(r.totalIncome)}</span> = <b><AnimatedNumber value={r.goldAfterIncome} from={r.goldBefore} format={v=>v.toLocaleString("en-US")} skip={!running}/></b> <em>G</em></div>
      {collapsed ? <div>오늘 수익은 지급됐습니다. 마을 붕괴로 납부를 생략합니다.</div> : <div data-short={r.goldAfterIncome < r.fee}>오늘 납부액 {gold(r.fee)}{r.goldAfterIncome < r.fee && " · " + gold(r.fee - r.goldAfterIncome) + " 부족"}</div>}
      <div className="entry-space">
        <div className="ru-entry" data-discovery={firstDiscovery}>
          <Paper/>
          <span className="ru-entry-art"><AssetImage asset={rumorAsset} fallback="rumor-note"/></span>
          <small>{firstDiscovery ? '수첩에 새로 적힘' : r.recipeId==='generic' ? '일반 소문' : '이번 소문'}</small>
          <strong>{text?.rumorTitle || recipes[r.recipeId]}</strong>
          {combination[r.recipeId].join(' · ')}{firstDiscovery && discovery ? ` — ${discovery.number} / 6` : ''}
        </div>
      </div>
      <div className="ru-event"><LedgerText value={text?.eventDescription||''} limit={60}/></div>
      <small><LedgerText value={text?.rumorText||''} limit={70}/></small>
      {total&&<small>예상 {('a' in total?[total.a,total.b]:[total]).map(t=>gold(t.income)+' · '+t.riskAfter+'%').join(' / ')}</small>}
    </section>
  </article>
}
export default SettlementSheet
import {Paper} from './Ornament'
import {combination} from './labels'

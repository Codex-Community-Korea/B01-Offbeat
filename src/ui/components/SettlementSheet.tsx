import {createContext,useContext} from 'react'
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
  const discovery=useContext(DiscoveryContext)
  const resident={merchant:'상인',child:'아이',priest:'사제'}[r.residentId]
  const total = preview?.dayTotal
  const rumorAsset = r.recipeId !== 'generic'
    ? `obj-${r.recipeId}` as const
    : r.cards?.entity ? `card-${r.cards.entity}` as const : 'obj-generic'
  const firstDiscovery = discovery?.id===r.recipeId && r.recipeId!=='generic'
  const sign=(n:number)=>(n>0?'+':'')+n.toLocaleString('en-US')
  return <article className="rum-sheet">
    <Paper shape="spread"/>
    <section className="ru-income">
      <small>제 {['','I','II','III','IV','V','VI','VII'][r.day]} 일 · 결산</small>
      <h2>오늘의 장부</h2>
      <div className="ru-speech"><div data-art={'resident-'+r.residentId}><SpeakingPortrait key={r.day} result={r} dialogue={text?.residentDialogue}/>{({merchant:'상인',child:'아이',priest:'사제'})[r.residentId]}</div>
      <q><Paper/><LedgerText value={text?.residentDialogue||''} limit={50}/></q></div>
      <h3>수익</h3>
      <div className="ru-lines">
        <div>지도 생산<hr/><b>{sign(r.productionIncome)}</b></div>
        {r.instantIncome!==0&&<div>즉시 수익<hr/><b>{sign(r.instantIncome)}</b></div>}
        <div>{resident} 보너스<hr/><b>{sign(r.residentBonus)}</b></div>
      </div>
      <footer>오늘 수익 <b>{sign(r.totalIncome)} <em>G</em></b></footer>
    </section>
    <section className="ru-account">
      <div className="ru-risk"><div><h3>마을의 의심</h3>{r.riskBefore} → <b>{r.riskAfter}</b> %</div>
      <div>{r.riskBreakdown.map((line,i)=><div key={i}>{line.source}<b>{sign(line.delta)}</b></div>)}</div></div>
      <div className="ru-scale"><span style={{width:r.riskAfter+'%'}}/><small>85 — 붕괴 직전</small></div>
      <h3>금고</h3>
      <div className="ru-total">{r.goldBefore.toLocaleString('en-US')} <span>{sign(r.totalIncome)}</span> = <b>{r.goldAfterIncome.toLocaleString('en-US')}</b> <em>G</em></div>
      {collapsed ? <div>오늘 수익은 지급됐습니다. 마을 붕괴로 납부를 생략합니다.</div> : <div data-short={r.goldAfterIncome < r.fee}>오늘 납부액 {gold(r.fee)}{r.goldAfterIncome < r.fee && " · " + gold(r.fee - r.goldAfterIncome) + " 부족"}</div>}
      <div className="entry-space">
        <div className="ru-entry">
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

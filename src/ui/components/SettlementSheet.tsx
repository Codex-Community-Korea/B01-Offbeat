import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { TurnResult, TurnPreview, TurnText, CardId } from '../preview/types.tmp'
import { recipes } from './labels'
export type SettlementSheetProps = { result:TurnResult & { cards?: { place: CardId; entity: CardId; property: CardId } }; collapsed?:boolean; preview?:TurnPreview; text?:TurnText }
const gold = (n:number) => n.toLocaleString('en-US') + ' G'
export function SettlementSheet({result:r,preview,text,collapsed=false}: SettlementSheetProps) {
  const total = preview?.dayTotal
  const rumorAsset = r.recipeId !== 'generic'
    ? `obj-${r.recipeId}` as const
    : r.cards?.entity ? `card-${r.cards.entity}` as const : 'obj-generic'
  const sign=(n:number)=>(n>0?'+':'')+n
  return <article className="rum-sheet">
    <Paper shape="spread"/>
    <section className="ru-income">
      <small>제 {['','I','II','III','IV','V','VI','VII'][r.day]} 일 · 결산</small>
      <h2>오늘의 장부</h2>
      <div className="ru-speech"><div data-art={'resident-'+r.residentId}><AssetImage asset={`resident-${r.residentId}`}/>{({merchant:'상인',child:'아이',priest:'사제'})[r.residentId]}</div>
      <q><Paper/>{text?.residentDialogue||'오늘 장부를 살펴볼까요?'}</q></div>
      <h3>수익</h3>
      <div className="ru-lines">{r.incomeBreakdown.map((line,i)=><div key={i}>{line.source}<hr/><b>{sign(line.amount)}</b></div>)}</div>
      <footer>{collapsed ? '미지급 수익' : '오늘 수익'} <b>{sign(r.totalIncome)} <em>G</em></b></footer>
    </section>
    <section className="ru-account">
      <div className="ru-risk"><div><h3>마을의 의심</h3>{r.riskBefore} → <b>{r.riskAfter}</b> %</div>
      <div>{r.riskBreakdown.map((line,i)=><div key={i}>{line.source}<b>{sign(line.delta)}</b></div>)}</div></div>
      <div className="ru-scale"><span style={{width:r.riskAfter+'%'}}/><small>85 — 붕괴 직전</small></div>
      <h3>금고</h3>
      <div className="ru-total">{r.goldBefore.toLocaleString('en-US')} <span>{collapsed ? '+0' : sign(r.totalIncome)}</span> = <b>{r.goldAfterIncome.toLocaleString('en-US')}</b> <em>G</em></div>
      {collapsed ? <div>마을 붕괴로 수익 지급과 납부가 취소됐습니다.</div> : <div>오늘 바칠 몫 {gold(r.fee)}</div>}
      <div className="ru-entry"><Paper/><span className="ru-entry-art"><AssetImage asset={rumorAsset} fallback="rumor-note"/></span><small>{r.recipeId === 'generic' ? '일반 소문' : '수첩에 기록된 소문'}</small><strong>{text?.rumorTitle||recipes[r.recipeId]}</strong>{combination[r.recipeId].join(' · ')}</div>
      <div className="ru-event">{text?.eventDescription || recipes[r.recipeId]+' 소문을 장부에 기록했습니다.'}</div>
      <small>{text?.rumorText || '오늘의 소문이 마을에 퍼졌습니다.'}</small>
      {total&&<small>예상 {('a' in total?[total.a,total.b]:[total]).map(t=>gold(t.income)+' · '+t.riskAfter+'%').join(' / ')}</small>}
    </section>
  </article>
}
export default SettlementSheet
import {Paper} from './Ornament'
import {combination} from './labels'

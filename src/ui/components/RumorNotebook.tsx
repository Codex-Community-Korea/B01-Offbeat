import TodayClue from './TodayClue'
import {LedgerText} from './LedgerText'
import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { RecipeId } from '../preview/types.tmp'
import { recipes } from './labels'
export type RumorNotebookProps = { discovered:{id:RecipeId;description:string}[]; clue:string; highlightId?:RecipeId }
export function RumorNotebook({discovered,clue,highlightId}: RumorNotebookProps) {
  return <article className="rum-book"><Paper shape="page"/>
    <strong>소문 수첩</strong><div>발견한 소문　<b>{discovered.length} / 6</b></div>
    <TodayClue clue={clue}/>
    {Array.from({length:6},(_,i)=>{
      const item=discovered[i]
      return <div className="ru-slip" key={i} data-new={Boolean(item&&item.id===highlightId)}><Paper/>{item?<>
        <span data-art={'obj-'+item.id}><AssetImage asset={`obj-${item.id}`}/></span><strong>{recipes[item.id]}</strong>
        <div>{combination[item.id].map(c=><i key={c}>{c}</i>)}</div>{notebookEffects[item.id]}
        <div className="note-description"><LedgerText value={item.description} limit={60}/></div></>:<b><i aria-hidden="true"/>???</b>}</div>
    })}
  </article>
}
export default RumorNotebook
import {combination,effects} from './labels'
import {Paper} from './Ornament'

const notebookEffects={...effects,sacred_well:'위험 −40%p/일',cursed_market:'즉시 600 G · 위험 +25%p',tree_of_time:'당일 지속 생산 수익 ×2 · 위험 +8%p'}

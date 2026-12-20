import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { RecipeId } from '../preview/types.tmp'
import { recipes } from './labels'
export type RumorNotebookProps = { discovered:{id:RecipeId;description:string}[]; clue:string }
export function RumorNotebook({discovered,clue}: RumorNotebookProps) {
  return <article className="rum-book"><Paper shape="page"/>
    <strong>소문 수첩</strong><div>발견한 소문　<b>{discovered.length} / 6</b></div>
    <div className="ru-clue">{clue || '오늘은 새로운 특수 소문이 없습니다.'}</div>
    {Array.from({length:6},(_,i)=>{
      const item=discovered[i]
      return <div className="ru-slip" key={i}><Paper/>{item?<>
        <span data-art={'obj-'+item.id}><AssetImage asset={`obj-${item.id}`}/></span><strong>{recipes[item.id]}</strong>
        <div>{combination[item.id].map(c=><i key={c}>{c}</i>)}</div>{effects[item.id]}
        <div title={item.description}>{item.description}</div></>:<b>◯　???</b>}</div>
    })}
  </article>
}
export default RumorNotebook
import {combination,effects} from './labels'
import {Paper} from './Ornament'

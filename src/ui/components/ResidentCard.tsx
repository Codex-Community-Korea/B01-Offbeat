import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { ResidentId } from '../preview/types.tmp'
export type ResidentCardProps = { id: ResidentId; state:'default'|'selected'|'disabled'; effectText:string; reason?:string; onSelect?:()=>void }
const names = {merchant:'상인',priest:'사제',child:'아이'}
export function ResidentCard({id,state,effectText,reason,onSelect}: ResidentCardProps) {
  return <button type="button" className="rum-resident" disabled={state==='disabled'} aria-pressed={state==='selected'} onClick={onSelect}>
    <Medal locked={state==='disabled'}/><span className="ru-portrait" data-art={'resident-'+id}>{state!=='disabled'&&<AssetImage asset={`resident-${id}`}/>}</span>
    <strong>{names[id]}</strong><small>{reason || effectText}</small>
    {reason&&<span className="ru-tip">{effectText}</span>}
  </button>
}
export default ResidentCard
import {Medal} from './Ornament'

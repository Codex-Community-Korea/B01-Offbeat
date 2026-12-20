import { useState } from 'react'
import { ResidentPortrait } from './ResidentPortrait'
import '../../styles/parts.css'
import type { ResidentId } from '../preview/types.tmp'
export type ResidentCardProps = { id: ResidentId; risk?:number; anticipating?:boolean; state:'default'|'selected'|'disabled'; effectText:string; reason?:string; onSelect?:()=>void }
const names = {merchant:'상인',priest:'사제',child:'아이'}
export function ResidentCard({id,state,risk=0,anticipating,effectText,reason,onSelect}: ResidentCardProps) {
  const [hovered, setHovered] = useState(false)
  return <button onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)} type="button" className="rum-resident" disabled={state==='disabled'} aria-pressed={state==='selected'} onClick={onSelect}>
    <Medal locked={state==='disabled'}/><span className="ru-portrait" data-art={'resident-'+id}>
      <ResidentPortrait id={id} risk={risk} disabled={state==='disabled'} selected={state==='selected'}
        hovered={hovered} anticipating={anticipating}/>
    </span>
    <strong>{names[id]}</strong><small>{reason || effectText}</small>
    {reason&&<span className="ru-tip">{effectText}</span>}
  </button>
}
export default ResidentCard
import {Medal} from './Ornament'

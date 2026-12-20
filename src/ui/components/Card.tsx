import type { PointerEvent } from 'react'
import AssetImage from './AssetImage'
import '../../styles/parts.css'
import type { CardId } from '../preview/types.tmp'
import { cards } from './labels'
export type CardProps = { id: CardId; state: 'default'|'selected'|'locked'; onSelect?: () => void }
import {detail} from './labels'
const labels={default:'기본',selected:'선택',locked:'잠김'}
export function Card({id,state,onSelect}:CardProps) {
  const place=['forest','mine','well','market','tower'].includes(id)
  const entity=['gold','monster','gem','water','ancient_tree'].includes(id)
  const kind=place?'장소 · PLACE':entity?'대상 · ENTITY':'속성 · PROPERTY'
  const outline=place?'M1 207V60C1 -19 143 -19 143 60V207Z':entity?'M16 1H128L143 16V192L128 207H16L1 192V16Z':'M1 1H143V207L72 191L1 207Z'
  function tilt(event:PointerEvent<HTMLButtonElement>){
    if(event.pointerType!=='mouse'||state==='locked')return
    const bounds=event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--card-rx',((.5-(event.clientY-bounds.top)/bounds.height)*6)+'deg')
    event.currentTarget.style.setProperty('--card-ry',(((event.clientX-bounds.left)/bounds.width-.5)*6)+'deg')
  }
  function resetTilt(event:PointerEvent<HTMLButtonElement>){
    event.currentTarget.style.removeProperty('--card-rx')
    event.currentTarget.style.removeProperty('--card-ry')
  }
  return <button className="rum-card" type="button" data-state={state} data-kind={kind} disabled={state==='locked'} aria-label={cards[id]+' '+labels[state]} aria-pressed={state==='selected'} onClick={onSelect} onPointerMove={tilt} onPointerLeave={resetTilt}>
    <svg className="ru-frame" aria-hidden viewBox="0 0 144 208">
      <path d={outline} fill="var(--paper-light)" stroke="var(--sepia)"/>
      <path d={outline} transform="translate(7 6) scale(.903 .94)" fill="none" stroke="currentColor"/>
      {place?<><path d="M9 196H135M62 1H82L78 12H66Z" fill="currentColor" stroke="currentColor" strokeWidth="2"/><circle cx="72" cy="6" r="2" fill="var(--paper-light)"/></>:
       entity?<g fill="var(--gold)"><path d="M57 1H87L82 11H62Z" fill="var(--blue)"/><circle cx="72" cy="6" r="2" fill="var(--paper-light)"/><path d="M1 16H16V1ZM128 1V16H143ZM1 192H16V207ZM128 207V192H143ZM40 198H104V199H40Z"/><circle cx="72" cy="68" r="62" fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray="2 4"/></g>:
       <path d="M0 0H144V5H0Z" fill="currentColor"/>}
    </svg>
    <span className="ru-art" data-art={'card-'+id}><AssetImage asset={`card-${id}`}/></span>
    {!place&&!entity&&<svg className="ru-gem" aria-hidden viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" fill="var(--wax)" stroke="var(--ink)"/><circle cx="14" cy="14" r="9" stroke="var(--terracotta)" strokeWidth="2" fill="none"/><path d="M14 9L19 14L14 19L9 14Z" fill="var(--gold-light)"/></svg>}
    <strong>{cards[id]}</strong><span className="ru-detail">{detail[id]}</span><small>{kind}</small>
    {state==='selected'&&<b className="ru-check">✓</b>}
    {state==='locked'&&<span className="ru-lock">잠김</span>}
  </button>
}
export default Card

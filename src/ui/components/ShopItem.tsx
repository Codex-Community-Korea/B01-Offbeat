import '../../styles/parts.css'
import type { UpgradeId } from '../preview/types.tmp'
export type ShopItemProps = { id:UpgradeId; state:'available'|'owned'|'sold'|'insufficient'; boughtToday?:boolean; reason?:string; onBuy?:()=>void }
const names = {golden_tongue:'황금 혀',echo:'메아리',oblivion:'망각'}
import {Paper} from './Ornament'
const info={golden_tongue:['상인 보너스 10% → 20%','게임당 1회',120],echo:['내일 지속 생산 ×2','하루 1회 · 게임당 2회',200],oblivion:['소문 하나 제거 · 위험 −10%p','하루 1회',150]}
export function ShopItem({id,state,reason,onBuy,boughtToday}:ShopItemProps){
  const [effect,limit,price]=info[id]
  return <button type="button" className="rum-shop" data-state={state} disabled={state!=='available'} onClick={onBuy}>
    <span data-art={'shop-'+id}><Emblem id={id}/></span>{(state==='owned'||state==='sold')&&<b>{state==='owned'?'보유 중':boughtToday?'오늘 구매함':'구매 불가'}</b>}
    <strong>{names[id]}</strong>{effect}<small>{limit}</small>
    <span className="ru-price"><Paper shape="tag"/>{price} <em>G</em></span>
    {state==='available'?<u>구매</u>:<span className="shop-reason">{reason||(state==="insufficient"?"구매하면 납부액이 부족합니다":"")}</span>}
  </button>
}
export default ShopItem

function Emblem({id}:{id:UpgradeId}){
  return <svg viewBox="0 0 160 160" aria-hidden="true" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="80" cy="80" r="73" stroke="var(--sepia)"/>
    <circle cx="80" cy="80" r="68" stroke="var(--ink)" strokeWidth="1" strokeDasharray="1 5"/>
    {id==='golden_tongue'?<>
      <path fill="var(--wax)" d="M28 67Q57 37 80 49Q98 37 132 67Q81 124 28 67Z"/>
      <path fill="var(--ink-dark)" d="M32 67Q80 57 128 67Q82 100 32 67Z"/>
      <path fill="var(--gold-light)" d="M56 75Q77 65 104 75L101 104C95 132 59 128 57 104Z"/>
      <path d="M80 74L79 96M61 94Q63 114 73 115M99 93L95 106M49 57L56 54M106 55L114 60"/>
    </>:id==='echo'?<>
      <path fill="var(--gold-light)" d="M34 80L70 56V104Z"/>
      <path d="M80 60Q100 80 80 100M91 48Q124 80 91 112M102 36Q148 80 102 124M75 67Q87 80 75 93M47 80L63 70V90Z"/>
    </>:<>
      <path fill="var(--paper-light)" d="M44 111Q47 82 59 67L63 76L65 58Q87 33 126 28L119 53L104 61L117 60L105 80L82 86L98 88Q78 106 44 111Z"/>
      <path d="M32 132Q63 84 114 41M55 101L56 84M65 90L73 60M76 78L93 52M61 96L83 91M80 73L105 64M93 60L111 52M52 127Q80 118 109 125"/>
    </>}
  </svg>
}

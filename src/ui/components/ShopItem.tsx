import '../../styles/parts.css'
import type { UpgradeId } from '../preview/types.tmp'
export type ShopItemProps = { id:UpgradeId; state:'available'|'owned'|'sold'|'insufficient'; boughtToday?:boolean; reason?:string; onBuy?:()=>void }
const names = {golden_tongue:'황금 혀',echo:'메아리',oblivion:'망각'}
import {Paper} from './Ornament'
const info={golden_tongue:['상인 보너스 10% → 20%','게임당 1회',120],echo:['내일 지속 생산 ×2','하루 1회 · 게임당 2회',200],oblivion:['소문 하나 제거 · 위험 −10%p','하루 1회',150]}
export function ShopItem({id,state,reason,onBuy,boughtToday}:ShopItemProps){
  const [effect,limit,price]=info[id]
  return <button type="button" className="rum-shop" data-state={state} disabled={state!=='available'} onClick={onBuy}>
    <span data-art={'shop-'+id}/>{(state==='owned'||state==='sold')&&<b>{state==='owned'?'보유 중':boughtToday?'오늘 구매함':'구매 불가'}</b>}
    <strong>{names[id]}</strong>{effect}<small>{limit}</small>
    <span className="ru-price"><Paper shape="tag"/>{price} <em>G</em></span>
    {state==='available'?<u>구매</u>:reason||({owned:'',sold:'',insufficient:'구매하면 납부액이 부족합니다'})[state]}
  </button>
}
export default ShopItem

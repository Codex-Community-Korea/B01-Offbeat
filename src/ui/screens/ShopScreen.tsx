import { useState, type ReactNode } from 'react'
import type { getShopView } from '../../game'
import ShopItem, { type ShopItemProps } from '../components/ShopItem'

type Props = {
  map?: ReactNode
  targets?: { id: string; title: string; createdDay: number }[]
  purchases?: ShopItemProps['id'][]
  gold: number
  risk: number
  fee: number
  items: ReturnType<typeof getShopView>
  purchaseMessage: string
  onBuy: (id: ShopItemProps['id'], target?: string) => void
  onContinue: () => void
}

export function ShopScreen({ map, targets = [], purchases = [], gold, risk, fee, items, purchaseMessage, onBuy, onContinue }: Props) {
  const [target, setTarget] = useState('')
  const active = targets.find(item => item.id === target) ?? targets[0]
  return (
    <main className="rum-table rum-market">
      <h1>상점</h1>
      {map}
      <p>보유 골드 {gold.toLocaleString('ko-KR')} G · 오늘 납부액 {fee} G · 위험도 {risk}%</p>
      <div className="shop-row" role="group" aria-label="구매할 아이템">
        {items.map((item) => (
          <ShopItem key={item.id} {...item} boughtToday={purchases.includes(item.id)} onBuy={() => onBuy(item.id, item.id === 'oblivion' ? active?.id : undefined)} />
        ))}
      </div>
      {active && <label>망각 대상 <select value={active.id} onChange={e => setTarget(e.target.value)}>
        {targets.map(r => <option key={r.id} value={r.id}>{r.createdDay}일차 · {r.title}</option>)}
      </select></label>}
      <p role="status">{purchaseMessage}</p>
      <button className="table-action" type="button" onClick={onContinue}>카드 보관으로</button>
    </main>
  )
}

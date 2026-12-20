import type { getShopView } from '../../app/mockGame'
import ShopItem, { type ShopItemProps } from '../components/ShopItem'

type Props = {
  gold: number
  risk: number
  fee: number
  items: ReturnType<typeof getShopView>
  purchaseMessage: string
  onBuy: (id: ShopItemProps['id']) => void
  onContinue: () => void
}

export function ShopScreen({ gold, risk, fee, items, purchaseMessage, onBuy, onContinue }: Props) {
  return (
    <main className="rum-table rum-market">
      <h1>상점</h1>
      <p>보유 골드 {gold.toLocaleString('ko-KR')} G · 오늘 납부액 {fee} G · 위험도 {risk}%</p>
      <div className="shop-row" role="group" aria-label="구매할 아이템">
        {items.map((item) => (
          <ShopItem key={item.id} {...item} onBuy={() => onBuy(item.id)} />
        ))}
      </div>
      <p role="status">{purchaseMessage}</p>
      <button className="table-action" type="button" onClick={onContinue}>카드 보관으로</button>
    </main>
  )
}

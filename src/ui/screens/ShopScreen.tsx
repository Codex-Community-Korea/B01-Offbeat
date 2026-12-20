import { useState, type ReactNode } from 'react'
import AssetImage from '../components/AssetImage'
import { AnimatedNumber } from "../components/Presentation"
import { Paper } from '../components/Ornament'
type PersistentRecipeId = 'golden_tree' | 'gold_eater' | 'infinite_crystal' | 'sacred_well'
import ShopItem, { type ShopItemProps } from '../components/ShopItem'

type Props = {
  map?: ReactNode
  targets?: { id: string; title: string; createdDay: number; recipeId?: PersistentRecipeId }[]
  purchases?: ShopItemProps['id'][]
  gold: number
  risk: number
  fee: number
  items: Pick<ShopItemProps, 'id' | 'state' | 'reason'>[]
  purchaseMessage: string
  onBuy: (id: ShopItemProps['id'], target?: string) => void
  onContinue: () => void
}

const removedEffect: Record<PersistentRecipeId, string> = {
  golden_tree: '매일 황금 생산과 위험 증가가 사라집니다.',
  gold_eater: '황금 포식자 무리, 증식 기록, 보석 변환 효과가 사라집니다.',
  infinite_crystal: '보석 판매 배율과 위험 증가가 사라집니다.',
  sacred_well: '매일 위험 감소 효과가 사라집니다.',
}

export function ShopScreen({ map, targets = [], purchases = [], gold, risk, fee, items, purchaseMessage, onBuy, onContinue }: Props) {
  const [target, setTarget] = useState('')
  const active = targets.find(item => item.id === target) ?? targets[0]
  const oblivion = items.find(item => item.id === 'oblivion')
  const format = (value: number) => value.toLocaleString('ko-KR')

  return (
    <main className="rum-table rum-market">
      {map}
      <header className="shop-header">
        <h1>상인의 좌판</h1>
        <dl className="shop-balances">
          <div><dt>보유 골드</dt><dd><AnimatedNumber value={gold} format={format}/> <em>G</em></dd></div>
          <div><dt>오늘 납부액</dt><dd>{format(fee)} <em>G</em></dd></div>
          <div><dt>마을의 의심</dt><dd><AnimatedNumber value={risk}/><em>%</em></dd></div>
        </dl>
      </header>
      <aside className="shop-merchant">
        <div className="shop-portrait"><AssetImage asset="resident-merchant"/></div>
        <strong>상인</strong>
      </aside>
      <section className="shop-stall" aria-label="상품">
        <div className="shop-row" role="group" aria-label="구매할 아이템">
          {items.map(item => (
            <ShopItem key={item.id} {...item} boughtToday={purchases.includes(item.id)}
              onBuy={() => onBuy(item.id, item.id === 'oblivion' ? active?.id : undefined)} />
          ))}
        </div>
        {active && <div className="shop-target">
          <Paper/>
          <label htmlFor="shop-target-select">망각 대상</label>
          <select id="shop-target-select" disabled={oblivion?.state !== 'available'} value={active.id}
            onChange={e => setTarget(e.target.value)}>
            {targets.map(r => <option key={r.id} value={r.id}>{r.createdDay}일차 · {r.title}</option>)}
          </select>
          <p>{active.recipeId ? removedEffect[active.recipeId] : '선택한 지속 소문과 효과가 사라집니다.'}</p>
        </div>}
        <p className="shop-feedback" role="status">{purchaseMessage}</p>
      </section>
      <button className="shop-continue" type="button" onClick={onContinue}>
        <Paper/><span className="shop-seal" aria-hidden="true">R</span>
        납부하러 가기
      </button>
    </main>
  )
}

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { defaultConfig, upgrades, type PersistentRecipeId, type UpgradeId } from '../../shared'
import { ResidentPortrait } from '../components/ResidentPortrait'
import { AnimatedNumber } from "../components/Presentation"
import { Paper } from '../components/Ornament'
import ShopItem, { type ShopItemProps } from '../components/ShopItem'

type Item = Pick<ShopItemProps, 'id' | 'state' | 'reason' | 'runLimitReached'> & {
  price: number
  goldAfterPurchase: number
}

type Props = {
  map?: ReactNode
  targets?: { id: string; title: string; createdDay: number; recipeId?: PersistentRecipeId }[]
  purchases?: UpgradeId[]
  gold: number
  risk: number
  fee: number
  items: Item[]
  purchaseMessage: string
  onBuy: (id: UpgradeId, target?: string) => void
  onContinue: () => void
  onReview?: () => void
}

const removedEffect: Record<PersistentRecipeId, string> = {
  golden_tree: '매일 황금 생산과 위험 증가가 사라집니다.',
  gold_eater: '황금 포식자 무리, 증식 기록, 보석 변환 효과가 사라집니다.',
  infinite_crystal: '보석 판매 배율과 위험 증가가 사라집니다.',
  sacred_well: '매일 위험 감소 효과가 사라집니다.',
}

const format = (value: number) => value.toLocaleString('ko-KR')

export function ShopScreen({ map, targets = [], purchases = [], gold, risk, fee, items, purchaseMessage, onBuy, onContinue, onReview }: Props) {
  const [selection, setSelection] = useState<{ id: UpgradeId; targetId?: string; attempted?: boolean }>()
  const submitting = useRef(false)
  const selected = items.find(item => item.id === selection?.id)
  const completed = selection?.attempted && selected && purchases.includes(selected.id)
  const isOblivion = selected?.id === 'oblivion'
  const target = isOblivion ? targets.find(rumor => rumor.id === selection?.targetId) : undefined
  const ready = selected?.state === 'available' && (!isOblivion || target !== undefined)
  const failure = selected && !completed
    ? selected.reason || (selection?.attempted ? '구매할 수 없습니다' : '')
    : ''

  // A click queues both the attempt and the game action. Unlock after that render, even on rejection.
  useEffect(() => {
    submitting.current = false
  }, [selection])

  function confirmPurchase() {
    if (!selection || !ready || completed || submitting.current) return
    submitting.current = true
    setSelection({ ...selection, attempted: true })
    onBuy(selection.id, target?.id)
  }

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
        <div className="shop-portrait">
          <ResidentPortrait id="merchant" risk={risk} talking={!!selected && !completed} selected={completed}/>
        </div>
        <strong>상인</strong>
      </aside>
      <section className="shop-stall" aria-label="상품">
        <div className="shop-row" role="group" aria-label="상품 선택">
          {items.map(({ id, state, reason, price, runLimitReached }) => (
            <ShopItem key={id} id={id} state={state} reason={reason} price={price}
              runLimitReached={runLimitReached} boughtToday={purchases.includes(id)} selected={id === selected?.id && !completed}
              onSelect={() => setSelection(id === selected?.id && !completed ? undefined : { id })} />
          ))}
        </div>
        {selected && !completed && <section className="shop-confirm" aria-label="구매 확인">
          <Paper/>
          <div className="shop-confirm-product">
            <h2>{upgrades[selected.id].name}</h2>
            <p>{upgrades[selected.id].description(defaultConfig)}</p>
          </div>
          <dl className="shop-confirm-amounts">
            <div><dt>가격</dt><dd>{format(selected.price)} G</dd></div>
            <div><dt>구매 후 잔액</dt><dd>{selected.state === 'available' ? `${format(selected.goldAfterPurchase)} G` : '—'}</dd></div>
          </dl>
          <button type="button" className="shop-confirm-buy" disabled={!ready} onClick={confirmPurchase}>
            {ready ? format(selected.price) + ' G로 구매' : '구매 불가'}
          </button>
          {isOblivion && targets.length > 0 && <div className="shop-target">
            <strong id="shop-target-label">망각 대상</strong>
            <div className="shop-target-options" role="group" aria-labelledby="shop-target-label">
              {targets.map(rumor => (
                <button key={rumor.id} type="button" aria-pressed={target?.id === rumor.id}
                  disabled={selected.state !== 'available'}
                  onClick={() => setSelection({ id: 'oblivion', targetId: target?.id === rumor.id ? undefined : rumor.id })}>
                  <small>{rumor.createdDay}일차</small> {rumor.title}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              {target
                ? (target.recipeId ? removedEffect[target.recipeId] : '선택한 지속 소문과 효과가 사라집니다.')
                : '제거할 소문을 선택하세요.'}
            </p>
          </div>}
        </section>}
      </section>
      <p className="shop-feedback" role="status">{failure}</p>
      <p className="shop-purchase-announcement" role="status">{purchaseMessage}</p>
      {onReview&&<button className="screen-secondary" type="button" onClick={onReview}>오늘 정산 보기</button>}
      <button className="shop-continue" type="button" onClick={onContinue}>
        <Paper/><span className="shop-seal" aria-hidden="true">R</span>
        납부하러 가기
      </button>
    </main>
  )
}

import { useRef, useState } from 'react'
import '../../styles/parts.css'
import '../../styles/shop.css'
import { defaultConfig, upgrades, type UpgradeId } from '../../shared'
import { Paper } from './Ornament'

export type ShopItemProps = {
  id: UpgradeId
  state: 'available' | 'owned' | 'sold' | 'insufficient'
  boughtToday?: boolean
  runLimitReached?: boolean
  price?: number
  reason?: string
  selected?: boolean
  onSelect?: () => void
}

const { upgrades: rules, residents: { merchant }, echoMultiplier, oblivionRisk } = defaultConfig
const percent = (value: number) => value.toLocaleString('ko-KR', { style: 'percent' })
const itemLabels = {
  golden_tongue: {
    effect: `이후 상인을 선택할 때마다 보너스 ${percent(merchant.bonusRate)} → ${percent(merchant.upgradedRate)}`,
    limit: `게임당 ${rules.golden_tongue.maxPerRun}회`,
  },
  echo: {
    effect: `다음 날 지속 생산 수익 ${echoMultiplier}배`,
    limit: `하루 ${rules.echo.maxPerDay}회 · 게임당 ${rules.echo.maxPerRun}회`,
  },
  oblivion: {
    effect: `구매 즉시 선택한 지속 소문 제거 및 위험도 감소 (${oblivionRisk}%p)`,
    limit: `하루 ${rules.oblivion.maxPerDay}회`,
  },
}

export function ShopItem({ id, state, price = rules[id].price, reason, onSelect, selected, boughtToday, runLimitReached }: ShopItemProps) {
  const [denial,setDenial]=useState(0)
  const lastClick=useRef(0)
  const item = itemLabels[id]
  const exhausted = state === 'owned' || (state === 'sold' && runLimitReached)
  const purchased = exhausted || (state === 'sold' && boughtToday)
  const available = state === 'available'
  const status = available ? (selected ? '선택됨' : '선택') : exhausted ? '구매 한도 도달' : purchased ? '오늘 구매 종료' : '구매 불가'
  const message = reason || (state === 'insufficient' ? '구매하면 오늘 납부액이 부족합니다' : '')
  function attempt(){
    if(state!=='available')setDenial(n=>n+1)
    const now=performance.now()
    if(lastClick.current&&now-lastClick.current<150)return
    lastClick.current=now
    onSelect?.()
  }
  return (
    <button type="button" className="rum-shop" data-state={state} data-purchased={purchased} data-bought-today={Boolean(boughtToday)}
      aria-pressed={selected} disabled={!available && !onSelect} onClick={attempt}>
      <span className="shop-emblem" data-art={'shop-' + id}><Emblem id={id}/></span>
      <strong>{upgrades[id].name}</strong>
      <span className="shop-effect">{item.effect}</span>
      <small className="shop-limit">{item.limit}</small>
      <span className="ru-price"><Paper shape="tag"/>{price.toLocaleString('ko-KR')} <em>G</em></span>
      <span className="shop-purchase">{status}</span>
      <span className="shop-reason" key={denial} data-denied={denial>0} aria-live="polite">{state !== 'available' && message}</span>
      {!available && !purchased && !boughtToday && <ShopLock/>}
      {boughtToday && <span className="shop-purchase-stamp">구매 완료</span>}
    </button>
  )
}

export default ShopItem

function ShopLock() {
  return (
    <svg className="shop-lock" aria-hidden="true" viewBox="0 0 64 76"
      stroke="var(--ink-dark)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path fill="var(--sepia)" d="M12 34V23a20 20 0 0 1 40 0v11H42V23a10 10 0 0 0-20 0v11Z"/>
      <path fill="none" stroke="var(--paper-light)" strokeWidth="2" d="M16 26v-4A16 16 0 0 1 36 7"/>
      <path fill="var(--gold)" d="M5 30Q32 23 59 30v30L48 70l-16 4-16-4L5 60Z"/>
      <path fill="var(--gold-light)" strokeWidth="1.5" d="M10 34Q32 28 54 34v23l-9 9-13 3-13-3-9-9Z"/>
      <path fill="var(--ink-dark)" stroke="none" d="M29 51a7 7 0 1 1 6 0l2 11H27Z"/>
      <path fill="none" strokeWidth="1.5" d="m14 39 4-4m-4 9 9-9m18 28 9-9m-4 9 5-5"/>
      <g fill="var(--ink)" strokeWidth="1">
        <circle cx="16" cy="53" r="2.5"/><circle cx="48" cy="41" r="2.5"/>
      </g>
    </svg>
  )
}

function Emblem({id}:{id:UpgradeId}){
  return <svg viewBox="0 0 160 160" aria-hidden="true" fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="80" cy="80" r="73" stroke="var(--sepia)"/>
    <circle cx="80" cy="80" r="68" stroke="var(--ink)" strokeWidth="1" strokeDasharray="1 5"/>
    {id==='golden_tongue'?<>
      <g className="shop-lips">
        <path fill="var(--wax)" d="M28 67Q57 37 80 49Q98 37 132 67Q81 124 28 67Z"/>
        <path fill="var(--ink-dark)" d="M32 67Q80 57 128 67Q82 100 32 67Z"/>
        <path d="M49 57L56 54M106 55L114 60"/>
      </g>
      <g className="shop-tongue">
        <path fill="var(--gold-light)" d="M56 75Q77 65 104 75L101 104C95 132 59 128 57 104Z"/>
        <path d="M80 74L79 96M61 94Q63 114 73 115M99 93L95 106"/>
        <path className="shop-glint" opacity="0" fill="#fff9d6" stroke="var(--gold)" strokeWidth="1"
          d="M96 76Q97 89 108 90Q97 91 96 104Q95 91 84 90Q95 89 96 76Z"/>
      </g>
    </>:id==='echo'?<>
      <path fill="var(--gold-light)" d="M34 80L70 56V104Z"/>
      <path d="M47 80L63 70V90Z"/>
      <g className="shop-waves">
        <path d="M75 67Q87 80 75 93"/>
        <path d="M80 60Q100 80 80 100"/>
        <path d="M91 48Q124 80 91 112"/>
        <path d="M102 36Q148 80 102 124"/>
      </g>
    </>:<>
      <path className="shop-ink" pathLength="1" d="M52 127Q80 118 109 125"/>
      <g className="shop-quill">
        <path fill="var(--paper-light)" d="M44 111Q47 82 59 67L63 76L65 58Q87 33 126 28L119 53L104 61L117 60L105 80L82 86L98 88Q78 106 44 111Z"/>
        <path d="M32 132Q63 84 114 41M55 101L56 84M65 90L73 60M76 78L93 52M61 96L83 91M80 73L105 64M93 60L111 52"/>
      </g>
    </>}
  </svg>
}

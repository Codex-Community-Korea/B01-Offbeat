import KeepPanel from '../ui/components/KeepPanel'
import SettlementSheet from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { TitleScreen } from '../ui/screens/TitleScreen'
import { useGameStore } from './gameStore'
import { finalDay, getHandView, getLastPurchase, getResidentViews, getShopView } from './mockGame'

export function App() {
  const [state, dispatch] = useGameStore()

  switch (state.phase) {
    case 'title':
      return <TitleScreen onStart={() => dispatch({ type: 'START' })} />
    case 'settlement':
      return (
        <main className="rum-table settlement">
          <h1>{state.combination}</h1>
          <SettlementSheet result={state.result} />
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'OPEN_SHOP' })}>
            {state.risk >= 100 ? '결과 보기' : state.result.day === finalDay ? '납부로' : '상점으로'}
          </button>
        </main>
      )
    case 'shop':
      return (
        <ShopScreen
          gold={state.gold}
          risk={state.risk}
          fee={state.result.fee}
          items={getShopView(state)}
          purchaseMessage={getLastPurchase(state)}
          onBuy={(id) => dispatch({ type: 'BUY', id })}
          onContinue={() => dispatch({ type: 'GO_KEEP' })}
        />
      )
    case 'keep':
      return (
        <main className="rum-table">
          <h1>카드 한 장 보관</h1>
          <KeepPanel cards={state.unused} keptId={state.keptId}
            onKeep={(id) => dispatch({ type: 'KEEP_CARD', id })}
          />
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'GO_PAY' })}>
            {state.keptId ? '보관하고 납부로' : '보관 없이 납부로'}
          </button>
        </main>
      )
    case 'payment':
      return (
        <main className="rum-table">
          <h1>{state.result.day}일차 납부</h1>
          <p>보유 골드 {state.gold.toLocaleString('ko-KR')} G · 납부액 {state.result.fee.toLocaleString('ko-KR')} G</p>
          {state.gold < state.result.fee && <p>납부액이 부족해 여기서 게임이 끝납니다.</p>}
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'PAY' })}>
            {state.gold < state.result.fee ? '결과 보기' : state.result.day === finalDay ? '납부하고 탈출하기' : '납부하고 다음 날로'}
          </button>
        </main>
      )
    case 'ending':
      return (
        <main className="rum-table">
          <h1>{state.reason === 'complete' ? '마을에서 탈출했습니다' : state.reason === 'collapse' ? '마을이 무너졌습니다' : '납부액이 부족합니다'}</h1>
          <p>{state.day}일차 · 남은 골드 {state.gold.toLocaleString('ko-KR')} G</p>
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'RESTART' })}>
            시작 화면으로
          </button>
        </main>
      )
    case 'select':
      return (
        <SelectScreen
          day={state.day}
          hand={getHandView(state)}
          onConfirm={() => dispatch({ type: 'CONFIRM', roll: Math.random() })}
          residents={getResidentViews(state)}
          onSelectResident={(id) => dispatch({ type: 'SELECT_RESIDENT', id })}
          onSelectCard={(id) => dispatch({ type: 'SELECT_CARD', id })}
          onRestart={() => dispatch({ type: 'RESTART' })}
        />
      )
  }
}

import SettlementSheet from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { TitleScreen } from '../ui/screens/TitleScreen'
import { useGameStore } from './gameStore'
import { getHandView, getLastPurchase, getResidentViews, getShopView } from './mockGame'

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
            상점으로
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
          onRestart={() => dispatch({ type: 'RESTART' })}
        />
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

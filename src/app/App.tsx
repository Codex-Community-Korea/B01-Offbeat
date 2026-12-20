import { EndingReport } from './EndingReport'
import { MapPanel, mapView } from './MapPanel'
import KeepPanel from '../ui/components/KeepPanel'
import SettlementSheet from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { GameMenu } from './GameMenu'
import { newRun, useGameStore } from './gameStore'
import { computeTurn, getFee, getKeepView, getShopView, previewTurn } from '../game'
import { defaultConfig as config, cards, upgrades, cardIds } from '../shared'
import { useClueText } from '../ai/useClueText'
import { selectProps } from './gameViews'
import Card from '../ui/components/Card'
import VillageMap from '../ui/components/VillageMap'
import { PaymentView } from '../ui/components/LedgerViews'

export function App() {
  const { state, dispatch, text, startDiscovered, notebook } = useGameStore()

  const clue = useClueText(state)?.clueText ?? ''
  const result = state.history.at(-1)!
  const finalDay = config.totalDays
  const last = state.shopPurchases.at(-1)
  const skip = state.day === finalDay && config.skipDay7Shop
  const preview = state.phase === 'select' ? previewTurn(state, config) : null
  // The existing read-only engine returns the exact post-settlement gold, including collapse.
  const outcomes = preview
    ? (state.residentId === 'child' ? ['gold', 'risk'] as const : [null]).flatMap(outcome => {
        const computed = computeTurn(state, config, outcome)
        return computed ? [computed.result] : []
      })
    : []

  const restart = () => dispatch({ type: 'RESTART', ...newRun() })

  function renderPhase() {
    switch (state.phase) {
      case 'resolving':
        return <main className="rum-table"><h1 role="status">마을에 소문이 퍼지고 있습니다…</h1></main>
      case 'title':
        return null
      case 'settlement':
        return (
          <main className="rum-table settlement">
            <h1>{Object.values(result.cards).map(id => cards[id].name).join(' · ')}</h1>
            <MapPanel state={state} />
            <SettlementSheet collapsed={state.risk >= config.collapseRisk} result={result} text={text ?? undefined} />
            <button className="table-action" type="button" onClick={() => dispatch({ type: skip ? 'SKIP_SHOP' : 'OPEN_SHOP' })}>
              {state.risk >= config.collapseRisk ? '결과 보기' : skip ? '납부로' : '상점으로'}
            </button>
          </main>
        )
      case 'shop':
        return (
          <ShopScreen
            map={<MapPanel state={state} />}
            gold={state.gold}
            risk={state.risk}
            fee={result.fee}
            items={getShopView(state, config)}
            purchaseMessage={last ? upgrades[last].name + ' 구매 완료' : ''}
            purchases={state.shopPurchases}
            targets={state.activeRumors}
            onBuy={(id, targetRumorId) => dispatch({ type: 'BUY', id, targetRumorId })}
            onContinue={() => dispatch({ type: 'GO_KEEP' })}
          />
        )
      case 'keep':
        return (
          <main className="rum-table rum-keep-screen">
            <h1>카드 한 장 보관</h1>
            <p className="keep-instructions">
              사용하지 않은 카드 중 한 장을 내일의 손패로 가져갈 수 있습니다.<br />
              다음에 만들고 싶은 소문을 생각하며 선택하세요.
            </p>
            <KeepPanel {...getKeepView(state, config)}
              onKeep={(id) => dispatch({ type: 'KEEP_CARD', id })}
            />
            <button className="table-action" type="button" onClick={() => dispatch({ type: 'GO_PAY' })}>
              {state.storedCard ? '선택한 카드 보관하고 납부하기' : '보관 없이 납부하기'}
            </button>
          </main>
        )
      case 'payment':
        return (
          <PaymentView day={result.day} fees={config.fees} fee={result.fee} gold={state.gold}
            remaining={Math.max(0, state.gold - result.fee)}
            shortage={Math.max(0, result.fee - state.gold)}
            keptName={state.storedCard ? cards[state.storedCard].name : undefined}
            keptCard={state.storedCard && <div inert><Card id={state.storedCard} state="kept" /></div>}
            onPay={() => dispatch({ type: 'PAY' })} />
        )
      case 'ending':
        return <EndingReport state={state} initial={startDiscovered} onRestart={restart} />
      case 'select':
        return (
          <SelectScreen
            day={state.day}
            {...selectProps(state)}
            gold={state.gold}
            risk={state.risk}
            fee={getFee(state, config)}
            collapseRisk={config.collapseRisk}
            clue={clue}
            preview={preview}
            outcomes={outcomes}
            bannedPlace={state.bannedPlaceToday}
            map={<VillageMap {...mapView(state)}
              selectedPlace={cardIds.place.find(id => id === state.selection.place)}
              availablePlaces={cardIds.place.filter(id => state.hand.includes(id) && id !== state.bannedPlaceToday)}
              onSelectPlace={id => {
                if (state.selection.place !== id) dispatch({ type: 'SELECT_CARD', id })
              }}/> }
            onConfirm={() => dispatch({ type: 'CONFIRM' })}
            onSelectResident={(id) => dispatch({ type: 'SELECT_RESIDENT', id })}
            onSelectCard={(id) => dispatch({ type: 'SELECT_CARD', id })}
          />
        )
    }
  }

  return (
    <GameMenu phase={state.phase} day={state.day} notebook={notebook} clue={clue}
      onStart={() => dispatch({ type: 'START' })} onRestart={restart}>
      {renderPhase()}
    </GameMenu>
  )
}

import { useGameSfx } from './useGameSfx'
import { ResidentPortrait } from '../ui/components/ResidentPortrait'
import { EndingReport } from './EndingReport'
import { MapPanel, mapView } from './MapPanel'
import { KeepScreen } from '../ui/screens/KeepScreen'
import SettlementSheet, { DiscoveryContext } from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { GameMenu } from './GameMenu'
import { newRun, useGameStore } from './gameStore'
import { computeTurn, getFee, getGoldAfterPurchase, getKeepView, getShopView, previewTurn } from '../game'
import { defaultConfig as config, cards, upgrades, cardIds, type PlaceId } from '../shared'
import { useClueText } from '../ai/useClueText'
import { selectProps } from './gameViews'
import Card from '../ui/components/Card'
import VillageMap from '../ui/components/VillageMap'
import { PaymentView } from '../ui/components/LedgerViews'

export function App() {
  const { state, dispatch, text, startDiscovered, notebook } = useGameStore()
  const { playCombination, ...sound } = useGameSfx(state)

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
        return <main className="rum-table"><h1 role="status">
          <span style={{display:'inline-block', width:88, height:102, verticalAlign:'middle'}}>
            <ResidentPortrait id={result.residentId} risk={result.riskBefore} anticipating/>
          </span> 마을에 소문이 퍼지고 있습니다…</h1></main>
      case 'title':
        return null
      case 'settlement':
        return (
          <main className="rum-table settlement">
            <h1>{Object.values(result.cards).map(id => cards[id].name).join(' · ')}</h1>
            <MapPanel state={state} />
            <DiscoveryContext.Provider value={result.firstDiscovery ? { id: result.recipeId, number: notebook.length } : null}>
              <SettlementSheet collapsed={state.risk >= config.collapseRisk} result={result} text={text ?? undefined} />
            </DiscoveryContext.Provider>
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
            items={getShopView(state, config).map(item => ({
              ...item,
              price: config.upgrades[item.id].price,
              goldAfterPurchase: getGoldAfterPurchase(state, item.id, config),
            }))}
            purchaseMessage={last ? upgrades[last].name + ' 구매 완료' : ''}
            purchases={state.shopPurchases}
            targets={state.activeRumors}
            onBuy={(id, targetRumorId) => dispatch({ type: 'BUY', id, targetRumorId })}
            onContinue={() => dispatch({ type: 'GO_KEEP' })}
          />
        )
      case 'keep':
        return (
          <KeepScreen {...getKeepView(state, config)}
            onKeep={id => dispatch({ type: 'KEEP_CARD', id })}
            onContinue={() => dispatch({ type: 'GO_PAY' })}
          />
        )
      case 'payment':
        return (
          <PaymentView day={result.day} fees={config.fees} fee={result.fee} gold={state.gold}
            remaining={Math.max(0, state.gold - result.fee)}
            shortage={Math.max(0, result.fee - state.gold)}
            keptName={state.storedCard ? cards[state.storedCard].name : undefined}
            keptCard={state.storedCard && <div inert><Card id={state.storedCard} state="default" /></div>}
            onPay={() => dispatch({ type: 'PAY' })} />
        )
      case 'ending':
        return <EndingReport state={state} initial={startDiscovered} onRestart={restart} />
      case 'select': {
        const choosePlace = (id: PlaceId) => {
          if (state.selection.place !== id) dispatch({ type: 'SELECT_CARD', id })
        }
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
            map={<>
              <VillageMap {...mapView(state)}
                selectedPlace={cardIds.place.find(id => id === state.selection.place)}
                availablePlaces={cardIds.place.filter(id => state.hand.includes(id) && id !== state.bannedPlaceToday)}
                onSelectPlace={choosePlace}/>
              <MapPanel state={state} choose={choosePlace}/>
            </>}
            onConfirm={() => { playCombination(); dispatch({ type: 'CONFIRM' }) }}
            onSelectResident={(id) => dispatch({ type: 'SELECT_RESIDENT', id })}
            onSelectCard={(id) => dispatch({ type: 'SELECT_CARD', id })}
          />
        )
      }
    }
  }

  return (
    <GameMenu risk={state.risk} sound={sound} phase={state.phase} day={state.day} notebook={notebook} clue={clue}
      onStart={() => dispatch({ type: 'START' })} onRestart={restart}>
      {renderPhase()}
    </GameMenu>
  )
}

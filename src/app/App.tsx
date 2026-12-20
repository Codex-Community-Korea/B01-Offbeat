import { useGameSfx } from './useGameSfx'
import { ResidentPortrait } from '../ui/components/ResidentPortrait'
import { useCallback, useState } from 'react'
import { EndingReport } from './EndingReport'
import { MapPanel, mapView } from './MapPanel'
import SettlementSheet, { DiscoveryContext } from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { GameMenu } from './GameMenu'
import { newRun, useGameStore } from './gameStore'
import { computeTurn, getFee, getGoldAfterPurchase, getShopView, previewTurn } from '../game'
import { defaultConfig as config, cards, upgrades, cardIds, type GameState, type PlaceId } from '../shared'
import { useClueText } from '../ai/useClueText'
import { selectProps } from './gameViews'
import VillageMap from '../ui/components/VillageMap'
import { PaymentView } from '../ui/components/LedgerViews'
import { Modal } from '../ui/components/Modal'

export function App() {
  const { state, dispatch, text, startDiscovered, notebook } = useGameStore()

  const [selectionSnapshot, setSelectionSnapshot] = useState<GameState | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const finishReveal = useCallback(() => setSelectionSnapshot(null), [])
  const realizing = state.phase === 'settlement' && selectionSnapshot?.runId === state.runId && selectionSnapshot.day === state.day
  const { playCombination, ...sound } = useGameSfx(state, realizing)
  const selectionState = realizing ? selectionSnapshot : state
  const dayKey = state.runId + ':' + state.day

  const clue = useClueText(state)?.clueText ?? ''
  const result = state.history.at(-1)!
  const finalDay = config.totalDays
  const last = state.shopPurchases.at(-1)
  const skip = state.day === finalDay && config.skipDay7Shop
  const preview = selectionState.phase === 'select' ? previewTurn(selectionState, config) : null
  // The existing read-only engine returns the exact post-settlement gold, including collapse.
  const outcomes = preview
    ? (selectionState.residentId === 'child' ? ['gold', 'risk'] as const : [null]).flatMap(outcome => {
        const computed = computeTurn(selectionState, config, outcome)
        return computed ? [computed.result] : []
      })
    : []

  const restart = () => {
    finishReveal()
    setReviewOpen(false)
    dispatch({ type: 'RESTART', ...newRun() })
  }
  const reviewSettlement = () => setReviewOpen(true)

  function renderSelect() {
    return <SelectScreen
      day={state.day}
      dealKey={dayKey}
      {...selectProps(selectionState)}
      gold={selectionState.gold}
      risk={selectionState.risk}
      fee={getFee(selectionState, config)}
      collapseRisk={config.collapseRisk}
      clue={clue}
      preview={preview}
      outcomes={outcomes}
      bannedPlace={selectionState.bannedPlaceToday}
      realizing={realizing}
      onRevealDone={finishReveal}
      map={<><VillageMap {...mapView(state)} risk={state.risk} showIncome={realizing}
        revealPlace={realizing ? cardIds.place.find(id => id === result.cards.place) : undefined}
        selectedPlace={cardIds.place.find(id => id === selectionState.selection.place)}
        availablePlaces={cardIds.place.filter(id => selectionState.hand.includes(id) && id !== selectionState.bannedPlaceToday)}
        onSelectPlace={id => {
          if (!realizing && state.selection.place !== id) dispatch({ type: 'SELECT_CARD', id })
        }}/><MapPanel state={state} choose={realizing?undefined:(id:PlaceId)=>{
          if(state.selection.place!==id)dispatch({type:'SELECT_CARD',id})
        }}/></>}
      onConfirm={() => {
        if (state.phase !== 'select') return
        playCombination()
        setSelectionSnapshot(state)
        dispatch({ type: 'CONFIRM' })
      }}
      onSelectResident={id => dispatch({ type: 'SELECT_RESIDENT', id })}
      onSelectCard={id => dispatch({ type: 'SELECT_CARD', id })}
    />
  }

  function renderPhase() {
    if (realizing) return renderSelect()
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
              runLimitReached: item.id === 'echo' && config.upgrades.echo.maxPerRun !== undefined
                && state.echoBought >= config.upgrades.echo.maxPerRun,
              price: config.upgrades[item.id].price,
              goldAfterPurchase: getGoldAfterPurchase(state, item.id, config),
            }))}
            purchaseMessage={last ? upgrades[last].name + ' 구매 완료' : ''}
            purchases={state.shopPurchases}
            targets={state.activeRumors}
            onBuy={(id, targetRumorId) => dispatch({ type: 'BUY', id, targetRumorId })}
            onReview={reviewSettlement}
            onContinue={() => dispatch({ type: 'GO_PAY' })}
          />
        )
      case 'payment':
        return (
          <PaymentView day={result.day} fees={config.fees} fee={result.fee} gold={state.gold}
            remaining={Math.max(0, state.gold - result.fee)}
            shortage={Math.max(0, result.fee - state.gold)}
            backLabel={skip ? '오늘 정산 보기' : '← 상점으로'}
            onBack={skip ? reviewSettlement : () => dispatch({ type: 'BACK_TO_SHOP' })}
            onPay={() => dispatch({ type: 'PAY' })} />
        )
      case 'ending':
        return <EndingReport state={state} initial={startDiscovered} onRestart={restart} onReview={reviewSettlement} />
      case 'select': return renderSelect()
    }
  }

  return (
    <GameMenu risk={state.risk} sound={sound} phase={realizing ? 'select' : state.phase} day={state.day} dayKey={dayKey} notebook={notebook} clue={clue}
      onStart={() => dispatch({ type: 'START' })} onRestart={restart}>
      {renderPhase()}
      <Modal open={reviewOpen && !!result} onClose={() => setReviewOpen(false)} label="정산 내역">
        {reviewOpen && result && <div className="settlement-review">
          <h2>{result.day}일차 정산 내역</h2>
          <p>{Object.values(result.cards).map(id => cards[id].name).join(' · ')}</p>
          <dl>
            {result.incomeBreakdown.map(({ source, amount }, index) => (
              <div key={index}><dt>{source}</dt><dd>{amount.toLocaleString('ko-KR')} G</dd></div>
            ))}
            <div><dt>오늘 수익</dt><dd>{result.totalIncome.toLocaleString('ko-KR')} G</dd></div>
            <div><dt>정산 직후 금고</dt><dd>{result.goldAfterIncome.toLocaleString('ko-KR')} G</dd></div>
            <div><dt>정산 후 위험도</dt><dd>{result.riskAfter}%</dd></div>
            {result.riskAfter < config.collapseRisk &&
              <div><dt>오늘 납부액</dt><dd>{result.fee.toLocaleString('ko-KR')} G</dd></div>}
          </dl>
        </div>}
      </Modal>
    </GameMenu>
  )
}

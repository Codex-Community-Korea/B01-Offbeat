import { EndingReport } from './EndingReport'
import { MapPanel } from './MapPanel'
import KeepPanel from '../ui/components/KeepPanel'
import SettlementSheet, { DiscoveryContext } from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { GameMenu } from './GameMenu'
import { newRun, useGameStore } from './gameStore'
import { getKeepView, getShopView, previewTurn } from '../game'
import { defaultConfig as config, cards, upgrades } from '../shared'
import { useClueText } from '../ai/useClueText'
import { selectProps } from './gameViews'
import Card from '../ui/components/Card'
import { PaymentView } from '../ui/components/LedgerViews'

export function App() {
  const { state, dispatch, text, startDiscovered, notebook } = useGameStore()

  const clue = useClueText(state)?.clueText ?? ''
  const result = state.history.at(-1)!
  const finalDay = config.totalDays
  const last = state.shopPurchases.at(-1)
  const skip = state.day === finalDay && config.skipDay7Shop
  const preview = state.phase === 'select' ? previewTurn(state, config) : null
  const total = preview?.dayTotal
  const outcomes = total ? ('a' in total ? [total.a, total.b] : [total]) : []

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
          <main className="rum-table">
            <h1>카드 한 장 보관</h1>
            <KeepPanel {...getKeepView(state, config)}
              onKeep={(id) => dispatch({ type: 'KEEP_CARD', id: state.storedCard === id ? null : id })}
            />
            <button className="table-action" type="button" onClick={() => dispatch({ type: 'GO_PAY' })}>
              {state.storedCard ? '보관하고 납부로' : '보관 없이 납부로'}
            </button>
          </main>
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
      case 'select':
        return (
          <SelectScreen
            day={state.day}
            {...selectProps(state)}
            info={<>
              <MapPanel state={state} choose={id => dispatch({ type: 'SELECT_CARD', id })} />
              <div className="day-info">{state.gold} G · 위험도 {state.risk}% · <span aria-live="polite" aria-atomic="true"><strong>오늘의 단서</strong> {clue}</span></div>
              <div className="day-info">{outcomes.length
                ? outcomes.map(o => '예상 수익 ' + o.income + ' G · 위험도 ' + o.riskAfter + '%').join(' 또는 ')
                : '장소, 대상, 속성을 하나씩 고른 후 주민을 선택하세요.'}</div>
            </>}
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

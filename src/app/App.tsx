import { EndingReport } from './EndingReport'
import { MapPanel } from './MapPanel'
import KeepPanel from '../ui/components/KeepPanel'
import SettlementSheet from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { ShopScreen } from '../ui/screens/ShopScreen'
import { TitleScreen } from '../ui/screens/TitleScreen'
import { newRun, useGameStore } from './gameStore'
import { getKeepView, getShopView, previewTurn } from '../game'
import { defaultConfig as config, cards, upgrades } from '../shared'
import { useClueText } from '../ai/useClueText'
import { selectProps } from './gameViews'
import RumorNotebook from '../ui/components/RumorNotebook'
import { useRef } from 'react'

export function App() {
  const { state, dispatch, text, startDiscovered } = useGameStore()

  const book = useRef<HTMLDialogElement>(null)
  const clue = useClueText(state)?.clueText ?? ''
  const result = state.history.at(-1)!
  const finalDay = config.totalDays
  const last = state.shopPurchases.at(-1)
  const skip = state.day === finalDay && config.skipDay7Shop
  const preview = state.phase === 'select' ? previewTurn(state, config) : null
  const total = preview?.dayTotal
  const outcomes = total ? ('a' in total ? [total.a, total.b] : [total]) : []

  switch (state.phase) {
    case 'resolving':
      return <main className="rum-table"><h1 role="status">마을에 소문이 퍼지고 있습니다…</h1></main>
    case 'title':
      return <TitleScreen onStart={() => dispatch({ type: 'START' })} />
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
        <main className="rum-table">
          <h1>카드 한 장 보관</h1>
          <KeepPanel {...getKeepView(state, config)}
            onKeep={(id) => dispatch({ type: 'KEEP_CARD', id })}
          />
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'GO_PAY' })}>
            {state.storedCard ? '보관하고 납부로' : '보관 없이 납부로'}
          </button>
        </main>
      )
    case 'payment':
      return (
        <main className="rum-table">
          <h1>{result.day}일차 납부</h1>
          <p>보유 골드 {state.gold.toLocaleString('ko-KR')} G · 납부액 {result.fee.toLocaleString('ko-KR')} G</p>
          {state.gold < result.fee && <p>납부액이 부족해 여기서 게임이 끝납니다.</p>}
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'PAY' })}>
            {state.gold < result.fee ? '결과 보기' : result.day === finalDay ? '납부하고 탈출하기' : '납부하고 다음 날로'}
          </button>
        </main>
      )
    case 'ending':
      return (
        <main className="rum-table">
          <EndingReport state={state} initial={startDiscovered} />
          <button className="table-action" type="button" onClick={() => dispatch({ type: 'RESTART', ...newRun() })}>
            시작 화면으로
          </button>
        </main>
      )
    case 'select':
      return (
        <SelectScreen
          day={state.day}
          {...selectProps(state)}
          info={<>
            <MapPanel state={state} choose={id => dispatch({ type: 'SELECT_CARD', id })} />
            <div className="day-info">{state.gold} G · 위험도 {state.risk}% · {clue}</div>
            <button className="table-action notebook-open" type="button" onClick={() => book.current?.showModal()}>소문 수첩</button>
            <dialog ref={book} aria-label="소문 수첩">
              <RumorNotebook discovered={state.discoveredRecipes} clue={clue} />
              <form method="dialog"><button className="table-action">닫기</button></form>
            </dialog>
            <div className="day-info">{outcomes.length
              ? outcomes.map(o => '예상 수익 ' + o.income + ' G · 위험도 ' + o.riskAfter + '%').join(' 또는 ')
              : '장소, 대상, 속성을 하나씩 고른 후 주민을 선택하세요.'}</div>
          </>}
          onConfirm={() => dispatch({ type: 'CONFIRM' })}

          onSelectResident={(id) => dispatch({ type: 'SELECT_RESIDENT', id })}
          onSelectCard={(id) => dispatch({ type: 'SELECT_CARD', id })}
          onRestart={() => dispatch({ type: 'RESTART', ...newRun() })}
        />
      )
  }
}

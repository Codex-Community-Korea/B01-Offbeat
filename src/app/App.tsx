import SettlementSheet from '../ui/components/SettlementSheet'
import { SelectScreen } from '../ui/screens/SelectScreen'
import { TitleScreen } from '../ui/screens/TitleScreen'
import { useGameStore } from './gameStore'
import { getHandView, getResidentViews } from './mockGame'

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

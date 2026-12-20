import { SelectScreen } from '../ui/screens/SelectScreen'
import { TitleScreen } from '../ui/screens/TitleScreen'
import { useGameStore } from './gameStore'
import { getHandView } from './mockGame'

export function App() {
  const [state, dispatch] = useGameStore()

  switch (state.phase) {
    case 'title':
      return <TitleScreen onStart={() => dispatch({ type: 'START' })} />
    case 'select':
      return (
        <SelectScreen
          day={state.day}
          hand={getHandView(state)}
          onSelectCard={(id) => dispatch({ type: 'SELECT_CARD', id })}
          onRestart={() => dispatch({ type: 'RESTART' })}
        />
      )
  }
}

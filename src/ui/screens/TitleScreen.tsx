import { TitleView } from '../components/LedgerViews'

type Props = { onStart: () => void; onTutorial: () => void }

export function TitleScreen(props: Props) {
  return <TitleView {...props} />
}

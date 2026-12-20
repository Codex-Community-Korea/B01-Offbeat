import { buildEndingSummary } from '../game'
import { cards, defaultConfig, residents, type GameState, type RecipeId } from '../shared'
import { EndingView } from '../ui/components/LedgerViews'
import { recipes } from '../ui/components/labels'

type Props = { state: GameState; initial: RecipeId[]; onRestart: () => void }

export function EndingReport({ state, initial, onRestart }: Props) {
  const summary = buildEndingSummary(state, initial)
  if (!summary) return null
  const { ending, headline, daysPlayed, finalGold, totalIncome, bestChain, villageChanges, newlyDiscovered, rumors } = summary
  const records = <>
    <p>총수익 <b>{totalIncome.toLocaleString('ko-KR')} G</b></p>
    {bestChain && <p>최고 생산 수익 <b>{bestChain.day}일차 · {bestChain.amount.toLocaleString('ko-KR')} G</b></p>}
    <p>새로 발견한 소문 · {newlyDiscovered.map(id => recipes[id]).join(' · ') || '없음'}</p>
    {rumors.map(turn => <p key={turn.day}>{turn.day}일 · {residents[turn.residentId].name} · {
      turn.recipeId === 'generic' ? Object.values(turn.cards).map(id => cards[id].name).join(' + ') : recipes[turn.recipeId]
    }</p>)}
  </>
  return (
    <EndingView ending={ending} headline={headline} daysPlayed={daysPlayed}
      finalGold={finalGold} risk={state.risk} fees={defaultConfig.fees}
      records={records} letter={villageChanges.map(line => <p key={line}>{line}</p>)}
      onRestart={onRestart} />
  )
}

import { buildEndingSummary } from '../game'
import { cards, residents, type GameState, type RecipeId } from '../shared'
import { recipes } from '../ui/components/labels'

export function EndingReport({ state, initial }: { state: GameState; initial: RecipeId[] }) {
  const summary = buildEndingSummary(state, initial)
  if (!summary) return null
  const { headline, daysPlayed, finalGold, totalIncome, bestChain, villageChanges, newlyDiscovered, rumors } = summary
  return <>
    <h1>{headline}</h1>
    <p>{daysPlayed}일차 · 남은 골드 {finalGold.toLocaleString('ko-KR')} G · 총수익 {totalIncome.toLocaleString('ko-KR')} G · 위험도 {state.risk}%</p>
    <div className="ending-report">
      <section>
        <h2>마을의 변화</h2>
        {villageChanges.map(line => <p key={line}>{line}</p>)}
        <h2>이번 판에 발견한 소문</h2>
        <p>{newlyDiscovered.map(id => recipes[id]).join(' · ') || '새로 발견한 소문이 없습니다.'}</p>
      </section>
      <section>
        <h2>날짜별 소문</h2>
        {rumors.map(turn => <p key={turn.day}>{turn.day}일 · {residents[turn.residentId].name} · {
          turn.recipeId === 'generic' ? Object.values(turn.cards).map(id => cards[id].name).join(' + ') : recipes[turn.recipeId]
        }</p>)}
        {bestChain && <strong>최고 생산 수익 {bestChain.day}일차 · {bestChain.amount.toLocaleString('ko-KR')} G</strong>}
      </section>
    </div>
  </>
}

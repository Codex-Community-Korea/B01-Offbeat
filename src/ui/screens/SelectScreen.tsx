import Card from '../components/Card'
import ResidentCard from '../components/ResidentCard'
import type { ResidentId, CardCategory, CardId } from '../../shared'
import type { selectProps } from '../../app/gameViews'
const cardCategories = ['place', 'entity', 'property'] as const

const categoryLabels: Record<CardCategory, string> = {
  place: '장소',
  entity: '대상',
  property: '속성',
}

type Props = {
  day: number
  info?: React.ReactNode
  residents: ReturnType<typeof selectProps>['residents']
  onSelectResident: (id: ResidentId) => void
  hand: ReturnType<typeof selectProps>['hand']
  onSelectCard: (id: CardId) => void
  onRestart: () => void
  onConfirm: () => void
}

export function SelectScreen({ info, day, hand, residents, onSelectCard, onSelectResident, onRestart, onConfirm }: Props) {
  const selected = hand.filter((card) => card.selected)
  const resident = residents.find((item) => item.selected)
  const complete = selected.length === cardCategories.length

  return (
    <main className="rum-table rum-select">
      <h1>{day}일차 · 소문 만들기</h1>
      {info}
      <div className="hand-row">
        {cardCategories.map((category) => (
          <fieldset key={category}>
            <legend>{categoryLabels[category]}</legend>
            {hand.filter((card) => card.category === category).map((card) => (
              <Card
                key={card.id}
                id={card.id}
                state={card.selected ? 'selected' : card.kept ? 'kept' : 'default'}
                onSelect={() => onSelectCard(card.id)}
              />
            ))}
          </fieldset>
        ))}
      </div>
      <p role="status">
        {complete
          ? `선택한 조합 · ${selected.map((card) => card.name).join(' + ')}`
          : `카드 ${selected.length} / ${cardCategories.length}장 선택`}
        {complete && (resident ? ` → ${resident.name} 선택` : ' · 주민을 선택하세요')}
      </p>
      <div className="resident-row" role="group" aria-label="소문을 전할 주민">
        {residents.map(({ id, selected, reason, effectText }) => (
          <ResidentCard
            key={id}
            id={id}
            state={reason ? 'disabled' : selected ? 'selected' : 'default'}
            effectText={effectText}
            reason={reason}
            onSelect={() => onSelectResident(id)}
          />
        ))}
      </div>
      <button className="table-action confirm" type="button" disabled={!complete || !resident} onClick={onConfirm}>
        소문 확정
      </button>
      <button className="table-action restart" type="button" onClick={onRestart}>시작 화면으로</button>
    </main>
  )
}

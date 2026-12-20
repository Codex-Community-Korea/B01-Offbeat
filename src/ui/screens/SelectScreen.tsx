import Card from '../components/Card'
import { cardCategories, type CardCategory, type CardId, type getHandView } from '../../app/mockGame'

const categoryLabels: Record<CardCategory, string> = {
  place: '장소',
  entity: '대상',
  property: '속성',
}

type Props = {
  day: number
  hand: ReturnType<typeof getHandView>
  onSelectCard: (id: CardId) => void
  onRestart: () => void
}

export function SelectScreen({ day, hand, onSelectCard, onRestart }: Props) {
  const selected = hand.filter((card) => card.selected)

  return (
    <main className="rum-table">
      <h1>{day}일차 · 소문 만들기</h1>
      <p>장소, 대상, 속성을 하나씩 고르세요. 선택한 카드를 다시 누르면 해제됩니다.</p>
      <div className="hand-row">
        {cardCategories.map((category) => (
          <fieldset key={category}>
            <legend>{categoryLabels[category]}</legend>
            {hand.filter((card) => card.category === category).map((card) => (
              <Card
                key={card.id}
                id={card.id}
                state={card.selected ? 'selected' : 'default'}
                onSelect={() => onSelectCard(card.id)}
              />
            ))}
          </fieldset>
        ))}
      </div>
      <p role="status">
        {selected.length === cardCategories.length
          ? `선택한 조합 · ${selected.map((card) => card.name).join(' + ')}`
          : `카드 ${selected.length} / ${cardCategories.length}장 선택`}
      </p>
      <button className="table-action" type="button" onClick={onRestart}>시작 화면으로</button>
    </main>
  )
}

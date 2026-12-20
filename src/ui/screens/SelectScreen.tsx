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
    <main>
      <h1>{day}일차 · 소문 만들기</h1>
      <p>장소, 대상, 속성을 하나씩 고르세요. 선택한 카드를 다시 누르면 해제됩니다.</p>
      {cardCategories.map((category) => (
        <fieldset key={category}>
          <legend>{categoryLabels[category]}</legend>
          {hand.filter((card) => card.category === category).map((card) => (
            <button
              key={card.id}
              type="button"
              aria-pressed={card.selected}
              onClick={() => onSelectCard(card.id)}
            >
              {card.name}{card.selected && <span aria-hidden="true"> ✓</span>}
            </button>
          ))}
        </fieldset>
      ))}
      <p role="status">
        {selected.length === cardCategories.length
          ? `선택한 조합 · ${selected.map((card) => card.name).join(' + ')}`
          : `카드 ${selected.length} / ${cardCategories.length}장 선택`}
      </p>
      <button type="button" onClick={onRestart}>시작 화면으로</button>
    </main>
  )
}

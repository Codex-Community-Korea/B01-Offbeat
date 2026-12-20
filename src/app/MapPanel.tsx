import { useRef } from 'react'
import { cardIds, type GameState, type PlaceId, type SlotId } from '../shared'
import VillageMap, { type VillageObject } from '../ui/components/VillageMap'

export function mapView(state: GameState) {
  const result = state.phase === 'settlement' ? state.history.at(-1) : undefined
  const growth = state.history.at(-1)?.growthEvents ?? []
  const objects: VillageObject[] = state.activeRumors.map(r => {
    const pending = growth.some(event => event.rumorId === r.id && event.effectiveDay > state.day)
    return {
      slotId: r.slotId, recipeId: r.recipeId, quantity: pending ? r.quantity - 1 : r.quantity,
      state: result && r.createdDay === state.day ? 'new' : 'active',
    }
  })
  if (result?.effectSlotId) {
    objects.push({ slotId: result.effectSlotId, recipeId: result.recipeId, quantity: 1, state: 'effect' })
  }
  const chains: [SlotId, SlotId][] = []
  for (const event of result?.comboEvents ?? []) {
    const sources = objects.filter(o => o.recipeId === event.from)
    const targets = objects.filter(o => o.recipeId === event.to)
    const contributors = event.kind === 'convert' ? sources.slice(0, event.value) : sources
    for (const from of contributors) {
      for (const to of targets) {
        chains.push([from.slotId, to.slotId])
        if (from.state === 'active') from.state = 'chain'
        if (to.state === 'active') to.state = 'chain'
      }
    }
  }
  // Use actual aggregated sales, with one label per producing recipe/location.
  const income = []
  for (const line of result?.incomeBreakdown ?? []) {
    const object = line.source === '황금 판매' ? objects.find(o => o.recipeId === 'golden_tree')
      : line.source === '보석 판매' ? objects.find(o => o.recipeId === 'gold_eater')
      : line.source === '즉시 수익' ? objects.find(o => o.state === 'effect') : undefined
    if (object && line.amount > 0) income.push({slotId: object.slotId, state: object.state, label: line.source, amount: line.amount})
  }
  return income.length ? { objects, chains, income } : { objects, chains }
}

export function MapPanel({ state, choose }: {
  state: GameState
  choose?: (id: PlaceId) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const selected = cardIds.place.find(id => id === state.selection.place)
  const availablePlaces = choose ? cardIds.place.filter(id => state.hand.includes(id) && id !== state.bannedPlaceToday) : []

  return <>
    <button type="button" className="table-action map-open" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>마을 지도</button>
    <dialog ref={dialog} className="map-panel" aria-label="마을 지도" onClick={event => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    }}>
      <h2>{state.day}일차 · 마을 지도</h2>
      <div className="map-parchment">
        <div className="map-parchment-sheet">
          <VillageMap {...mapView(state)} risk={state.risk} selectedPlace={selected}
            availablePlaces={availablePlaces}
            onSelectPlace={id => {
              if (availablePlaces.includes(id) && selected !== id) choose?.(id)
              dialog.current?.close()
            }} />
        </div>
        <span className="parchment-roll map-parchment-roll parchment-roll-left" aria-hidden="true"/>
        <span className="parchment-roll map-parchment-roll parchment-roll-right" aria-hidden="true"/>
      </div>
      <p>{choose ? '손패에 있는 장소 이름을 누르면 해당 카드가 선택됩니다.' : state.phase === 'shop' ? '현재 마을에 남아 있는 소문' : '오늘의 소문과 생산 연쇄'}</p>
      <form method="dialog"><button className="table-action">닫기</button></form>
    </dialog>
  </>
}

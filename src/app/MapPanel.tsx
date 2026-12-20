import { useRef } from 'react'
import { cardIds, type GameState, type PlaceId, type SlotId } from '../shared'
import VillageMap, { type VillageObject } from '../ui/components/VillageMap'

export function mapView(state: GameState) {
  const result = state.phase === 'settlement' ? state.history.at(-1) : undefined
  const objects: VillageObject[] = state.activeRumors.map(r => ({
    slotId: r.slotId, recipeId: r.recipeId, quantity: r.quantity,
    state: result && r.createdDay === state.day ? 'new' : 'active',
  }))
  if (result?.effectSlotId) {
    objects.push({ slotId: result.effectSlotId, recipeId: result.recipeId, quantity: 1, state: 'effect' })
  }
  const chains: [SlotId, SlotId][] = []
  for (const event of result?.comboEvents ?? []) {
    for (const from of objects.filter(o => o.recipeId === event.from)) {
      for (const to of objects.filter(o => o.recipeId === event.to)) {
        chains.push([from.slotId, to.slotId])
      }
    }
  }
  return { objects, chains }
}

export function MapPanel({ state, choose }: { state: GameState; choose?: (id: PlaceId) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const selected = cardIds.place.find(id => id === state.selection.place)
  return <>
    <button type="button" className="table-action map-open" onClick={() => dialog.current?.showModal()}>마을 지도</button>
    <dialog ref={dialog} className="map-panel" aria-label="마을 지도">
      <h2>{state.day}일차 · 마을 지도</h2>
      <VillageMap {...mapView(state)} selectedPlace={selected}
        availablePlaces={choose ? cardIds.place.filter(id => state.hand.includes(id)) : []}
        onSelectPlace={id => {
          if (choose && state.hand.includes(id) && selected !== id) choose(id)
          dialog.current?.close()
        }} />
      <p>{choose ? '손패에 있는 장소 이름을 누르면 해당 카드가 선택됩니다.' : '오늘의 소문과 생산 연쇄'}</p>
      <form method="dialog"><button className="table-action">닫기</button></form>
    </dialog>
  </>
}

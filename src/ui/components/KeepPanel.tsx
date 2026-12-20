import '../../styles/parts.css'
import type { CardId } from '../preview/types.tmp'
import Card from "./Card"
export type KeepPanelProps<T extends CardId = CardId> = {
  cards: T[]
  keptId: T | null
  onKeep: (id: T | null) => void
}
export function KeepPanel<T extends CardId>({cards,keptId,onKeep}: KeepPanelProps<T>) {
  return <div className="rum-keep">
    {cards.map(id=><div className="ru-hold" key={id}>
      <Card id={id} state={keptId===id?'selected':'default'} onSelect={()=>onKeep(keptId===id?null:id)}/>
      {keptId===id&&<><svg aria-hidden viewBox="0 0 30 130"><path d="M1 0H29V128L15 115L1 128Z" fill="var(--wax)" stroke="var(--ink)"/><path d="M5 1V120M25 1V120" stroke="var(--terracotta)" opacity=".7"/></svg><span>보관 · 내일 손패에 남습니다</span></>}
    </div>)}
    <button className="ru-skip" type="button" aria-pressed={keptId===null} onClick={()=>onKeep(null)}>보관하지 않기</button>
  </div>
}
export default KeepPanel

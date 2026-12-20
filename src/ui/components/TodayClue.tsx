import {LedgerText} from './LedgerText'
import '../../styles/parts.css'

export function TodayClue({clue}:{clue:string}){
  return <div className="today-clue" aria-live="polite">
    <div key={clue}><LedgerText value={clue||'오늘은 새로운 특수 소문이 없습니다.'} limit={50}/></div>
  </div>
}
export default TodayClue

import { RiskBar } from './RiskBar'

type Props = { day: number; gold: number; fee: number; risk: number }

export function Hud({ day, gold, fee, risk }: Props) {
  return <header className="rum-hud">
    <strong>제 {day} 일</strong>
    <span>보유 {gold.toLocaleString('ko-KR')} G</span>
    <span>납부 {fee.toLocaleString('ko-KR')} G</span>
    <RiskBar value={risk} />
  </header>
}

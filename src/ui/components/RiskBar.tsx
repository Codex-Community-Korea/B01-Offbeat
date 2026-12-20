import { riskDisplay } from '../../shared/riskDisplay'
import '../../styles/common.css'

function level(value: number) {
  if (value >= riskDisplay.collapse) return '붕괴'
  if (value >= riskDisplay.critical) return '붕괴 직전'
  if (value >= riskDisplay.danger) return '위험'
  return '안정'
}

export function RiskBar({ value, preview }: { value: number; preview?: number }) {
  return <div className="rum-risk" data-level={level(value)}>
    <div>위험도 <b>{value}% · {level(value)}</b>
      {preview !== undefined && <span>예상 {preview}% · {level(preview)}</span>}
    </div>
    <div className="rum-track" aria-hidden="true">
      <div style={{ width: value + '%' }} />
      {preview !== undefined && <i style={{ left: preview + '%' }} />}
    </div>
  </div>
}

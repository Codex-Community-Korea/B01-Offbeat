import { useId, type ReactNode } from 'react'
import '../../styles/common.css'

type Props = {
  variant: 'primary' | 'secondary' | 'ghost'
  disabled?: boolean
  disabledReason?: string
  loading?: boolean
  onClick: () => void
  children: ReactNode
}

export function Button({ variant, disabled, disabledReason, loading, onClick, children }: Props) {
  const id = useId()
  const reason = disabled && disabledReason
  return <span className="rum-control">
    <button type="button" data-variant={variant} disabled={disabled || loading}
      aria-busy={loading} aria-describedby={reason ? id : undefined} onClick={onClick}>
      {loading ? '처리 중…' : children}
    </button>
    {reason && <small id={id}>{reason}</small>}
  </span>
}

import type { ReactNode } from 'react'
import '../../styles/common.css'

type Props = { tone: 'parchment' | 'dark'; title?: string; children: ReactNode }

export function Panel({ tone, title, children }: Props) {
  return <section className="rum-panel" data-tone={tone}>
    {title && <h2>{title}</h2>}
    {children}
  </section>
}

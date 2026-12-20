import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Gallery } from '../src/ui/Gallery'
import { RiskBar } from '../src/ui/components/RiskBar'

it('shows button states, both panel tones and the sample ledger', () => {
  const html = renderToStaticMarkup(<Gallery />)
  for (const variant of ['primary', 'secondary', 'ghost']) expect(html).toContain('data-variant="' + variant + '"')
  expect(html).toContain('aria-busy="true"')
  expect(html).toContain('카드 세 장이 필요합니다')
  expect(html).toContain('data-tone="dark"')
  expect(html).toContain('data-tone="parchment"')
  expect(html).toContain('1,174')
})

it('labels risk boundaries and keeps a zero preview visible', () => {
  for (const [value, label] of [[69, '안정'], [70, '위험'], [85, '붕괴 직전'], [100, '붕괴']] as const) {
    const html = renderToStaticMarkup(<RiskBar value={value} preview={0} />)
    expect(html).toContain(value + '% · ' + label)
    expect(html).toContain('예상 0% · 안정')
  }
})

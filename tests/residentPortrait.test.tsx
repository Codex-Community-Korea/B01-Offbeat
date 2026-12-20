import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { expression, reactionFor, ResidentPortrait } from '../src/ui/components/ResidentPortrait'

it('prioritizes locked, confirmed and speaking portraits over selection and risk', () => {
  const ready = { risk: 95, selected: true, hovered: true }
  expect(expression(ready)).toBe('fear')
  const waiting = { ...ready, anticipating: true }
  expect(expression(waiting)).toBe('anticipation')
  const speaking = { ...waiting, talking: true }
  expect(expression(speaking)).toBe('talking')
  const confirmed = { ...speaking, reaction: 'happy' as const }
  expect(expression(confirmed)).toBe('happy')
  expect(expression({ ...confirmed, disabled: true })).toBe('disabled')
  expect(expression({ ...ready, risk: 0 })).toBe('selected')
  expect(expression({ risk: 0, hovered: true })).toBe('hover')
})

it('keeps ambient tension distinct from a confirmed child outcome', () => {
  expect([39,40,69,70,84,85,100].map(risk => expression({risk})))
    .toEqual(['idle','tense','tense','concerned','concerned','fear','fear'])
  const result = { residentId: 'child', riskAfter: 80, goldAfterIncome: 300, fee: 200 } as const
  expect(reactionFor({ ...result, residentOutcome: 'child_risk' })).toBe('worried')
  expect(reactionFor({ ...result, residentOutcome: 'child_gold' })).toBe('happy')
})

it.each(['merchant','priest','child'] as const)('keeps the %s PNG on first render', id => {
  const html = renderToStaticMarkup(<ResidentPortrait id={id} risk={90}/>)
  expect(html).toContain('/assets/residents/resident-' + id + '.png')
  expect(html).not.toContain('.gif')
})

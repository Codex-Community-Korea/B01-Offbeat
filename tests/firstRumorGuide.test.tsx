import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { FirstRumorGuide, guideProgress } from '../src/ui/screens/FirstRumorGuide'

const cards = [{category: 'place'}, {category: 'entity'}, {category: 'property'}] as const

it('guides the first turn from the hand through the resident to confirmation', () => {
  const states = [0, 1, 2, 3].map(count => guideProgress(cards.slice(0, count), false))
  states.push(guideProgress(cards, true))
  expect(states.map(state => state.current[0])).toEqual(['place', 'entity', 'property', 'resident', 'confirm'])
  states.forEach((state, index) => {
    const html = renderToStaticMarkup(<FirstRumorGuide {...state}/>)
    expect(html.match(/aria-current="step"/g)).toHaveLength(1)
    expect(html.match(/✓/g) ?? []).toHaveLength(index)
  })
})

it('tracks the first missing choice after out-of-order selection or deselection', () => {
  expect(guideProgress([cards[2]], false).current[0]).toBe('place')
  expect(guideProgress([cards[0], cards[2]], true).current[0]).toBe('entity')
  expect(guideProgress(cards, false).current[0]).toBe('resident')
})

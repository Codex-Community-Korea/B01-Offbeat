import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { RumorGuide, guideProgress } from '../src/ui/screens/RumorGuide'

const cards = [{category: 'place'}, {category: 'entity'}, {category: 'property'}] as const

it('guides every turn from the hand through the resident to confirmation', () => {
  const states = [0, 1, 2, 3].map(count => guideProgress(cards.slice(0, count), false))
  states.push(guideProgress(cards, true))
  expect(states.map(state => state.current[0])).toEqual(['place', 'entity', 'property', 'resident', 'confirm'])
  states.forEach((state, index) => {
    const html = renderToStaticMarkup(<RumorGuide {...state}/>)
    expect(html.match(/aria-current="step"/g)).toHaveLength(1)
    expect(html.match(/✓/g) ?? []).toHaveLength(index)
  })
})

it('tracks the first missing choice after out-of-order selection or deselection', () => {
  expect(guideProgress([cards[2]], false).current[0]).toBe('place')
  expect(guideProgress([cards[0], cards[2]], true).current[0]).toBe('entity')
  expect(guideProgress(cards, false).current[0]).toBe('resident')
})

it.each([1, 2, 7])('starts the guide at place on day %i', async day => {
  const { SelectScreen } = await import('../src/ui/screens/SelectScreen')
  const html = renderToStaticMarkup(
    <SelectScreen day={day} gold={0} fee={0} risk={0} collapseRisk={100} clue="" map={null}
      hand={[]} residents={[]} preview={null} outcomes={[]}
      onSelectCard={() => {}} onSelectResident={() => {}} onConfirm={() => {}} />,
  )
  expect(html).toContain('장소 카드 한 장을 고르세요')
  expect(html).toContain('<fieldset data-guide="true"><legend>장소</legend>')
})

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import ShopItem from '../src/ui/components/ShopItem'

it.each([
  ['available', false, false],
  ['sold', false, true],
  ['insufficient', false, true],
  ['owned', false, false],
  ['owned', true, false],
  ['sold', true, false],
] as const)('shop lock for %s with boughtToday=%s', (state, boughtToday, locked) => {
  const html = renderToStaticMarkup(<ShopItem id="echo" state={state} boughtToday={boughtToday}/>)
  expect(html.includes('class="shop-lock"')).toBe(locked)
  expect(html.includes('구매 완료')).toBe(boughtToday)
})

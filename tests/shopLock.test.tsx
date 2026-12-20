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

it.each([
  ['echo', 'sold', true, false, '오늘 구매 종료'],
  ['oblivion', 'sold', true, false, '오늘 구매 종료'],
  ['echo', 'sold', true, true, '구매 한도 도달'],
  ['echo', 'sold', false, true, '구매 한도 도달'],
  ['golden_tongue', 'owned', true, false, '구매 한도 도달'],
] as const)('%s limit label %s today=%s run=%s', (id, state, boughtToday, runLimitReached, label) => {
  const html = renderToStaticMarkup(
    <ShopItem id={id} state={state} boughtToday={boughtToday} runLimitReached={runLimitReached}/>
  )
  expect(html).toContain(label)
  expect(html.includes('구매 완료')).toBe(boughtToday)
  expect(html).not.toContain('class="shop-lock"')
})

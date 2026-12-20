import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

it('renders React in the Vitest Node environment', () => {
  expect(renderToStaticMarkup(createElement('h1', null, 'RUMOR'))).toBe('<h1>RUMOR</h1>')
})

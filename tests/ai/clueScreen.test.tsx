import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { App } from '../../src/app/App'
import { useGameStore } from '../../src/app/gameStore'
import { sampleState } from '../fixtures/sampleState'

vi.mock('../../src/app/gameStore', () => ({ newRun: vi.fn(), useGameStore: vi.fn() }))

test('카드 선택 화면의 단서 영역과 수첩에 기본 장소 단서를 즉시 표시한다', () => {
  vi.mocked(useGameStore).mockReturnValue({ state: sampleState, dispatch: vi.fn(), text: null, startDiscovered: [], notebook: [] })
  const html = renderToStaticMarkup(<App />)
  const clue = '오늘 손패에 숲의 소문이 숨어 있습니다.'
  expect(html).toContain('<p class="s03-clue" aria-label="오늘의 단서" aria-live="polite" aria-atomic="true">' + clue + '</p>')
  const notebookClue = html.split('class="rum-book"')[1].split('class="today-clue"')[1].split("</div>")[0]
  expect(notebookClue.replace(/<[^>]+>/g, "")).toContain(clue)
})

test('조합 가능한 특수 소문이 없는 손패에는 안내 문장을 표시한다', () => {
  vi.mocked(useGameStore).mockReturnValue({ state: {
    ...sampleState, hand: ['forest', 'mine', 'water', 'ancient_tree', 'multiply', 'duplicate'],
  }, dispatch: vi.fn(), text: null, startDiscovered: [], notebook: [] })
  expect(renderToStaticMarkup(<App />)).toContain('오늘은 새로운 특수 소문이 없습니다.')
})

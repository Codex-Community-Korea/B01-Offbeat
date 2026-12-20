import { gameReducer } from '../src/app/gameStore'
import { selectProps } from '../src/app/gameViews'
import { createGame as initialGame, computeTurn, getFee, getGoldAfterPurchase, previewTurn } from '../src/game'
import { defaultConfig, type CardId as EngineCard } from '../src/shared'
import SettlementSheet from '../src/ui/components/SettlementSheet'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { createGame, getHandView, getResidentViews, getShopView, reduce, type CardId } from '../src/app/mockGame'
import { SelectScreen } from '../src/ui/screens/SelectScreen'
import { ShopScreen } from '../src/ui/screens/ShopScreen'

it('renders six V6 cards and reflects swaps and deselection', () => {
  let state = gameReducer(initialGame(1, defaultConfig, 'test'), { type: 'START' })
  state.hand = ['forest', 'mine', 'gold', 'gem', 'multiply', 'duplicate']
  const select = (id: EngineCard) => {
    state = gameReducer(state, { type: 'SELECT_CARD', id })
  }
  const screen = () => renderToStaticMarkup(
    <SelectScreen day={1} {...selectProps(state)} gold={state.gold} risk={state.risk}
      fee={getFee(state, defaultConfig)} collapseRisk={defaultConfig.collapseRisk}
      clue="오늘 손패에 숲의 소문이 숨어 있습니다." map={null}
      preview={previewTurn(state, defaultConfig)}
      outcomes={[computeTurn(state, defaultConfig, null)?.result].filter(result => result !== undefined)}
      onSelectCard={select} onSelectResident={() => {}} onConfirm={() => {}} />,
  )
  expect(screen().match(/class="rum-card"/g)).toHaveLength(6)
  expect(screen().match(/class="rum-resident"/g)).toHaveLength(3)
  expect(screen().match(/disabled=""/g)).toHaveLength(4)
  select('forest')
  select('gold')
  select('multiply')
  expect(screen()).toContain('숲 + 황금 + 증식')
  expect(screen().match(/disabled=""/g)).toHaveLength(2)
  state = gameReducer(state, { type: 'SELECT_RESIDENT', id: 'merchant' })
  expect(screen()).toMatch(/class="s03-confirm" type="button">/)
  expect(screen()).toContain('소문 퍼뜨리기')
  expect(screen()).toContain('황금 나무')
  expect(screen()).toContain('+200 G')
  expect(screen()).toContain('300 G')
  expect(screen()).toContain('오늘 납부액')
  expect(screen()).toContain('250 G')
  expect(screen()).not.toContain('role="alertdialog"')
  const original = state
  state = { ...state, day: 7 }
  expect(screen()).toContain('1,200 G 부족')
  expect(screen()).toContain('파산 위험')
  state = { ...state, risk: 99 }
  expect(screen()).toContain('마을 붕괴 위험')
  expect(screen()).not.toContain('1,200 G 부족')
  state = original
  expect(state.activeRumors).toHaveLength(0)
  expect(state.gold).toBe(100)
  state = gameReducer(state, { type: 'SELECT_RESIDENT', id: 'merchant' })
  select('mine')
  expect(screen()).toContain('광산 + 황금 + 증식')
  expect(screen().match(/aria-pressed="true"/g)).toHaveLength(3)
  select('mine')
  expect(screen().match(/aria-pressed="true"/g)).toHaveLength(2)
})

it('requires a full hand selection and clears invalid residents', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  function choose(id: 'priest' | 'merchant' | 'child') {
    state = reduce(state, { type: 'SELECT_RESIDENT', id }).state
    return getResidentViews(state).find((resident) => resident.selected)?.id
  }
  expect(choose('merchant')).toBeUndefined()
  for (const id of ['forest', 'gem', 'multiply'] as const) {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  expect(choose('merchant')).toBe('merchant')
  expect(choose('child')).toBe('child')
  expect(choose('child')).toBeUndefined()
  expect(choose('priest')).toBe('priest')
  state = reduce(state, { type: 'SELECT_CARD', id: 'gold' }).state
  expect(state).toMatchObject({ residentId: null })
  expect(choose('priest')).toBeUndefined()
  expect(choose('merchant')).toBe('merchant')
  state = reduce(state, { type: 'SELECT_CARD', id: 'forest' }).state
  expect(state).toMatchObject({ residentId: null })
})

it('settles once after choosing a resident and renders the ledger', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  const confirm = { type: 'CONFIRM', roll: 0.25 } as const
  for (const id of ['forest', 'gold', 'multiply'] as const) {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  expect(reduce(state, confirm).state).toBe(state)
  state = reduce(state, { type: 'SELECT_RESIDENT', id: 'merchant' }).state
  const settled = reduce(state, confirm).state
  if (settled.phase !== 'settlement') throw new Error('Expected settlement')
  expect(settled.result).toMatchObject({
    recipeId: 'golden_tree', totalIncome: 200, riskAfter: 10, goldAfterIncome: 300, fee: 50,
  })
  const collapsed = renderToStaticMarkup(<SettlementSheet collapsed
    result={{ ...settled.result, riskAfter: 100 }} />)
  expect(collapsed).toContain('오늘 수익은 지급됐습니다.')
  expect(collapsed.replace(/<[^>]*>/g, '')).toContain('100 +200 = 300 G')
  expect(collapsed).not.toContain('오늘 납부액')
  expect(renderToStaticMarkup(<SettlementSheet result={settled.result} />)).toContain('황금 나무')
  expect(reduce(settled, confirm).state).toBe(settled)
  expect(reduce(settled, { type: 'RESTART' }).state.phase).toBe('title')

  const shop = reduce(settled, { type: 'OPEN_SHOP' }).state
  if (shop.phase !== 'shop') throw new Error('Expected shop')
  const html = renderToStaticMarkup(<ShopScreen
    gold={shop.gold} risk={shop.risk} fee={shop.result.fee}
    items={getShopView(shop).map(item => ({
      ...item,
      price: defaultConfig.upgrades[item.id].price,
      goldAfterPurchase: getGoldAfterPurchase(shop, item.id, defaultConfig),
    }))}
    purchaseMessage="" onBuy={() => {}} onContinue={() => {}}
  />)
  expect(html.match(/class="rum-shop"/g)).toHaveLength(3)
  expect(html).not.toContain('구매 확인')
  expect(html).not.toContain('구매 완료')
  const buyTongue = { type: 'BUY', id: 'golden_tongue' } as const
  const bought = reduce(shop, buyTongue).state
  expect(bought).toMatchObject({ gold: 180, purchased: ['golden_tongue'] })
  expect(reduce(bought, buyTongue).state).toBe(bought)
  expect(reduce(bought, { type: 'BUY', id: 'echo' }).state).toBe(bought)
  expect(reduce(bought, { type: 'BUY', id: 'oblivion' }).state).toBe(bought)
  expect(reduce(shop, { type: 'BUY', id: 'oblivion' }).state).toMatchObject({
    gold: 150, risk: 0, rumors: [], purchased: ['oblivion'],
  })
})

it('applies one child outcome to a generic rumor', () => {
  let state = reduce(createGame(), { type: 'START' }).state
  for (const id of ['forest', 'gem', 'duplicate'] as const) {
    state = reduce(state, { type: 'SELECT_CARD', id }).state
  }
  state = reduce(state, { type: 'SELECT_RESIDENT', id: 'child' }).state
  expect(reduce(state, { type: 'CONFIRM', roll: 0.2 }).state).toMatchObject({
    result: { recipeId: 'generic', totalIncome: 312, riskAfter: 5 },
  })
  expect(reduce(state, { type: 'CONFIRM', roll: 0.8 }).state).toMatchObject({
    result: { totalIncome: 240, riskAfter: 15 },
  })
  const settled = reduce(state, { type: 'CONFIRM', roll: 0.8 }).state
  const shop = reduce(settled, { type: 'OPEN_SHOP' }).state
  if (shop.phase !== 'shop') throw new Error('Expected shop')
  expect(getShopView(shop).find(({ id }) => id === 'oblivion')?.reason).toBe('지울 지속 소문이 없습니다')
  expect(reduce(shop, { type: 'BUY', id: 'oblivion' }).state).toBe(shop)
  expect(reduce(shop, { type: 'BUY', id: 'echo' }).state).toMatchObject({
    gold: 140, purchased: ['echo'],
  })
})

it('stamps only purchases made today and preserves other unavailable reasons', () => {
  const render = (purchases: ('oblivion')[]) => renderToStaticMarkup(
    <ShopScreen gold={360} risk={13} fee={50} purchases={purchases}
      items={[
        { id: 'oblivion', state: 'sold', reason: '제거할 활성 소문이 없습니다', price: 150, goldAfterPurchase: 210 },
        { id: 'golden_tongue', state: 'owned', reason: '이미 보유한 상품입니다', price: 120, goldAfterPurchase: 240 },
      ]}
      purchaseMessage="" onBuy={() => {}} onContinue={() => {}} />)
  expect(render([])).not.toContain('오늘 구매함')
  expect(render([])).toContain('구매 불가')
  expect(render([])).toContain('제거할 활성 소문이 없습니다')
  expect(render([])).toContain('이미 보유한 상품입니다')
  expect(render([])).not.toContain('disabled=""')
  expect(render([])).not.toContain('shop-purchase-stamp')
  expect(render(['oblivion']).match(/class="shop-purchase-stamp">구매 완료/g)).toHaveLength(1)
})

import type { TurnResult, UpgradeId } from '../ui/preview/types.tmp'

const cards = {
  forest: { category: 'place', name: '숲' },
  mine: { category: 'place', name: '광산' },
  tower: { category: 'place', name: '탑' },
  gold: { category: 'entity', name: '황금' },
  gem: { category: 'entity', name: '보석' },
  water: { category: 'entity', name: '물' },
  multiply: { category: 'property', name: '증식' },
  duplicate: { category: 'property', name: '복제' },
  heal: { category: 'property', name: '치유' },
} as const

export const cardCategories = ['place', 'entity', 'property'] as const

export type CardCategory = typeof cardCategories[number]
export type CardId = keyof typeof cards

type SelectedCards = Record<CardCategory, CardId | null>

const residents = [
  { id: 'merchant', name: '상인', effectText: '수익 +10% (최소 50G) · 위험 +5%p' },
  { id: 'priest', name: '사제', effectText: '위험 −5%p' },
  { id: 'child', name: '아이', effectText: '반반 확률로 수익 +30% 또는 위험 +10%p' },
] as const

export type ResidentId = typeof residents[number]['id']

const shopPrices = { golden_tongue: 120, echo: 200, oblivion: 150 } as const
const shopItems = ['golden_tongue', 'echo', 'oblivion'] as const
const itemNames = { golden_tongue: '황금 혀', echo: '메아리', oblivion: '망각' }

type Run = {
  gold: number
  risk: number
  rumors: string[]
  goldenTongue: boolean
  echoesBought: number
  echoToday: boolean
  previousResident: ResidentId | null
}

type SettledDay = Run & {
  result: TurnResult
  unused: CardId[]
}

type ShopState = SettledDay & {
  phase: 'shop'
  purchased: UpgradeId[]
}

type SelectState = Run & {
  phase: 'select'
  day: number
  hand: CardId[]
  keptId: CardId | null
  selection: SelectedCards
  residentId: ResidentId | null
}

function getShopItem(state: ShopState, id: UpgradeId): {
  id: UpgradeId
  state: 'available' | 'owned' | 'sold' | 'insufficient'
  reason?: string
} {
  if (id === 'golden_tongue' && state.goldenTongue) return { id, state: 'owned' }
  if (state.purchased.includes(id)) return { id, state: 'sold' }
  if (id === 'echo' && state.echoesBought >= 2) {
    return { id, state: 'insufficient', reason: '게임당 구매 한도에 도달했습니다' }
  }
  if (id === 'oblivion' && !state.rumors.length) {
    return { id, state: 'insufficient', reason: '지울 지속 소문이 없습니다' }
  }
  if (state.gold - shopPrices[id] < state.result.fee) {
    return { id, state: 'insufficient', reason: '구매하면 납부액이 부족합니다' }
  }
  return { id, state: 'available' }
}

export function getShopView(state: ShopState) {
  return shopItems.map((id) => getShopItem(state, id))
}

export function getLastPurchase(state: ShopState) {
  const id = state.purchased.at(-1)
  return id ? `${itemNames[id]} 구매 완료 · ${shopPrices[id]} G 사용` : ''
}

function residentRestriction(selection: SelectedCards, id: ResidentId, previousResident: ResidentId | null) {
  if (cardCategories.some((category) => !selection[category])) return '카드 3장 필요'
  if (id === 'priest' && selection.entity === 'gold') return '황금 소문은 거절합니다'
  if (id === 'priest' && previousResident === 'priest') return '사제는 어제 기도했습니다'
}

export type GameState =
  | { phase: 'title' }
  | (SettledDay & { phase: 'settlement'; combination: string })
  | ShopState
  | SelectState
  | (SettledDay & { phase: 'keep' | 'payment'; keptId: CardId | null })
  | { phase: 'ending'; day: number; gold: number; reason: 'complete' | 'unpaid' | 'collapse' }

export type GameEvent =
  | { type: 'START' }
  | { type: 'CONFIRM'; roll: number }
  | { type: 'OPEN_SHOP' }
  | { type: 'BUY'; id: UpgradeId }
  | { type: 'GO_KEEP' }
  | { type: 'KEEP_CARD'; id: CardId | null }
  | { type: 'GO_PAY' }
  | { type: 'PAY' }
  | { type: 'SELECT_CARD'; id: CardId }
  | { type: 'SELECT_RESIDENT'; id: ResidentId }
  | { type: 'RESTART' }

// Matches the first-day sample in the game API handoff.
const deck = {
  place: ['forest', 'mine', 'tower'],
  entity: ['gold', 'gem', 'water'],
  property: ['multiply', 'duplicate', 'heal'],
} as const
const fees = [50, 100, 200, 400, 700, 1000, 1500]
export const finalDay = fees.length

function startDay(day: number, keptId: CardId | null, run: Run): SelectState {
  const hand = cardCategories.flatMap((category) => {
    const pool: readonly CardId[] = deck[category]
    const offset = (day - 1) % pool.length
    const rotated = [...pool.slice(offset), ...pool.slice(0, offset)]
    return keptId && cards[keptId].category === category
      ? [keptId, ...rotated.filter((id) => id !== keptId).slice(0, 1)]
      : rotated.slice(0, 2)
  })
  const { gold, risk, rumors, goldenTongue, echoesBought, echoToday, previousResident } = run
  return {
    phase: 'select', day, hand, keptId, gold, risk, rumors, goldenTongue, echoesBought,
    echoToday, previousResident, residentId: null,
    selection: { place: null, entity: null, property: null },
  }
}

export function createGame(): GameState {
  return { phase: 'title' }
}

export function reduce(state: GameState, event: GameEvent): { state: GameState } {
  switch (event.type) {
    case 'START':
      if (state.phase !== 'title') return { state }
      return {
        state: startDay(1, null, {
          gold: 100, risk: 0, rumors: [], goldenTongue: false, echoesBought: 0,
          echoToday: false, previousResident: null,
        }),
      }
    case 'SELECT_CARD': {
      if (state.phase !== 'select' || !state.hand.includes(event.id)) return { state }
      const { category } = cards[event.id]
      const nextCard = state.selection[category] === event.id ? null : event.id
      const selection = { ...state.selection, [category]: nextCard }
      const residentId = state.residentId && residentRestriction(selection, state.residentId, state.previousResident)
        ? null
        : state.residentId
      return { state: { ...state, selection, residentId } }
    }
    case 'SELECT_RESIDENT': {
      if (state.phase !== 'select' || residentRestriction(state.selection, event.id, state.previousResident)) return { state }
      const residentId = state.residentId === event.id ? null : event.id
      return { state: { ...state, residentId } }
    }
    case 'CONFIRM': {
      if (state.phase !== 'select' || !state.residentId) return { state }
      const { selection, residentId } = state
      if (residentRestriction(selection, residentId, state.previousResident)) return { state }
      const { place, entity, property } = selection
      if (!place || !entity || !property) return { state }
      const used = [place, entity, property]
      const combination = used.map(id => cards[id].name).join(' · ')
      const result = settleTurn(state, place, entity, property, residentId, event.roll)
      return {
        state: {
          phase: 'settlement', result, combination, unused: state.hand.filter(id => !used.includes(id)),
          gold: result.goldAfterIncome, risk: result.riskAfter, previousResident: residentId,
          rumors: result.newRumorId ? [...state.rumors, result.newRumorId] : state.rumors,
          goldenTongue: state.goldenTongue, echoesBought: state.echoesBought, echoToday: false,
        },
      }
    }
    case 'OPEN_SHOP': {
      if (state.phase !== 'settlement') return { state }
      if (state.risk >= 100) {
        return { state: { phase: 'ending', day: state.result.day, gold: state.gold, reason: 'collapse' } }
      }
      if (state.result.day === finalDay) {
        return { state: { ...state, phase: 'payment', keptId: null } }
      }
      return { state: { ...state, phase: 'shop', purchased: [] } }
    }
    case 'BUY': {
      if (state.phase !== 'shop' || getShopItem(state, event.id).state !== 'available') return { state }
      const forget = event.id === 'oblivion'
      return {
        state: {
          ...state,
          gold: state.gold - shopPrices[event.id],
          risk: forget ? Math.max(0, state.risk - 10) : state.risk,
          rumors: forget ? state.rumors.slice(0, -1) : state.rumors,
          goldenTongue: state.goldenTongue || event.id === 'golden_tongue',
          echoesBought: state.echoesBought + (event.id === 'echo' ? 1 : 0),
          echoToday: state.echoToday || event.id === 'echo',
          purchased: [...state.purchased, event.id],
        },
      }
    }
    case 'GO_KEEP':
      return state.phase === 'shop' ? { state: { ...state, phase: 'keep', keptId: null } } : { state }
    case 'KEEP_CARD':
      if (state.phase !== 'keep' || (event.id !== null && !state.unused.includes(event.id))) return { state }
      return { state: { ...state, keptId: event.id === state.keptId ? null : event.id } }
    case 'GO_PAY':
      return state.phase === 'keep' ? { state: { ...state, phase: 'payment' } } : { state }
    case 'PAY': {
      if (state.phase !== 'payment') return { state }
      const { day, fee } = state.result
      if (state.gold < fee) return { state: { phase: 'ending', day, gold: state.gold, reason: 'unpaid' } }
      const gold = state.gold - fee
      if (day === finalDay) return { state: { phase: 'ending', day, gold, reason: 'complete' } }
      return { state: startDay(day + 1, state.keptId, { ...state, gold }) }
    }
    case 'RESTART':
      return { state: createGame() }
  }
}

// The mock deck supports two special recipes and their ongoing effects.
function settleTurn(
  state: SelectState, place: CardId, entity: CardId, property: CardId,
  residentId: ResidentId, roll: number,
): TurnResult {
  const { day, gold: goldBefore, risk: riskBefore } = state
  const previousTrees = state.rumors.filter(id => id.endsWith(':golden_tree')).length
  const previousCrystals = state.rumors.filter(id => id.endsWith(':infinite_crystal')).length
  const treeMatch = place === 'forest' && entity === 'gold' && property === 'multiply'
  const crystalMatch = place === 'mine' && entity === 'gem' && property === 'duplicate'
  const tree = treeMatch && previousTrees < 2
  const crystal = crystalMatch && previousCrystals < 2
  const trees = previousTrees + Number(tree)
  const crystals = previousCrystals + Number(crystal)
  const recipeId = tree ? 'golden_tree' : crystal ? 'infinite_crystal' : 'generic'
  const generic = recipeId === 'generic'
  const productionMultiplier = state.echoToday ? 2 : 1
  const productionIncome = trees * 150 * productionMultiplier
  const entityBase = entity === 'gold' ? 140 : entity === 'gem' ? 160 : 80
  const instantIncome = generic ? entityBase * (property === 'heal' ? 0.5 : 1.5) : 0
  const base = productionIncome + instantIncome
  const childGold = roll < 0.5
  const effects = {
    merchant: { source: '상인', bonus: Math.max(50, Math.floor(base * (state.goldenTongue ? 0.2 : 0.1))), risk: 5 },
    priest: { source: '사제', bonus: 0, risk: -5 },
    child: { source: '아이', bonus: childGold ? Math.floor(base * 0.3) : 0, risk: childGold ? 0 : 10 },
  }
  const effect = effects[residentId]
  const totalIncome = base + effect.bonus
  const genericRisk = generic ? (property === 'heal' ? -15 : property === 'multiply' ? 8 : 5) : 0
  const riskBreakdown = [
    { source: '황금 나무', delta: trees * 5 },
    { source: '무한 수정', delta: crystals * 6 },
    { source: '일반 소문', delta: genericRisk },
    { source: effect.source, delta: effect.risk },
  ].filter(line => line.delta !== 0)
  const riskDelta = riskBreakdown.reduce((sum, line) => sum + line.delta, 0)
  return {
    day, recipeId, residentId, genericReason: generic ? (treeMatch || crystalMatch ? 'limit' : 'not_recipe') : null,
    residentOutcome: residentId === 'child' ? (childGold ? 'child_gold' : 'child_risk') : residentId,
    producedGoldResource: trees, consumedGoldResource: 0, producedGems: 0,
    gemMultiplier: 2 ** crystals, productionMultiplier,
    productionIncome, instantIncome, residentBonus: effect.bonus, totalIncome,
    incomeBreakdown: [
      { source: '황금 판매', amount: productionIncome },
      { source: '즉시 수익', amount: instantIncome },
      { source: effect.source + ' 보너스', amount: effect.bonus },
    ].filter(line => line.amount > 0),
    riskBefore, riskDelta, riskAfter: Math.min(100, Math.max(0, riskBefore + riskDelta)),
    riskBreakdown,
    goldBefore, goldAfterIncome: goldBefore + totalIncome, fee: fees[day - 1],
    growthEvents: [], comboEvents: [],
    newRumorId: generic ? null : `mock:${day}:${recipeId}`,
    effectSlotId: generic ? (place === 'forest' ? 'forest_1' : place === 'mine' ? 'mine_1' : 'tower_1') : null,
  }
}

export function getResidentViews(state: GameState) {
  if (state.phase !== 'select') return []
  return residents.map((resident) => {
    const reason = residentRestriction(state.selection, resident.id, state.previousResident)
    const selected = state.residentId === resident.id
    const effectText = resident.id === 'merchant' && state.goldenTongue
      ? '수익 +20% (최소 50G) · 위험 +5%p'
      : resident.effectText
    return { ...resident, effectText, selected, reason }
  })
}

export function getHandView(state: GameState) {
  if (state.phase !== 'select') return []

  return state.hand.map((id) => {
    const card = cards[id]
    return { id, ...card, selected: state.selection[card.category] === id, kept: state.keptId === id }
  })
}

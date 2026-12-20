import type { TurnResult, UpgradeId } from '../ui/preview/types.tmp'

const cards = {
  forest: { category: 'place', name: '숲' },
  mine: { category: 'place', name: '광산' },
  gold: { category: 'entity', name: '황금' },
  gem: { category: 'entity', name: '보석' },
  multiply: { category: 'property', name: '증식' },
  duplicate: { category: 'property', name: '복제' },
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

type ShopState = {
  phase: 'shop'
  result: TurnResult
  gold: number
  risk: number
  activeRumorId: string | null
  purchased: UpgradeId[]
}

function getShopItem(state: ShopState, id: UpgradeId): {
  id: UpgradeId
  state: 'available' | 'owned' | 'sold' | 'insufficient'
  reason?: string
} {
  if (state.purchased.includes(id)) return { id, state: id === 'golden_tongue' ? 'owned' : 'sold' }
  if (id === 'oblivion' && !state.activeRumorId) {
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

function residentRestriction(selection: SelectedCards, id: ResidentId) {
  if (cardCategories.some((category) => !selection[category])) return '카드 3장 필요'
  if (id === 'priest' && selection.entity === 'gold') return '황금 소문은 거절합니다'
}

export type GameState =
  | { phase: 'title' }
  | { phase: 'settlement'; result: TurnResult; combination: string }
  | ShopState
  | { phase: 'select'; day: number; hand: readonly CardId[]; selection: SelectedCards; residentId: ResidentId | null }

export type GameEvent =
  | { type: 'START' }
  | { type: 'CONFIRM'; roll: number }
  | { type: 'OPEN_SHOP' }
  | { type: 'BUY'; id: UpgradeId }
  | { type: 'SELECT_CARD'; id: CardId }
  | { type: 'SELECT_RESIDENT'; id: ResidentId }
  | { type: 'RESTART' }

// Matches the first-day sample in the game API handoff.
const firstHand = ['forest', 'mine', 'gold', 'gem', 'multiply', 'duplicate'] as const

export function createGame(): GameState {
  return { phase: 'title' }
}

export function reduce(state: GameState, event: GameEvent): { state: GameState } {
  switch (event.type) {
    case 'START':
      if (state.phase !== 'title') return { state }
      return {
        state: {
          phase: 'select',
          day: 1,
          hand: firstHand,
          residentId: null,
          selection: { place: null, entity: null, property: null },
        },
      }
    case 'SELECT_CARD': {
      if (state.phase !== 'select' || !state.hand.includes(event.id)) return { state }
      const { category } = cards[event.id]
      const nextCard = state.selection[category] === event.id ? null : event.id
      const selection = { ...state.selection, [category]: nextCard }
      const residentId = state.residentId && residentRestriction(selection, state.residentId)
        ? null
        : state.residentId
      return { state: { ...state, selection, residentId } }
    }
    case 'SELECT_RESIDENT': {
      if (state.phase !== 'select' || residentRestriction(state.selection, event.id)) return { state }
      const residentId = state.residentId === event.id ? null : event.id
      return { state: { ...state, residentId } }
    }
    case 'CONFIRM': {
      if (state.phase !== 'select' || !state.residentId) return { state }
      const { selection, residentId, day } = state
      if (residentRestriction(selection, residentId)) return { state }
      const { place, entity, property } = selection
      if (!place || !entity || !property) return { state }
      const combination = [place, entity, property].map(id => cards[id].name).join(' · ')
      const result = settleFirstDay(day, place, entity, property, residentId, event.roll)
      return { state: { phase: 'settlement', result, combination } }
    }
    case 'OPEN_SHOP': {
      if (state.phase !== 'settlement') return { state }
      const { result } = state
      return {
        state: {
          phase: 'shop', result, gold: result.goldAfterIncome, risk: result.riskAfter,
          activeRumorId: result.newRumorId, purchased: [],
        },
      }
    }
    case 'BUY': {
      if (state.phase !== 'shop' || getShopItem(state, event.id).state !== 'available') return { state }
      const forget = event.id === 'oblivion'
      return {
        state: {
          ...state,
          gold: state.gold - shopPrices[event.id],
          risk: forget ? Math.max(0, state.risk - 10) : state.risk,
          activeRumorId: forget ? null : state.activeRumorId,
          purchased: [...state.purchased, event.id],
        },
      }
    }
    case 'RESTART':
      return { state: createGame() }
  }
}

// The mock hand can produce two special recipes, with no production from earlier days.
function settleFirstDay(
  day: number, place: CardId, entity: CardId, property: CardId,
  residentId: ResidentId, roll: number,
): TurnResult {
  const tree = place === 'forest' && entity === 'gold' && property === 'multiply'
  const crystal = place === 'mine' && entity === 'gem' && property === 'duplicate'
  const recipeId = tree ? 'golden_tree' : crystal ? 'infinite_crystal' : 'generic'
  const generic = recipeId === 'generic'
  const productionIncome = tree ? 150 : 0
  const instantIncome = generic ? (entity === 'gold' ? 140 : 160) * 1.5 : 0
  const base = productionIncome + instantIncome
  const childGold = roll < 0.5
  const effects = {
    merchant: { source: '상인', bonus: Math.max(50, Math.floor(base * 0.1)), risk: 5 },
    priest: { source: '사제', bonus: 0, risk: -5 },
    child: { source: '아이', bonus: childGold ? Math.floor(base * 0.3) : 0, risk: childGold ? 0 : 10 },
  }
  const effect = effects[residentId]
  const totalIncome = base + effect.bonus
  const rumorRisk = tree ? 5 : crystal ? 6 : property === 'multiply' ? 8 : 5
  const riskDelta = rumorRisk + effect.risk
  const goldBefore = 100
  return {
    day, recipeId, residentId, genericReason: generic ? 'not_recipe' : null,
    residentOutcome: residentId === 'child' ? (childGold ? 'child_gold' : 'child_risk') : residentId,
    producedGoldResource: tree ? 1 : 0, consumedGoldResource: 0, producedGems: 0,
    gemMultiplier: crystal ? 2 : 1, productionMultiplier: 1,
    productionIncome, instantIncome, residentBonus: effect.bonus, totalIncome,
    incomeBreakdown: [
      { source: '황금 판매', amount: productionIncome },
      { source: '즉시 수익', amount: instantIncome },
      { source: effect.source + ' 보너스', amount: effect.bonus },
    ].filter(line => line.amount > 0),
    riskBefore: 0, riskDelta, riskAfter: Math.max(0, riskDelta),
    riskBreakdown: [
      { source: tree ? '황금 나무' : crystal ? '무한 수정' : '일반 소문', delta: rumorRisk },
      { source: effect.source, delta: effect.risk },
    ].filter(line => line.delta !== 0),
    goldBefore, goldAfterIncome: goldBefore + totalIncome, fee: 50,
    growthEvents: [], comboEvents: [],
    newRumorId: generic ? null : `mock:${day}:${recipeId}`,
    effectSlotId: generic ? (place === 'forest' ? 'forest_1' : 'mine_1') : null,
  }
}

export function getResidentViews(state: GameState) {
  if (state.phase !== 'select') return []
  return residents.map((resident) => {
    const reason = residentRestriction(state.selection, resident.id)
    const selected = state.residentId === resident.id
    return { ...resident, selected, reason }
  })
}

export function getHandView(state: GameState) {
  if (state.phase !== 'select') return []

  return state.hand.map((id) => {
    const card = cards[id]
    return { id, ...card, selected: state.selection[card.category] === id }
  })
}

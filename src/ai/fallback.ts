import { cardIds } from '../shared/ids.ts'
import type { CardCategory, PlaceId, PropertyId, RecipeId, ResidentId, SpecialRecipeId } from '../shared/ids.ts'
import { cards as cardCatalog } from '../shared/cards.ts'
import { recipes } from '../shared/recipes.ts'
import type { RumorCards, TodayResult } from '../shared/ai.ts'

function cardNames<C extends CardCategory>(category: C) {
  const entries = cardIds[category].map(id => [id, cardCatalog[id].name])
  return Object.fromEntries(entries) as Record<typeof cardIds[C][number], string>
}

export const places = cardNames('place')
export const entities = cardNames('entity')
export const properties = {
  multiply: '눈 깜짝할 새 불어난다더라.',
  greed: '주변의 귀한 것들을 모조리 끌어당긴대.',
  duplicate: '거울에 비친 것처럼 똑같은 모습으로 또 나타난대.',
  heal: '지친 사람들의 기운을 북돋운다더라.',
  curse: '밤마다 불길한 그림자를 드리운대.',
} as const satisfies Record<PropertyId, string>

export const special = {
  golden_tree: {
    rumorTitle: recipes.golden_tree.name,
    rumorText: '숲에서 잎사귀 대신 금화가 돋아난대. 아침마다 가지가 무거워진다더라.',
    eventDescription: '숲길을 따라 황금빛 가지가 고개를 숙였다.',
  },
  gold_eater: {
    rumorTitle: recipes.gold_eater.name,
    rumorText: '숲에 사는 괴물이 황금을 삼키면 이빨 사이로 보석이 굴러 나온대.',
    eventDescription: '덤불 너머로 금빛 송곳니가 번뜩였다.',
  },
  infinite_crystal: {
    rumorTitle: recipes.infinite_crystal.name,
    rumorText: '광산에 돋은 수정에 보석을 비추면 상인들이 앞다퉈 값을 올려 부른대.',
    eventDescription: '광산 벽을 뚫고 투명한 수정이 피어났다.',
  },
  sacred_well: {
    rumorTitle: recipes.sacred_well.name,
    rumorText: '우물가에서 맑은 물소리를 들으면 서로를 의심하던 마음이 누그러진대.',
    eventDescription: '우물가에 둘러앉은 이들의 표정이 한결 부드러워졌다.',
  },
  cursed_market: {
    rumorTitle: recipes.cursed_market.name,
    rumorText: '시장에 검은 금화가 쏟아진대. 내일은 장사꾼들이 문을 걸어 잠근다더라.',
    eventDescription: '좌판마다 낯선 금화가 쌓이자 상인들이 눈치를 살폈다.',
  },
  tree_of_time: {
    rumorTitle: recipes.tree_of_time.name,
    rumorText: '탑 위 고목의 그림자가 거꾸로 돌면 오늘의 수확이 되풀이된대.',
    eventDescription: '해가 지기 전 탑의 그림자가 아침으로 되돌아갔다.',
  },
} as const satisfies Record<SpecialRecipeId, { rumorTitle: string; rumorText: string; eventDescription: string }>

type Rumor = {
  recipeId: RecipeId
  cards: RumorCards
  risk?: number
}

function subject(name: string) {
  const last = name.charCodeAt(name.length - 1) - 0xac00
  return name + (last % 28 === 0 ? '가' : '이')
}

// S03에서는 주민을 선택하기 전에도 소문을 미리 볼 수 있다.
export function getRumorPreview({ recipeId, cards, risk }: Rumor) {
  const place = places[cards.place]
  const entity = entities[cards.entity]
  const text = recipeId === 'generic'
    ? {
        rumorTitle: `${place}의 ${entity}`,
        rumorText: `${place}에서 ${subject(entity)} ${properties[cards.property]}`,
        eventDescription: `${place}에 퍼진 소문은 해 질 무렵 자취를 감췄다.`,
      }
    : special[recipeId]
  const unease = risk !== undefined && risk >= 70 ? ' 광장에 불안한 눈빛들이 모였다.' : ''
  return { ...text, eventDescription: text.eventDescription + unease }
}

export const reactions = {
  merchant: {
    high: '장사가 제법 잘됐는데',
    normal: '오늘 흥정은 무난했는데',
    low: '손에 남는 게 적어 아쉬운데',
    up: '손님들이 수군대는구려',
    same: '내일도 거래하겠소',
    down: '손님들도 안심한 모양이오',
  },
  priest: {
    high: '풍요 속에 욕심이 자랄까 염려되니',
    normal: '오늘의 몫을 거두었으니',
    low: '얻은 것이 적어 아쉽더라도',
    up: '수군대는 이들의 마음을 헤아리시오',
    same: '신께 기도를 올리시오',
    down: '마을에 깃든 평안에 감사하시오',
  },
  child: {
    high: '우와, 이렇게 많이 모았는데',
    normal: '오늘도 꽤 모았는데',
    low: '에이, 조금밖에 못 모았는데',
    up: '다들 왜 저렇게 수군거리지',
    same: '내일은 내가 먼저 해 볼래',
    down: '다들 이제 마음이 놓이나 봐',
  },
} as const satisfies Record<ResidentId, Record<TodayResult['income'] | TodayResult['riskChange'], string>>

export function getRumorFallback(input: Rumor & { residentId: ResidentId; todayResult: TodayResult }) {
  const lines = reactions[input.residentId]
  const { income, riskChange } = input.todayResult
  const child = input.residentId === 'child'
  const end = child ? (riskChange === 'up' ? '?' : '!') : '.'
  const residentDialogue = `${lines[income]} ${lines[riskChange]}${end}`
  return { ...getRumorPreview(input), residentDialogue, source: 'fallback' as const }
}

export function getClueFallback(place: PlaceId | null): string {
  return place === null
    ? '오늘은 새로운 특수 소문이 없습니다.'
    : `오늘 손패에 ${places[place]}의 소문이 숨어 있습니다.`
}

import { test } from 'vitest'
import assert from 'node:assert/strict'
import { getClueFallback, getRumorFallback, getRumorPreview } from '../../src/ai/fallback.ts'

const limits = { rumorTitle: 16, rumorText: 70, residentDialogue: 50, eventDescription: 60 }
function checkText(text, limit) {
  assert.ok(text.trim() && [...text].length <= limit, text)
  assert.doesNotMatch(text, /[\p{N}%％]|퍼센트|골드|\bG\b/u)
  assert.doesNotMatch(text, /undefined|null/)
}

const recipes = [
  ['golden_tree', '황금 나무', 'forest', 'gold', 'multiply'],
  ['gold_eater', '황금 포식자', 'forest', 'monster', 'greed'],
  ['infinite_crystal', '무한 수정', 'mine', 'gem', 'duplicate'],
  ['sacred_well', '신성한 우물', 'well', 'water', 'heal'],
  ['cursed_market', '저주받은 시장', 'market', 'gold', 'curse'],
  ['tree_of_time', '시간의 나무', 'tower', 'ancient_tree', 'curse'],
]

test('특수 소문 제목 고정, 정산 후 위험도 70부터 불안 묘사', () => {
  for (const [recipeId, title, place, entity, property] of recipes) {
    const input = { recipeId, cards: { place, entity, property } }
    const high = getRumorPreview({ ...input, risk: 70 })
    assert.equal(high.rumorTitle, title)
    assert.match(high.eventDescription, /불안/)
    assert.doesNotMatch(getRumorPreview({ ...input, risk: 69 }).eventDescription, /불안/)
    for (const [key, value] of Object.entries(high)) checkText(value, limits[key])
  }
})

test('일반 소문은 수량 초과로 전환된 특수 조합까지 125가지 모두 지원', () => {
  for (const place of ['forest', 'mine', 'well', 'market', 'tower']) {
    for (const entity of ['gold', 'monster', 'gem', 'water', 'ancient_tree']) {
      for (const property of ['multiply', 'greed', 'duplicate', 'heal', 'curse']) {
        const text = getRumorPreview({ recipeId: 'generic', cards: { place, entity, property }, risk: 100 })
        assert.ok(!recipes.some(([, title]) => title === text.rumorTitle))
        assert.match(text.rumorText, /(황금|괴물|보석|물|고목)이 /)
        for (const [key, value] of Object.entries(text)) checkText(value, limits[key])
      }
    }
  }
})

test('주민별 수익과 위험 변화에 따른 대사 27가지', () => {
  const lines = new Set()
  for (const residentId of ['merchant', 'priest', 'child']) {
    for (const income of ['high', 'normal', 'low']) {
      for (const riskChange of ['up', 'same', 'down']) {
        const result = getRumorFallback({
          recipeId: 'infinite_crystal', cards: { place: 'mine', entity: 'gem', property: 'duplicate' },
          residentId, todayResult: { income, riskChange },
        })
        assert.equal(result.source, 'fallback')
        for (const [key, limit] of Object.entries(limits)) checkText(result[key], limit)
        lines.add(result.residentDialogue)
      }
    }
  }
  assert.equal(lines.size, 27)
})

test('장소 단서는 정답을 숨기고 후보가 없는 날에는 안내 문구를 표시', () => {
  for (const [place, name] of Object.entries({ forest: '숲', mine: '광산', well: '우물', market: '시장', tower: '탑' })) {
    const clue = getClueFallback(place)
    assert.equal(clue, `오늘 손패에 ${name}의 소문이 숨어 있습니다.`)
    checkText(clue, 50)
  }
  assert.equal(getClueFallback(null), '오늘은 새로운 특수 소문이 없습니다.')
})

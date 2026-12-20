import type { CardId, TurnPreview, TurnResult, TurnText, RecipeId } from './types.tmp'
export const hand: CardId[] = ['mine','tower','gem','ancient_tree','duplicate','curse']
export const unused: CardId[] = ['tower','ancient_tree','curse']
export const clue = '오늘 손패에 광산의 소문이 숨어 있습니다.'
export const discovered: {id:RecipeId; description:string}[] = [
  {id:'golden_tree',description:'황금 생산'},
  {id:'gold_eater',description:'황금 1 → 보석 1'},
  {id:'infinite_crystal',description:'보석 판매 배율 증가'}
]
export const result:TurnResult = {
  day:3, recipeId:'infinite_crystal', genericReason:null, residentId:'merchant', residentOutcome:'merchant',
  producedGoldResource:1, consumedGoldResource:1, producedGems:1, gemMultiplier:2, productionMultiplier:1,
  productionIncome:640, instantIncome:0, residentBonus:64, totalIncome:704,
  incomeBreakdown:[{source:'지도 생산',amount:640},{source:'상인',amount:64}],
  riskBefore:18, riskDelta:24, riskAfter:42,
  riskBreakdown:[{source:'황금 나무',delta:5},{source:'포식자',delta:8},{source:'무한 수정',delta:6},{source:'상인',delta:5}],
  goldBefore:470, goldAfterIncome:1174, fee:200, growthEvents:[], comboEvents:[],
  newRumorId:'mine_1', effectSlotId:null
}
export const preview:TurnPreview = {
  recipeId:'infinite_crystal', genericReason:null, warnings:[],
  newRumorEffect:{incomeText:'보석 판매 배율 증가',riskDelta:6,duration:'daily'},
  dayTotal:{income:704,riskAfter:42}
}
export const text:TurnText = {
  rumorTitle:'무한 수정', rumorText:'광산의 보석이 밤새 늘어났대요.',
  residentDialogue:'내일은 더 큰 저울이 필요하겠군.', eventDescription:'수정이 보석의 빛을 증폭했습니다.', source:'ai'
}
export const day3 = {hand,unused,clue,discovered,result,preview,text,afterPayment:974,keptId:'ancient_tree',
  before:['forest_1','forest_3'],after:['forest_1','forest_3','mine_1'],
  child:{a:{income:832,riskAfter:37},b:{income:640,riskAfter:47},chance:0.5}} as const

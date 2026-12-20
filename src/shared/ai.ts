import { describeTurnEffects } from './effectSummary.ts';
import { startDay } from './fees.ts';
import { cardIds, specialRecipeIds, type CardCategory, type PlaceId, type EntityId, type PropertyId, type SpecialRecipeId } from './ids.ts';
import { emptyRumorCounts } from './recipes.ts';
import { residents } from './residents.ts';
import type { GameState, PersistentRecipeId, TurnResult, TurnText } from './types';

export const rumorTextLimits = {
  rumorTitle: 16, rumorText: 70, residentDialogue: 50, eventDescription: 60,
} as const;
export const clueTextLimit = 50;
export const rumorRequestMaxBytes = 2048;

// §8 전송 계약의 범위이며 플레이 프리셋과 독립적이다.
const lastDay = 7;
const minRisk = 0;
const maxRisk = 100;

export interface RumorTextRequest {
  runId: string;
  day: number;
  requestId: string;
  cards: RumorCards;
  todayResult: TodayResult;
  recipeId: TurnResult['recipeId'];
  residentId: TurnResult['residentId'];
  risk: number;
  activeRecipeIds: PersistentRecipeId[];
  effectSummary: string;
}

export type RumorTextResponse = TurnText & { requestId: string };

export interface ClueTextRequest {
  runId: string;
  day: number;
  requestId: string;
  place: PlaceId;
  entity: EntityId;
}

export interface ClueTextResponse {
  requestId: string;
  clueText: string;
  source: TurnText['source'];
}

function turnId(runId: string, day: number): string {
  return `${runId}-d${day}`;
}

export function buildRumorTextRequest(state: GameState, result: TurnResult): RumorTextRequest {
  const request = requestFromTurn(state.runId, result, state.activeRumors);
  if (!request) throw new Error('Invalid turn cards');
  return request;
}

export function requestFromTurn(
  runId: string, result: TurnResult, activeRumors: GameState['activeRumors'],
): RumorTextRequest | null {
  const { day, cards, recipeId, residentId, riskAfter } = result;
  const { place, entity, property } = cards;
  if (!isCardId("place", place) || !isCardId("entity", entity) || !isCardId("property", property)) return null;
  return {
    runId, day, requestId: turnId(runId, day),
    cards: { place, entity, property }, todayResult: getTodayResult(result),
    recipeId, residentId, risk: riskAfter,
    activeRecipeIds: [...new Set(activeRumors.map(rumor => rumor.recipeId))],
    effectSummary: describeTurnEffects(result),
  };
}

type Clue = TurnResult['cards'] & { recipeId: SpecialRecipeId };

export function buildClueTextRequest(state: GameState, clue: Clue | null): ClueTextRequest | null {
  if (!clue || !isCardId('place', clue.place) || !isCardId('entity', clue.entity)) return null;
  const { runId, day } = state;
  return { runId, day, requestId: `${turnId(runId, day)}-clue`, place: clue.place, entity: clue.entity };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateRequestId(
  { runId, day, requestId }: Record<string, unknown>, route: 'rumor-text' | 'clue-text',
): string[] {
  const errors: string[] = [];
  if (typeof runId !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(runId)) errors.push('runId 형식이 잘못되었습니다');
  if (typeof day !== 'number' || !Number.isInteger(day) || day < startDay || day > lastDay) {
    errors.push('day가 허용 범위를 벗어났습니다');
  }
  if (typeof runId !== 'string' || typeof day !== 'number' || requestId !== turnId(runId, day) + (route === 'clue-text' ? '-clue' : '')) {
    errors.push('requestId가 runId 및 day와 일치하지 않습니다');
  }
  return errors;
}

// 서버에서 JSON 파싱 직후에도 호출할 수 있게 입력 타입을 가정하지 않는다.
export function validateRumorTextRequest(req: unknown): string[] {
  if (!isRecord(req)) return ['요청은 JSON 객체여야 합니다'];
  const errors: string[] = [];
  try {
    if (new TextEncoder().encode(JSON.stringify(req)).byteLength > rumorRequestMaxBytes) {
      errors.push('요청 크기가 2KB를 초과합니다');
    }
  } catch {
    return ['요청을 JSON으로 직렬화할 수 없습니다'];
  }
  const { cards, recipeId, residentId, risk, activeRecipeIds, effectSummary, todayResult } = req;
  errors.push(...validateRequestId(req, 'rumor-text'));
  for (const [category, ids] of Object.entries(cardIds)) {
    if (!isRecord(cards) || !ids.some(id => id === cards[category])) {
      errors.push(`cards.${category}에 허용되지 않은 ID입니다`);
    }
  }
  if (recipeId !== 'generic' && !specialRecipeIds.some(id => id === recipeId)) {
    errors.push('허용되지 않은 recipeId입니다');
  }
  if (typeof residentId !== 'string' || !Object.hasOwn(residents, residentId)) {
    errors.push('허용되지 않은 residentId입니다');
  }
  if (typeof risk !== 'number' || !Number.isInteger(risk) || risk < minRisk || risk > maxRisk) {
    errors.push('risk가 허용 범위를 벗어났습니다');
  }
  if (!isRecord(todayResult)
    || !['low', 'normal', 'high'].some(value => value === todayResult.income)
    || !['down', 'same', 'up'].some(value => value === todayResult.riskChange)) {
    errors.push('todayResult의 수익 등급과 위험 변화가 필요합니다');
  }
  if (!Array.isArray(activeRecipeIds) || activeRecipeIds.some(id =>
    typeof id !== 'string' || !Object.hasOwn(emptyRumorCounts, id))) {
    errors.push('activeRecipeIds에는 지속 소문 ID만 허용됩니다');
  }
  if (typeof effectSummary !== 'string' || !effectSummary.trim()) errors.push('effectSummary가 필요합니다');
  return errors;
}

export type RumorCards = { place: PlaceId; entity: EntityId; property: PropertyId }
export type TodayResult = {
  income: 'low' | 'normal' | 'high'
  riskChange: 'down' | 'same' | 'up'
}

// 당일 납부액 대비 수익 등급. 대사 분류에만 사용한다.
export const highIncomeFeeMultiplier = 2

export function isCardId<C extends CardCategory>(
  category: C, value: unknown,
): value is typeof cardIds[C][number] {
  return cardIds[category].some(id => id === value)
}

export function getTodayResult({ totalIncome, fee, riskBefore, riskAfter }: TurnResult): TodayResult {
  const riskChange = riskAfter > riskBefore ? 'up' : riskAfter < riskBefore ? 'down' : 'same'
  if (totalIncome <= 0 || totalIncome < fee) return { income: 'low', riskChange }
  if (totalIncome >= fee * highIncomeFeeMultiplier) return { income: 'high', riskChange }
  return { income: 'normal', riskChange }
}

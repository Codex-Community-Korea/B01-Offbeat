import { describe, expect, it } from 'vitest';
import { getRumorFallback } from '../../src/ai/fallback';
import { isValidAiText, validateRumorEvent } from '../../src/ai/textValidation';
import { rumorTextLimits, type TodayResult } from '../../src/shared/ai';
import type { ResidentId } from '../../src/shared/ids';

describe('소문 문장 품질 검증', () => {
  it.each(['나그네가 장부를 확인한대.', '가죽을 할인한대.'])('정상 활용 %s는 통과시킨다', sentence => {
    expect(isValidAiText(sentence, rumorTextLimits.rumorText)).toBe(true);
  });

  it.each([
    ['우물가에 모인 이들의 의심이 조금 누그러졌다.', 'up', false],
    ['우물가에서 마을의 불안이 크게 커졌다.', 'down', false],
    ['마을의 불안이 짙어졌다.', 'same', false],
    ['의심이 커졌다는 옛 소문이 다시 돌았다.', 'down', true],
    ['소문을 들은 주민들이 조심스러운 눈빛을 주고받았다.', 'up', true],
  ] as const)('사건의 명시적 방향만 검사한다: %s', (sentence, change, valid) => {
    expect(validateRumorEvent(sentence, rumorTextLimits.eventDescription, change)).toBe(valid);
  });

  const dialogue = (residentId: ResidentId, income: TodayResult['income'], riskChange: TodayResult['riskChange'], risk = 70) =>
    getRumorFallback({ residentId, todayResult: { income, riskChange }, risk,
      recipeId: 'sacred_well', cards: { place: 'well', entity: 'water', property: 'heal' } });

  it('주민별 폴백 27종의 글자 수와 경계별 불안 묘사를 유지한다', () => {
    const lines = new Set<string>();
    for (const id of ['merchant','priest','child'] as const) {
      for (const income of ['low','normal','high'] as const) {
        for (const riskChange of ['up','same','down'] as const) {
          const text=dialogue(id,income,riskChange);
          expect(isValidAiText(text.residentDialogue, rumorTextLimits.residentDialogue)).toBe(true);
          expect(validateRumorEvent(text.eventDescription, rumorTextLimits.eventDescription, riskChange)).toBe(true);
          lines.add(text.residentDialogue);
        }
      }
    }
    expect(lines.size).toBe(27);
    expect(dialogue('priest','normal','up',69).eventDescription).not.toContain('불안');
    expect(dialogue('priest','normal','up',70).eventDescription).toContain('불안');
    expect(dialogue('priest','normal','up',100).eventDescription).toContain('한계');
  });
});

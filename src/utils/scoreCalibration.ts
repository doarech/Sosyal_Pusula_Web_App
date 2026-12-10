import type { QuestionResponse } from '../types/models';

export interface ObjectiveLikertSummary {
  answeredOptionCount: number;
  freeTextCount: number;
  rawLikertScore: number | null;
  itemScores: Array<number | null>;
}

export function getLevelLabelForScore(score: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 76) return 'Şiddetli Yalnızlık';
  if (clamped >= 51) return 'Yüksek Yalnızlık';
  if (clamped >= 26) return 'Orta Seviye';
  return 'Düşük Yalnızlık (İyi)';
}

export function computeItemLonelinessScore(response: QuestionResponse): number | null {
  if (response.selectedOptionIndex === null || response.selectedOptionIndex === undefined) {
    return null;
  }
  const idx = Math.max(0, Math.min(4, Math.round(Number(response.selectedOptionIndex))));
  return response.question.isPositive ? ((4 - idx) / 4) * 100 : (idx / 4) * 100;
}

export function computeObjectiveLikertSummary(responses: QuestionResponse[]): ObjectiveLikertSummary {
  const itemScores = responses.map((r) => computeItemLonelinessScore(r));
  const numericScores = itemScores.filter((s): s is number => s !== null);
  const answeredOptionCount = numericScores.length;
  const freeTextCount = responses.length - answeredOptionCount;
  const rawLikertScore =
    answeredOptionCount > 0
      ? Math.round(numericScores.reduce((acc, s) => acc + s, 0) / answeredOptionCount)
      : null;

  return {
    answeredOptionCount,
    freeTextCount,
    rawLikertScore,
    itemScores,
  };
}

export function calibrateAiScore(params: {
  aiScore: number;
  responses: QuestionResponse[];
  screenHours: number;
  userNotes: string;
}): number {
  const { aiScore, responses, screenHours, userNotes } = params;
  const clampedAi = Math.max(0, Math.min(100, Math.round(aiScore)));
  const summary = computeObjectiveLikertSummary(responses);

  if (summary.rawLikertScore === null || summary.answeredOptionCount === 0) {
    return clampedAi;
  }

  // If the user wrote free-text answers or detailed personal notes, preserve broader AI nuance,
  // while still preventing artificial compression below 88 on maximally lonely option selections.
  const hasNotes = userNotes.trim().length > 0;
  const raw = summary.rawLikertScore;

  // Modest screen-hours context adjustment (-2 to +4)
  const safeHours = Number.isFinite(screenHours) ? screenHours : 4;
  const screenNudge =
    safeHours >= 10 ? 4 : safeHours >= 7 ? 2 : safeHours <= 1.5 ? -2 : 0;

  if (summary.freeTextCount === 0 && summary.answeredOptionCount >= 3) {
    const anchored = Math.max(0, Math.min(100, raw + screenNudge));
    const maxDeviation = hasNotes ? 14 : 8;
    const lowerBound = Math.max(0, anchored - maxDeviation);
    const upperBound = Math.min(100, anchored + maxDeviation);

    let calibrated = Math.max(lowerBound, Math.min(upperBound, clampedAi));

    // Specifically guarantee full top/bottom reach when all items are at maximum extremity
    if (raw >= 95 && !hasNotes) {
      calibrated = Math.max(calibrated, Math.min(100, raw - 3 + Math.max(0, screenNudge)));
    } else if (raw <= 5 && !hasNotes) {
      calibrated = Math.min(calibrated, Math.max(0, raw + 3 + Math.min(0, screenNudge)));
    }

    return Math.max(0, Math.min(100, Math.round(calibrated)));
  }

  // Mixed free-text + multiple-choice: gentle guardrail so extreme multiple-choice responses don't stay capped at 85
  if (raw >= 90 && summary.answeredOptionCount >= 3) {
    return Math.max(clampedAi, hasNotes ? 86 : 90);
  }

  return clampedAi;
}

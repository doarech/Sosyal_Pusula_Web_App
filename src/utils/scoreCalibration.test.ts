import test from 'node:test';
import assert from 'node:assert/strict';
import type { QuestionResponse } from '../types/models';
import {
  calibrateAiScore,
  computeObjectiveLikertSummary,
  getLevelLabelForScore,
} from './scoreCalibration';

function makeResponse(id: number, isPositive: boolean, idx: number | null, custom = ''): QuestionResponse {
  return {
    question: {
      id,
      theme: 'Test',
      text: `Soru ${id}`,
      isPositive,
      options: ['0', '1', '2', '3', '4'],
    },
    selectedOptionIndex: idx,
    answerText: idx !== null ? String(idx) : custom,
    customNote: idx === null ? custom : '',
  };
}

test('computeObjectiveLikertSummary computes 100 for maximally isolated responses', () => {
  const responses = [
    makeResponse(1, true, 0),
    makeResponse(2, false, 4),
    makeResponse(3, true, 0),
    makeResponse(4, false, 4),
    makeResponse(5, true, 0),
  ];
  const summary = computeObjectiveLikertSummary(responses);
  assert.equal(summary.rawLikertScore, 100);
  assert.equal(summary.answeredOptionCount, 5);
  assert.equal(summary.freeTextCount, 0);
});

test('computeObjectiveLikertSummary computes 0 for maximally connected responses', () => {
  const responses = [
    makeResponse(1, true, 4),
    makeResponse(2, false, 0),
    makeResponse(3, true, 4),
    makeResponse(4, false, 0),
    makeResponse(5, true, 4),
  ];
  const summary = computeObjectiveLikertSummary(responses);
  assert.equal(summary.rawLikertScore, 0);
});

test('calibrateAiScore prevents artificial 85 cap on maximally lonely answers', () => {
  const responses = [
    makeResponse(1, true, 0),
    makeResponse(2, false, 4),
    makeResponse(3, true, 0),
    makeResponse(4, false, 4),
    makeResponse(5, true, 0),
  ];
  const calibratedLowScreen = calibrateAiScore({
    aiScore: 85,
    responses,
    screenHours: 4,
    userNotes: '',
  });
  assert.ok(calibratedLowScreen >= 95 && calibratedLowScreen <= 100, `got ${calibratedLowScreen}`);

  const calibratedHighScreen = calibrateAiScore({
    aiScore: 85,
    responses,
    screenHours: 12,
    userNotes: '',
  });
  assert.ok(calibratedHighScreen >= 98 && calibratedHighScreen <= 100, `got ${calibratedHighScreen}`);
});

test('calibrateAiScore preserves free-text only AI evaluation and level labels match thresholds', () => {
  const responses = [
    makeResponse(1, true, null, 'Kendimi çok iyi hissediyorum'),
    makeResponse(2, false, null, 'Arkadaşlarımla görüştüm'),
  ];
  assert.equal(
    calibrateAiScore({ aiScore: 18, responses, screenHours: 3, userNotes: '' }),
    18
  );
  assert.equal(getLevelLabelForScore(100), 'Şiddetli Yalnızlık');
  assert.equal(getLevelLabelForScore(76), 'Şiddetli Yalnızlık');
  assert.equal(getLevelLabelForScore(65), 'Yüksek Yalnızlık');
  assert.equal(getLevelLabelForScore(40), 'Orta Seviye');
  assert.equal(getLevelLabelForScore(10), 'Düşük Yalnızlık (İyi)');
});
